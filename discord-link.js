(function () {
  function orgId() {
    var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
    return org && org.id ? org.id : '';
  }
  function key() { return 'guildora_bot_' + orgId(); }
  function readBot() {
    try { return JSON.parse(localStorage.getItem(key()) || 'null') || {}; } catch (e) { return {}; }
  }
  function writeBot(cfg) {
    localStorage.setItem(key(), JSON.stringify(cfg));
    var guild = document.getElementById('bot-guild');
    var sessions = document.getElementById('bot-sessions');
    var alerts = document.getElementById('bot-alerts');
    if (guild && cfg.guildId) guild.value = cfg.guildId;
    if (sessions && cfg.sessionChannel && !sessions.value) sessions.value = cfg.sessionChannel;
    if (alerts && cfg.alertChannel && !alerts.value) alerts.value = cfg.alertChannel;
  }
  function statusText(cfg) {
    if (cfg && cfg.guildId && cfg.guildName) return 'Linked to ' + cfg.guildName + (cfg.linkedBy ? ' by ' + cfg.linkedBy : '') + '.';
    if (cfg && cfg.guildId) return 'Linked to server ' + cfg.guildId + '.';
    return 'Not linked. In Discord, run /connect, then paste the code here.';
  }
  function mount(el) {
    if (!el || el.getAttribute('data-ready') || !orgId()) return;
    el.setAttribute('data-ready', '1');
    el.innerHTML = '' +
      '<h3 style="margin:0 0 0.35rem">Connect Discord</h3>' +
      '<p class="text-muted" style="font-size:0.88rem;margin:0 0 0.75rem">In your Discord server, run <strong>/connect</strong>. Guildora replies with a code. Paste it here. Need the list of commands? Run <strong>/help</strong>.</p>' +
      '<div style="display:flex;gap:0.45rem;flex-wrap:wrap;align-items:center">' +
        '<input data-code placeholder="Code from /connect" autocomplete="off" style="flex:1;min-width:160px;padding:0.65rem 0.75rem;border-radius:10px;border:1px solid rgba(255,255,255,0.12);background:#111;color:#f4f4f5">' +
        '<button class="btn btn-primary" type="button" data-go>Connect</button>' +
        '<button class="btn btn-ghost" type="button" data-clear>Unlink</button>' +
      '</div>' +
      '<p data-status class="text-muted" style="margin:0.7rem 0 0;font-size:0.85rem"></p>';
    var status = el.querySelector('[data-status]');
    var input = el.querySelector('[data-code]');
    status.textContent = statusText(readBot());
    el.querySelector('[data-clear]').onclick = function () {
      var cfg = readBot();
      cfg.guildId = '';
      cfg.guildName = '';
      cfg.linkedBy = '';
      writeBot(cfg);
      var guild = document.getElementById('bot-guild');
      if (guild) guild.value = '';
      status.textContent = 'Unlinked. Run /connect in Discord for a new code.';
    };
    el.querySelector('[data-go]').onclick = function () {
      var code = (input.value || '').trim();
      if (!code) { status.textContent = 'Paste the code from /connect.'; return; }
      status.textContent = 'Checking that code…';
      fetch('/api/discord-link', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: code })
      }).then(function (r) { return r.json(); }).then(function (data) {
        if (!data || !data.ok) {
          status.textContent = (data && data.error) || 'That code did not match. Run /connect again.';
          return;
        }
        var cfg = readBot();
        cfg.guildId = data.guildId || '';
        cfg.guildName = data.guildName || '';
        cfg.linkedBy = data.userTag || '';
        if (!cfg.sessionChannel) cfg.sessionChannel = data.channelId || '';
        if (!cfg.alertChannel) cfg.alertChannel = data.channelId || '';
        writeBot(cfg);
        var user = typeof getUser === 'function' ? getUser() : '';
        var acct = typeof getAccountPlan === 'function' ? getAccountPlan(user) : { plan: 'Free' };
        var plan = acct && acct.plan;
        var pro = plan === 'Pro' || plan === 'Premium' || plan === 'Guild+' || plan === 'Plus' || plan === 'Ultimate' || (typeof isPlatformAdmin === 'function' && isPlatformAdmin(user));
        fetch('/api/bot-config', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            guildId: cfg.guildId,
            name: cfg.guildName || '',
            sessionChannel: cfg.sessionChannel || '',
            alertChannel: cfg.alertChannel || '',
            orgId: orgId(),
            pro: pro,
            modules: { moderation: true, sessions: true, fun: true, pro: pro }
          })
        }).catch(function () {});
        input.value = '';
        status.textContent = 'Connected to ' + (data.guildName || 'your server') + '. Session posts can go to that channel.';
      }).catch(function () {
        status.textContent = 'Could not reach Guildora. Leave this page open and try the code again.';
      });
    };
  }
  function boot() {
    document.querySelectorAll('[data-discord-connect]').forEach(mount);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
