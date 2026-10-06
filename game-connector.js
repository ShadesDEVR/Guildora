/* game-connector.js — builds in-game Lua + fetches live servers */
(function () {
  function apiBase() {
    try {
      if (typeof API_BASE === 'string' && API_BASE) return API_BASE.replace(/\/$/, '');
      if (typeof getApiBase === 'function') return String(getApiBase() || '').replace(/\/$/, '');
    } catch (e) {}
    return 'https://guildora-api.adamjcocolin.workers.dev';
  }

  window.buildGameConnectorScript = function (orgId) {
    var base = apiBase();
    var id = String(orgId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    var lines = [
      '-- Guildora game connector (no comments with double-dash inside strings)',
      'local HttpService = game:GetService("HttpService")',
      'local Players = game:GetService("Players")',
      'local TeleportService = game:GetService("TeleportService")',
      'local MarketplaceService = game:GetService("MarketplaceService")',
      'local ORG_ID = "' + id + '"',
      'local API = "' + base + '"',
      'local PLACE_ID = game.PlaceId',
      'local function placeName()',
      '	local ok, info = pcall(function() return MarketplaceService:GetProductInfo(PLACE_ID) end)',
      '	if ok and info and info.Name then return tostring(info.Name) end',
      '	return "Place " .. tostring(PLACE_ID)',
      'end',
      'local function http(method, path, body)',
      '	local ok, res = pcall(function()',
      '		return HttpService:RequestAsync({',
      '			Url = API .. path,',
      '			Method = method,',
      '			Headers = { ["Content-Type"] = "application/json", ["X-Guildora-Org"] = ORG_ID },',
      '			Body = body and HttpService:JSONEncode(body) or nil',
      '		})',
      '	end)',
      '	if not ok or not res then return nil, nil end',
      '	local data = nil',
      '	pcall(function() data = HttpService:JSONDecode(res.Body) end)',
      '	return res, data',
      'end',
      'local function playerPayload()',
      '	local list = {}',
      '	for _, p in ipairs(Players:GetPlayers()) do',
      '		table.insert(list, { userId = p.UserId, username = p.Name, displayName = p.DisplayName })',
      '	end',
      '	return list',
      'end',
      'local function heartbeat()',
      '	http("POST", "/heartbeat", {',
      '		jobId = game.JobId,',
      '		orgId = ORG_ID,',
      '		placeId = PLACE_ID,',
      '		placeName = placeName(),',
      '		players = #Players:GetPlayers(),',
      '		playerList = playerPayload(),',
      '		serverType = game.PrivateServerId ~= "" and "private" or "public"',
      '	})',
      'end',
      'local function banCheck(player)',
      '	local res, data = http("GET", "/orgs/" .. ORG_ID .. "/ban-check?userId=" .. tostring(player.UserId) .. "&username=" .. HttpService:UrlEncode(player.Name))',
      '	if data and data.banned then',
      '		local msg = data.message or ("You are banned from this game by Guildora! Appeal on Guildora History.")',
      '		player:Kick(msg)',
      '	end',
      'end',
      'local function postModcall(player, reason)',
      '	http("POST", "/orgs/" .. ORG_ID .. "/modcalls", {',
      '		username = player.Name,',
      '		userId = player.UserId,',
      '		displayName = player.DisplayName,',
      '		reason = reason,',
      '		jobId = game.JobId,',
      '		placeId = PLACE_ID,',
      '		placeName = placeName(),',
      '		status = "open"',
      '	})',
      'end',
      'local function handleChat(player, message)',
      '	local text = tostring(message or "")',
      '	local lower = string.lower(text)',
      '	if string.sub(lower, 1, 8) == "!modcall" then',
      '		local reason = string.sub(text, 9)',
      '		reason = string.gsub(reason, "^%s+", "")',
      '		if reason == "" then reason = "No reason given" end',
      '		postModcall(player, reason)',
      '	end',
      'end',
      'local function pollJoins()',
      '	local res, data = http("GET", "/orgs/" .. ORG_ID .. "/join-queue?jobId=" .. HttpService:UrlEncode(game.JobId))',
      '	local list = (data and data.joins) or {}',
      '	for _, j in ipairs(list) do',
      '		if j.userId then',
      '			pcall(function()',
      '				TeleportService:TeleportToPlaceInstance(PLACE_ID, game.JobId, { [1] = j.userId })',
      '			end)',
      '		end',
      '		http("POST", "/orgs/" .. ORG_ID .. "/join-queue/complete", { id = j.id })',
      '	end',
      'end',
      'Players.PlayerAdded:Connect(function(player)',
      '	task.spawn(function() task.wait(1) banCheck(player) end)',
      '	player.Chatted:Connect(function(msg) handleChat(player, msg) end)',
      'end)',
      'for _, p in ipairs(Players:GetPlayers()) do',
      '	p.Chatted:Connect(function(msg) handleChat(p, msg) end)',
      '	task.spawn(function() banCheck(p) end)',
      'end',
      'task.spawn(function()',
      '	while true do',
      '		pcall(heartbeat)',
      '		pcall(pollJoins)',
      '		task.wait(10)',
      '	end',
      'end)',
      'print("[Guildora] connector online org=" .. ORG_ID .. " place=" .. tostring(PLACE_ID))'
    ];
    return lines.join('\n');
  };

  window.fetchLiveServers = async function (orgId) {
    var base = apiBase();
    try {
      var res = await fetch(base + '/orgs/' + encodeURIComponent(orgId) + '/servers');
      var data = await res.json();
      return (data && data.servers) || [];
    } catch (e) {
      return [];
    }
  };
})();
