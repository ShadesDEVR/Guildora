(function () {
  var org = (typeof getCurrentOrg === 'function' && getCurrentOrg()) || null;
  var user = (typeof getUser === 'function' && getUser()) || '';
  if (!org) { location.href = '/orgs'; return; }
  var nameEl = document.getElementById('comm-name');
  if (nameEl) nameEl.textContent = org.name || 'this community';
  var ultimate = (typeof orgHasUltimate === 'function' && orgHasUltimate(org, user))
    || (typeof isPlatformAdmin === 'function' && isPlatformAdmin(user));
  if (!ultimate) {
    var lock = document.getElementById('ai-lock');
    if (lock) lock.style.display = 'block';
    return;
  }
  var app = document.getElementById('ai-app');
  if (app) app.style.display = 'block';

  function q(id) { return document.getElementById(id); }
  function orgName() { return org.name || 'Community'; }
  function groupId() { return String(org.groupId || '').replace(/\D/g, '') || '0'; }

  document.querySelectorAll('.ai-side button').forEach(function (btn) {
    btn.onclick = function () {
      document.querySelectorAll('.ai-side button').forEach(function (b) { b.classList.remove('on'); });
      document.querySelectorAll('.ai-pane').forEach(function (p) { p.classList.remove('on'); });
      btn.classList.add('on');
      var pane = q('pane-' + btn.getAttribute('data-pane'));
      if (pane) pane.classList.add('on');
    };
  });

  function scriptFor(kind) {
    var id = String(org.id || '');
    var gid = groupId();
    var title = orgName();
    if (kind === 'modcall') {
      return [
        'local Players = game:GetService("Players")',
        'local TextChatService = game:GetService("TextChatService")',
        'local ORG_ID = "' + id + '"',
        'local function onMessage(source, text)',
        '  if string.sub(text, 1, 8) ~= "!modcall" then return end',
        '  local reason = string.gsub(text, "^!modcall%s*", "")',
        '  if reason == "" then reason = "No reason given" end',
        '  print("[Guildora] modcall from " .. source.Name .. " in " .. ORG_ID .. ": " .. reason)',
        'end',
        'TextChatService.MessageReceived:Connect(function(message)',
        '  local src = message.TextSource',
        '  if not src then return end',
        '  local plr = Players:GetPlayerByUserId(src.UserId)',
        '  if plr then onMessage(plr, message.Text or "") end',
        'end)'
      ].join('\n');
    }
    if (kind === 'rank') {
      return [
        'local GROUP_ID = ' + gid,
        'local function rankName(player)',
        '  local ok, role = pcall(function()',
        '    return player:GetRoleInGroup(GROUP_ID)',
        '  end)',
        '  if ok then return role end',
        '  return "Guest"',
        'end',
        'game.Players.PlayerAdded:Connect(function(player)',
        '  print("[Guildora] " .. player.Name .. " joined " .. rankName(player) .. " in ' + title.replace(/"/g, '') + '")',
        'end)'
      ].join('\n');
    }
    if (kind === 'ban') {
      return [
        'local Players = game:GetService("Players")',
        'local ORG_ID = "' + id + '"',
        'local function kickBanned(player, lengthText)',
        '  player:Kick("You are banned from this game by Guildora. Your lasting ban is " .. lengthText .. ". You can appeal this ban on Guildora from the History tab.")',
        'end',
        'Players.PlayerAdded:Connect(function(player)',
        '  local banned = false',
        '  local lengthText = "Permanent"',
        '  if banned then kickBanned(player, lengthText) end',
        'end)'
      ].join('\n');
    }
    return [
      'local HttpService = game:GetService("HttpService")',
      'local Players = game:GetService("Players")',
      'local ORG_ID = "' + id + '"',
      'local API = "https://guildora-api.adamjcocolin.workers.dev"',
      'local function heartbeat(player)',
      '  local body = HttpService:JSONEncode({',
      '    orgId = ORG_ID,',
      '    userId = player.UserId,',
      '    username = player.Name,',
      '    placeId = game.PlaceId,',
      '    jobId = game.JobId',
      '  })',
      '  pcall(function()',
      '    HttpService:PostAsync(API .. "/orgs/" .. ORG_ID .. "/heartbeat", body, Enum.HttpContentType.ApplicationJson)',
      '  end)',
      'end',
      'Players.PlayerAdded:Connect(function(player)',
      '  task.delay(2, function()',
      '    if player.Parent then heartbeat(player) end',
      '  end)',
      'end)',
      'print("[Guildora] connector ready for ' + title.replace(/"/g, '') + '")'
    ].join('\n');
  }

  function paintCode() {
    var kind = (q('code-kind') && q('code-kind').value) || 'connector';
    if (q('code-out')) q('code-out').value = scriptFor(kind);
  }
  if (q('code-kind')) q('code-kind').onchange = paintCode;
  paintCode();
  if (q('code-copy')) q('code-copy').onclick = function () {
    var text = q('code-out').value;
    if (navigator.clipboard) navigator.clipboard.writeText(text);
    if (typeof guildoraAlert === 'function') guildoraAlert('Copied.', 'Guild AI');
  };
  if (q('code-dl')) q('code-dl').onclick = function () {
    var blob = new Blob([q('code-out').value], { type: 'text/plain' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'guildora-' + (q('code-kind').value || 'script') + '.lua';
    a.click();
  };

  var styles = {
    night: ['#070b14', '#1e3a8a', '#f8fafc', '#93c5fd'],
    gold: ['#1a1204', '#b45309', '#fff7ed', '#fde68a'],
    blue: ['#04101f', '#2563eb', '#eff6ff', '#bfdbfe'],
    alert: ['#140606', '#b91c1c', '#fff1f2', '#fecaca']
  };
  function drawThumb() {
    var canvas = q('thumb');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var look = styles[(q('thumb-style') && q('thumb-style').value) || 'night'] || styles.night;
    var g = ctx.createLinearGradient(0, 0, 1280, 720);
    g.addColorStop(0, look[0]);
    g.addColorStop(1, look[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(70, 90, 1140, 540);
    ctx.fillStyle = look[3];
    ctx.font = '700 28px Inter, sans-serif';
    ctx.fillText('GUILDORA', 110, 180);
    ctx.fillStyle = look[2];
    ctx.font = '800 84px Inter, sans-serif';
    var title = (q('thumb-title') && q('thumb-title').value) || orgName();
    ctx.fillText(title.slice(0, 28), 110, 340);
    ctx.fillStyle = look[3];
    ctx.font = '500 36px Inter, sans-serif';
    var sub = (q('thumb-sub') && q('thumb-sub').value) || 'Sessions, ranks, and staff in one place';
    ctx.fillText(sub.slice(0, 48), 110, 420);
    ctx.font = '600 24px Inter, sans-serif';
    ctx.fillText(orgName().slice(0, 40), 110, 520);
  }
  if (q('thumb-title') && !q('thumb-title').value) q('thumb-title').value = orgName();
  if (q('thumb-draw')) q('thumb-draw').onclick = drawThumb;
  if (q('thumb-style')) q('thumb-style').onchange = drawThumb;
  drawThumb();
  if (q('thumb-dl')) q('thumb-dl').onclick = function () {
    drawThumb();
    var a = document.createElement('a');
    a.href = q('thumb').toDataURL('image/png');
    a.download = (orgName().replace(/\s+/g, '-').toLowerCase() || 'guild') + '-thumbnail.png';
    a.click();
  };

  function topic() {
    return ((q('more-topic') && q('more-topic').value) || 'general conduct').trim();
  }
  function writeMore(kind) {
    var n = orgName();
    var t = topic();
    if (kind === 'ann') {
      return n + ' announcement\n\n' + t.charAt(0).toUpperCase() + t.slice(1) + ' is in effect starting now. Read the rules tab before your next session. Staff will remove you if you ignore it.\n\nPosted from Guild AI.';
    }
    if (kind === 'quota') {
      return 'Quotas for ' + n + '\n\nGeneral: 2 hours on duty each week.\n' + t + ': 1 hosted session or 4 attended sessions.\nSupervisors: review quotas every Sunday.\nMiss two weeks and a staff member can warn you.';
    }
    if (kind === 'session') {
      return 'Session types for ' + n + '\n\n1. Patrol\n2. Training\n3. Tryout\n4. ' + t + '\n\nFree and Premium communities can pin up to 4 places. Guild Plus and Ultimate can add more in settings.';
    }
    return n + ' rules\n\n1. Conduct\nDo not fail roleplay around ' + t + '. Listen to the host.\n\n2. Staff\nDo not argue a rank in public. Use appeals.\n\n3. Sessions\nJoin with the session button. Leaving mid training without a reason can be warned.\n\n4. Voice and chat\nNo slurs, ads, or leaking staff calls.';
  }
  ['rules', 'ann', 'quota', 'session'].forEach(function (kind) {
    var btn = q('more-' + kind);
    if (!btn) return;
    btn.onclick = function () { q('more-out').value = writeMore(kind); };
  });
  if (q('more-copy')) q('more-copy').onclick = function () {
    if (navigator.clipboard) navigator.clipboard.writeText(q('more-out').value || '');
    if (typeof guildoraAlert === 'function') guildoraAlert('Copied.', 'Guild AI');
  };
  if (q('more-save-rules')) q('more-save-rules').onclick = function () {
    var text = q('more-out').value || writeMore('rules');
    q('more-out').value = text;
    try {
      if (typeof loadOrgSettings === 'function' && typeof saveOrgSettings === 'function') {
        var s = loadOrgSettings(org.id) || {};
        s.rulesText = text;
        saveOrgSettings(org.id, s);
      }
      localStorage.setItem('guildora_rules_' + org.id, text);
    } catch (e) {}
    if (typeof guildoraAlert === 'function') guildoraAlert('Rules tab updated.', 'Guild AI');
  };
})();
