/* game-connector.js — polished in-game Lua builder + live server helpers */
(function () {
  function apiBase() {
    try {
      if (typeof GUILDORA_API === 'string' && GUILDORA_API) return GUILDORA_API.replace(/\/$/, '');
      if (typeof getApiBase === 'function') return String(getApiBase() || '').replace(/\/$/, '');
    } catch (e) {}
    return 'https://guildora-api.adamjcocolin.workers.dev';
  }

  window.buildGameConnectorScript = function (orgId) {
    var base = apiBase();
    var id = String(orgId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    return [
      'local HttpService = game:GetService("HttpService")',
      'local Players = game:GetService("Players")',
      'local TeleportService = game:GetService("TeleportService")',
      'local MarketplaceService = game:GetService("MarketplaceService")',
      '',
      'local ORG_ID = "' + id + '"',
      'local API = "' + base + '"',
      'local PLACE_ID = game.PlaceId',
      'local POLL_SECONDS = 10',
      '',
      'local function placeName()',
      '\tlocal ok, info = pcall(function()',
      '\t\treturn MarketplaceService:GetProductInfo(PLACE_ID)',
      '\tend)',
      '\tif ok and info and info.Name then',
      '\t\treturn tostring(info.Name)',
      '\tend',
      '\treturn "Place " .. tostring(PLACE_ID)',
      'end',
      '',
      'local function http(method, path, body)',
      '\tlocal ok, res = pcall(function()',
      '\t\treturn HttpService:RequestAsync({',
      '\t\t\tUrl = API .. path,',
      '\t\t\tMethod = method,',
      '\t\t\tHeaders = {',
      '\t\t\t\t["Content-Type"] = "application/json",',
      '\t\t\t\t["X-Guildora-Org"] = ORG_ID',
      '\t\t\t},',
      '\t\t\tBody = body and HttpService:JSONEncode(body) or nil',
      '\t\t})',
      '\tend)',
      '\tif not ok or not res then',
      '\t\treturn nil, nil',
      '\tend',
      '\tlocal data = nil',
      '\tpcall(function()',
      '\t\tdata = HttpService:JSONDecode(res.Body)',
      '\tend)',
      '\treturn res, data',
      'end',
      '',
      'local function playerPayload()',
      '\tlocal list = {}',
      '\tfor _, p in ipairs(Players:GetPlayers()) do',
      '\t\ttable.insert(list, {',
      '\t\t\tuserId = p.UserId,',
      '\t\t\tusername = p.Name,',
      '\t\t\tdisplayName = p.DisplayName',
      '\t\t})',
      '\tend',
      '\treturn list',
      'end',
      '',
      'local function heartbeat()',
      '\thttp("POST", "/heartbeat", {',
      '\t\tjobId = game.JobId,',
      '\t\torgId = ORG_ID,',
      '\t\tplaceId = PLACE_ID,',
      '\t\tplaceName = placeName(),',
      '\t\tplayers = #Players:GetPlayers(),',
      '\t\tplayerList = playerPayload(),',
      '\t\tserverType = (game.PrivateServerId ~= "" and "private") or "public"',
      '\t})',
      'end',
      '',
      'local function banCheck(player)',
      '\tlocal _, data = http(',
      '\t\t"GET",',
      '\t\t"/orgs/" .. ORG_ID .. "/ban-check?userId=" .. tostring(player.UserId) .. "&username=" .. HttpService:UrlEncode(player.Name)',
      '\t)',
      '\tif data and data.banned then',
      '\t\tlocal msg = data.message',
      '\t\t\tor ("You are banned from this game by Guildora! Lasting ban: " .. tostring(data.duration or "Permanent") .. ". Appeal on Guildora History.")',
      '\t\tplayer:Kick(msg)',
      '\tend',
      'end',
      '',
      'local function postModcall(player, reason)',
      '\thttp("POST", "/orgs/" .. ORG_ID .. "/modcalls", {',
      '\t\tusername = player.Name,',
      '\t\tuserId = player.UserId,',
      '\t\tdisplayName = player.DisplayName,',
      '\t\treason = reason,',
      '\t\tjobId = game.JobId,',
      '\t\tplaceId = PLACE_ID,',
      '\t\tplaceName = placeName(),',
      '\t\tstatus = "open"',
      '\t})',
      'end',
      '',
      'local function handleChat(player, message)',
      '\tlocal text = tostring(message or "")',
      '\tlocal lower = string.lower(text)',
      '\tif string.sub(lower, 1, 8) == "!modcall" then',
      '\t\tlocal reason = string.sub(text, 9)',
      '\t\treason = string.gsub(reason, "^%s+", "")',
      '\t\tif reason == "" then reason = "No reason given" end',
      '\t\tpostModcall(player, reason)',
      '\tend',
      'end',
      '',
      'local function pollJoins()',
      '\tlocal _, data = http("GET", "/orgs/" .. ORG_ID .. "/join-queue?jobId=" .. HttpService:UrlEncode(game.JobId))',
      '\tlocal list = (data and data.joins) or {}',
      '\tfor _, j in ipairs(list) do',
      '\t\tlocal targetUserId = j.userId',
      '\t\tif not targetUserId and j.username then',
      '\t\t\tlocal ok, uid = pcall(function()',
      '\t\t\t\treturn Players:GetUserIdFromNameAsync(j.username)',
      '\t\t\tend)',
      '\t\t\tif ok then targetUserId = uid end',
      '\t\tend',
      '\t\tif targetUserId then',
      '\t\t\tlocal player = Players:GetPlayerByUserId(targetUserId)',
      '\t\t\tif not player then',
      '\t\t\t\tpcall(function()',
      '\t\t\t\t\tTeleportService:TeleportToPlaceInstance(PLACE_ID, game.JobId, { targetUserId })',
      '\t\t\t\tend)',
      '\t\t\tend',
      '\t\tend',
      '\t\thttp("POST", "/orgs/" .. ORG_ID .. "/join-queue/complete", { id = j.id })',
      '\tend',
      'end',
      '',
      'Players.PlayerAdded:Connect(function(player)',
      '\ttask.spawn(function()',
      '\t\ttask.wait(1)',
      '\t\tbanCheck(player)',
      '\tend)',
      '\tplayer.Chatted:Connect(function(msg)',
      '\t\thandleChat(player, msg)',
      '\tend)',
      'end)',
      '',
      'for _, p in ipairs(Players:GetPlayers()) do',
      '\tp.Chatted:Connect(function(msg) handleChat(p, msg) end)',
      '\ttask.spawn(function() banCheck(p) end)',
      'end',
      '',
      'task.spawn(function()',
      '\twhile true do',
      '\t\tpcall(heartbeat)',
      '\t\tpcall(pollJoins)',
      '\t\ttask.wait(POLL_SECONDS)',
      '\tend',
      'end)',
      '',
      'print("[Guildora] connector online org=" .. ORG_ID .. " place=" .. tostring(PLACE_ID) .. " job=" .. tostring(game.JobId))'
    ].join('\n');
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

  function fillSettingsBox() {
    var ta = document.getElementById('connector-script');
    if (!ta) return;
    var org = null;
    try { org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null; } catch (e) {}
    if (!org || !org.id) return;
    ta.value = window.buildGameConnectorScript(org.id);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', fillSettingsBox);
  } else {
    setTimeout(fillSettingsBox, 50);
  }
})();
