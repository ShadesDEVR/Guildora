(function () {
  if (typeof requireAuth === 'function' && !requireAuth()) return;
  var user = (typeof getUser === 'function' && getUser()) || '';
  var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
  if (!org) { location.href = '/orgs'; return; }
  if (typeof enforceOrgTabAccess === 'function') enforceOrgTabAccess(org, 'easyhook');
  var nameEl = document.getElementById('user-name');
  if (nameEl) nameEl.textContent = '@' + user;
  var pro = (typeof isPlatformAdmin === 'function' && isPlatformAdmin(user)) || (typeof orgHasPro === 'function' && orgHasPro(org, user));
  var canEdit = typeof hasPerm !== 'function' || hasPerm(org, user, 'action_easy_hook') || (typeof isPlatformAdmin === 'function' && isPlatformAdmin(user));
  var lock = document.getElementById('hook-lock');
  if (lock) lock.classList.toggle('hidden', !!pro);
  function settings() {
    var s = typeof loadOrgSettings === 'function' ? loadOrgSettings(org.id) : {};
    return s.easyHook || {};
  }
  function readForm() {
    return {
      webhook: (document.getElementById('eh-url').value || '').trim(),
      username: (document.getElementById('eh-name').value || '').trim(),
      avatarUrl: (document.getElementById('eh-avatar').value || '').trim(),
      content: (document.getElementById('eh-content').value || '').trim(),
      sessionAlerts: !!document.getElementById('eh-alerts').checked
    };
  }
  function note(text, bad) {
    var el = document.getElementById('eh-note');
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('bad', !!bad);
  }
  function paintPreview() {
    var box = document.getElementById('eh-preview');
    if (!box) return;
    var who = readForm().username || 'Guildora';
    box.innerHTML =
      '<div class="who"><img src="logo.png" alt=""><div>' + who + '<div style="font-weight:500;color:#949ba4;font-size:0.72rem">now</div></div></div>' +
      '<div class="emb"><h3>SESSION ALERT</h3><div><strong>Session hosted by @' + (user || 'Host') + '</strong><br>Click HERE to join.</div>' +
      '<div class="bar" style="margin-top:0.45rem">▰▱▱▱ &nbsp; Briefing</div>' +
      '<img class="banner" src="session-banner.png" alt="Yellow over blue banner"></div>' +
      '<div class="emb" style="margin-top:0.4rem"><div>Host &nbsp; @' + (user || 'Host') + '</div><div style="margin-top:0.25rem;color:#949ba4">Co-hosts, helpers, supervisors and ranker follow with their Roblox picture.</div></div>' +
      '<div class="emb" style="margin-top:0.4rem"><strong>Attendees · 0</strong><div>None yet</div></div>' +
      '<div class="foot">GuildoraTools</div>';
  }
  var saved = settings();
  document.getElementById('eh-url').value = saved.webhook || '';
  document.getElementById('eh-name').value = saved.username || 'Guildora';
  document.getElementById('eh-avatar').value = saved.avatarUrl || '';
  document.getElementById('eh-content').value = saved.content || '';
  document.getElementById('eh-alerts').checked = saved.sessionAlerts !== false;
  paintPreview();
  ['eh-name', 'eh-content'].forEach(function (id) {
    document.getElementById(id).addEventListener('input', paintPreview);
  });
  function guard() {
    if (!canEdit) { note('You can view Easy Hook, but your rank cannot change it.', true); return false; }
    if (!pro) { note('Easy Hook sends on Premium, Guild+ or Ultimate.', true); return false; }
    var url = readForm().webhook;
    if (!/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\/\d+\/[^/\s]+\/?$/.test(url)) {
      note('Paste a full Discord webhook URL.', true); return false;
    }
    return true;
  }
  document.getElementById('eh-save').onclick = function () {
    if (!guard()) return;
    var s = typeof loadOrgSettings === 'function' ? loadOrgSettings(org.id) : {};
    s.easyHook = readForm();
    if (typeof saveOrgSettings === 'function') saveOrgSettings(org.id, s);
    note('Saved. Session alerts will post from this webhook.');
  };
  document.getElementById('eh-test').onclick = function () {
    if (!guard()) return;
    if (typeof guildoraPostDiscord !== 'function' || typeof guildoraSessionPayload !== 'function') {
      note('Hook sender is missing on this page.', true); return;
    }
    var hook = readForm();
    var sample = {
      id: 'preview', type: 'Training', host: user || 'Host', status: 'ready',
      phases: [
        { id: 'briefing', name: 'Briefing', status: 'idle' },
        { id: 'drills', name: 'Drills', status: 'idle' }
      ],
      attendees: [], admin: { cohosts: [], supervisors: [], helpers: [], rankers: [] }
    };
    var built = guildoraSessionPayload(sample, hook);
    note('Sending…');
    guildoraPostDiscord(hook.webhook, built.payload, '', built.faces).then(function (data) {
      if (data && data.ok) note('Test alert posted in Discord.');
      else note((data && data.error) || 'Discord did not accept it.', true);
    }).catch(function () { note('Could not reach the webhook sender.', true); });
  };
  document.getElementById('eh-send').onclick = function () {
    if (!guard()) return;
    var hook = readForm();
    var form = {
      title: document.getElementById('eh-title').value,
      description: document.getElementById('eh-desc').value,
      color: document.getElementById('eh-color').value,
      image: document.getElementById('eh-image').value,
      when: document.getElementById('eh-when').value,
      content: hook.content,
      username: hook.username,
      avatarUrl: hook.avatarUrl
    };
    if (!form.title && !form.description && !form.content) { note('Write a title or message first.', true); return; }
    var payload = guildoraCustomHookPayload(form);
    note('Sending…');
    guildoraPostDiscord(hook.webhook, payload, '', []).then(function (data) {
      if (data && data.ok) note('Embed sent.');
      else note((data && data.error) || 'Discord did not accept it.', true);
    }).catch(function () { note('Could not reach the webhook sender.', true); });
  };
  if (!canEdit) {
    document.querySelectorAll('#eh-save,#eh-test,#eh-send,input,textarea').forEach(function (el) { el.disabled = true; });
  }
})();
