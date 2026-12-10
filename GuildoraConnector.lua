local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local TeleportService = game:GetService("TeleportService")
local MarketplaceService = game:GetService("MarketplaceService")

local ORG_ID = "REPLACE_ORG_ID"
local API = "https://guildora-api.adamjcocolin.workers.dev"
local PLACE_ID = game.PlaceId
local POLL_SECONDS = 10

local function placeName()
	local ok, info = pcall(function()
		return MarketplaceService:GetProductInfo(PLACE_ID)
	end)
	if ok and info and info.Name then
		return tostring(info.Name)
	end
	return "Place " .. tostring(PLACE_ID)
end

local function http(method, path, body)
	local ok, res = pcall(function()
		return HttpService:RequestAsync({
			Url = API .. path,
			Method = method,
			Headers = {
				["Content-Type"] = "application/json",
				["X-Guildora-Org"] = ORG_ID
			},
			Body = body and HttpService:JSONEncode(body) or nil
		})
	end)
	if not ok or not res then
		return nil, nil
	end
	local data = nil
	pcall(function()
		data = HttpService:JSONDecode(res.Body)
	end)
	return res, data
end

local function playerPayload()
	local list = {}
	for _, p in ipairs(Players:GetPlayers()) do
		table.insert(list, {
			userId = p.UserId,
			username = p.Name,
			displayName = p.DisplayName
		})
	end
	return list
end

local function heartbeat()
	http("POST", "/heartbeat", {
		jobId = game.JobId,
		orgId = ORG_ID,
		placeId = PLACE_ID,
		placeName = placeName(),
		players = #Players:GetPlayers(),
		playerList = playerPayload(),
		serverType = (game.PrivateServerId ~= "" and "private") or "public"
	})
end

local function banCheck(player)
	local _, data = http(
		"GET",
		"/orgs/" .. ORG_ID .. "/ban-check?userId=" .. tostring(player.UserId) .. "&username=" .. HttpService:UrlEncode(player.Name)
	)
	if data and data.banned then
		local msg = data.message
			or ("You are banned from this game by Guildora! Lasting ban: " .. tostring(data.duration or "Permanent") .. ". Appeal on Guildora History.")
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
		placeName = placeName(),
		status = "open"
	})
end

local function handleChat(player, message)
	local text = tostring(message or "")
	local lower = string.lower(text)
	if string.sub(lower, 1, 8) == "!modcall" then
		local reason = string.sub(text, 9)
		reason = string.gsub(reason, "^%s+", "")
		if reason == "" then reason = "No reason given" end
		postModcall(player, reason)
	end
end

local function pollJoins()
	local _, data = http("GET", "/orgs/" .. ORG_ID .. "/join-queue?jobId=" .. HttpService:UrlEncode(game.JobId))
	local list = (data and data.joins) or {}
	for _, j in ipairs(list) do
		local targetUserId = j.userId
		if not targetUserId and j.username then
			local ok, uid = pcall(function()
				return Players:GetUserIdFromNameAsync(j.username)
			end)
			if ok then targetUserId = uid end
		end
		if targetUserId then
			local player = Players:GetPlayerByUserId(targetUserId)
			if not player then
				pcall(function()
					TeleportService:TeleportToPlaceInstance(PLACE_ID, game.JobId, { targetUserId })
				end)
			end
		end
		http("POST", "/orgs/" .. ORG_ID .. "/join-queue/complete", { id = j.id })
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
		task.wait(POLL_SECONDS)
	end
end)

pcall(function()
	local TextChatService = game:GetService("TextChatService")
	TextChatService.MessageReceived:Connect(function(message)
		local src = message.TextSource
		if not src then return end
		local player = Players:GetPlayerByUserId(src.UserId)
		if player then handleChat(player, message.Text) end
	end)
end)

print("[Guildora] connector online org=" .. ORG_ID .. " place=" .. tostring(PLACE_ID) .. " job=" .. tostring(game.JobId))
