/* Guildora Discord bot: one webhook per host, live session posts, offline alerts, moderation. */
(function () {
  if (window.__guildoraBot) return;
  window.__guildoraBot = true;

  function key(orgId) { return 'guildora_bot_' + orgId; }
  function load(orgId) {
    try { return JSON.parse(localStorage.getItem(key(orgId)) || 'null'); } catch (e) { return null; }
  }
  function save(orgId, cfg) {
    try { localStorage.setItem(key(orgId), JSON.stringify(cfg || {})); } catch (e) {}
  }
  function call(body) {
    return fetch('/api/discord-bot', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body || {})
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        data = data || {};
        data.ok = !!data.ok;
        return data;
      });
    });
  }
  function hostLabel(sess) {
    var host = String((sess && (sess.host || sess.hostName || sess.owner)) || 'Host').replace(/^@/, '').trim() || 'Host';
    host = host.slice(0, 60);
    return /s$/i.test(host) ? host + "' session" : host + "'s session";
  }
  function ensureHook(org, sess) {
    var cfg = org && load(org.id);
    if (!cfg || !cfg.sessionChannel) return Promise.resolve(null);
    if (cfg.sessions === false) return Promise.resolve(null);
    var name = hostLabel(sess);
    if (cfg.webhookUrl) return Promise.resolve({ url: cfg.webhookUrl, name: name });
    var id = name.toLowerCase();
    cfg.hooks = cfg.hooks || {};
    if (cfg.hooks[id] && cfg.hooks[id].url) return Promise.resolve(cfg.hooks[id]);
    var request = cfg.token
      ? call({ action: 'webhook', token: cfg.token, channelId: cfg.sessionChannel, name: name })
      : fetch('/api/bot-live', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ guildId: cfg.guildId, channelId: cfg.sessionChannel, name: name })
        }).then(function (r) { return r.json().catch(function () { return {}; }); });
    return request.then(function (data) {
      if (!data || !data.ok || !data.url) return null;
      cfg.hooks[id] = { url: data.url, name: data.name || name };
      save(org.id, cfg);
      return cfg.hooks[id];
    }).catch(function () { return null; });
  }
  function alertOrg(org, kind) {
    var cfg = org && load(org.id);
    if (!cfg || cfg.alerts === false) return Promise.resolve(null);
    var channel = cfg.alertChannel || cfg.sessionChannel;
    if (!channel) return Promise.resolve(null);
    var down = kind === 'offline';
    var flag = 'guildora_bot_ping_' + org.id + '_' + (down ? 'down' : 'up');
    try {
      if (sessionStorage.getItem(flag) === '1') return Promise.resolve(null);
      sessionStorage.setItem(flag, '1');
      sessionStorage.removeItem('guildora_bot_ping_' + org.id + '_' + (down ? 'up' : 'down'));
    } catch (e) {}
    if (cfg.token) {
      return call({
        action: 'alert',
        token: cfg.token,
        channelId: channel,
        embed: {
          title: down ? 'System offline' : 'System online',
          description: (org.name || 'Organization') + (down ? ' is offline.' : ' is back online.') + (org.runStatus ? ' Status: ' + org.runStatus + '.' : ''),
          color: down ? 0xef4444 : 0x22c55e,
          footer: { text: 'Guildora' },
          timestamp: new Date().toISOString()
        }
      });
    }
    if (cfg.webhookUrl) {
      return fetch('/api/discord', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          webhook: cfg.webhookUrl,
          payload: {
            username: 'Guildora',
            embeds: [{
              title: down ? 'System offline' : 'System online',
              description: (org.name || 'Organization') + (down ? ' is offline.' : ' is back online.') + (org.runStatus ? ' Status: ' + org.runStatus + '.' : ''),
              color: down ? 0xef4444 : 0x22c55e,
              footer: { text: 'Guildora' },
              timestamp: new Date().toISOString()
            }]
          }
        })
      }).catch(function () { return null; });
    }
    if (!cfg.guildId) return Promise.resolve(null);
    return fetch('/api/bot-action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'alert',
        guildId: cfg.guildId,
        channelId: channel,
        name: org.name || 'Organization',
        status: down ? 'offline' : 'online'
      })
    }).catch(function () { return null; });
  }
  function watchRun() {
    if (watchRun.done || typeof window.setOrgRun !== 'function') return;
    watchRun.done = true;
    var orig = window.setOrgRun;
    window.setOrgRun = function (orgId, status, restricted) {
      var before = typeof getOrgById === 'function' ? getOrgById(orgId) : null;
      var out = orig.apply(this, arguments);
      var after = typeof getOrgById === 'function' ? getOrgById(orgId) : null;
      if (!after) return out;
      var wasDown = before && (before.runStatus === 'red' || before.restricted);
      var isDown = after.runStatus === 'red' || !!after.restricted || status === 'red' || restricted === true;
      if (isDown && !wasDown) alertOrg(after, 'offline');
      if (!isDown && wasDown) alertOrg(after, 'online');
      return out;
    };
  }
  window.guildoraBotConfig = load;
  window.guildoraBotSave = save;
  window.guildoraBotCall = call;
  window.guildoraBotEnsureSessionHook = ensureHook;
  window.guildoraBotAlert = alertOrg;
  watchRun();
  setTimeout(watchRun, 400);
})();
