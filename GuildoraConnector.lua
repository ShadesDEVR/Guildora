local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local TeleportService = game:GetService("TeleportService")
local ORG_ID = "1788804785287"
local BASE = "https://guildora-api.adamjcocolin.workers.dev"
local PLACE_ID = game.PlaceId

local function http(method, path, body)
	local req = { Url = BASE .. path, Method = method, Headers = { ["Content-Type"] = "application/json" } }
	if body ~= nil then req.Body = HttpService:JSONEncode(body) end
	local ok, res = pcall(function() return HttpService:RequestAsync(req) end)
	if not ok then return nil, tostring(res) end
	local data = nil
	pcall(function() data = HttpService:JSONDecode(res.Body or "") end)
	return res, data
end

local function playerPayload()
	local list = {}
	for _, p in ipairs(Players:GetPlayers()) do
		table.insert(list, { userId = p.UserId, username = p.Name, displayName = p.DisplayName })
	end
	return list
end

local function heartbeat()
	http("POST", "/heartbeat", {
		jobId = game.JobId,
		orgId = ORG_ID,
		placeId = PLACE_ID,
		players = #Players:GetPlayers(),
		playerList = playerPayload()
	})
end

local function banCheck(player)
	local res, data = http("GET", "/orgs/" .. ORG_ID .. "/ban-check?userId=" .. tostring(player.UserId) .. "&username=" .. HttpService:UrlEncode(player.Name))
	if data and data.banned then
		local msg = data.message or ("You are banned from this game by Guildora! Lasting ban: " .. tostring(data.duration or "Permanent") .. ". Appeal on Guildora History.")
		player:Kick(msg)
	end
end

local function postModcall(player, reason)
	http("POST", "/orgs/" .. ORG_ID .. "/modcalls", {
		username = player.Name,
		userId = player.UserId,
		displayName = player.DisplayName,
		reason = reason,
		jobId = game.JobId,
		placeId = PLACE_ID,
		status = "open"
	})
end

local function handleChat(player, message)
	local text = tostring(message or "")
	local lower = string.lower(text)
	if string.sub(lower, 1, 8) == "!modcall" then
		local reason = string.gsub(text, "^%s*!modcall%s*", "")
		if reason == "" then reason = "No reason given" end
		postModcall(player, reason)
	end
end

local function pollJoins()
	local res, data = http("GET", "/orgs/" .. ORG_ID .. "/store/join-commands")
	local list = (data and data.value) or (data and data.commands) or {}
	if type(list) ~= "table" then return end
	for _, cmd in ipairs(list) do
		if cmd and cmd.status == "pending" then
			local targetName = tostring(cmd.username or "")
			local plr = Players:FindFirstChild(targetName)
			if plr then
				if cmd.action == "teleport" and cmd.placeId then
					pcall(function() TeleportService:Teleport(tonumber(cmd.placeId), plr) end)
				else
					pcall(function()
						plr:Kick("Guildora: rejoin to enter the session/modcall server. Job: " .. tostring(cmd.jobId or game.JobId))
					end)
				end
				cmd.status = "done"
			end
		end
	end
	if type(list) == "table" and #list > 0 then
		http("PUT", "/orgs/" .. ORG_ID .. "/store/join-commands", { value = list })
	end
end

local function pollRankQueue()
	local res, data = http("GET", "/rankbot/" .. ORG_ID .. "/pending")
	local pending = (data and data.pending) or {}
	for _, job in ipairs(pending) do
		http("POST", "/rankbot/" .. ORG_ID .. "/complete", { id = job.id, status = "seen_by_game" })
	end
end

Players.PlayerAdded:Connect(function(player)
	task.spawn(function()
		task.wait(1)
		banCheck(player)
	end)
	player.Chatted:Connect(function(msg)
		handleChat(player, msg)
	end)
end)

for _, p in ipairs(Players:GetPlayers()) do
	p.Chatted:Connect(function(msg) handleChat(p, msg) end)
	task.spawn(function() banCheck(p) end)
end

task.spawn(function()
	while true do
		pcall(heartbeat)
		pcall(pollJoins)
		pcall(pollRankQueue)
		task.wait(12)
	end
end)

print("[Guildora] connector online for org " .. ORG_ID)
