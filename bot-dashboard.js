(function () {
  var KEY = 'guildora_bot_guilds_ui';
  function esc(value) {
    var node = document.createElement('div');
    node.textContent = value == null ? '' : String(value);
    return node.innerHTML;
  }
  function safeIcon(url) {
    return /^https:\/\/(cdn|media)\.discordapp\.com\//.test(String(url || '')) ? String(url) : '';
  }
  function planPro() {
    var user = typeof getUser === 'function' ? getUser() : '';
    var acct = typeof getAccountPlan === 'function' ? getAccountPlan(user) : { plan: 'Free' };
    if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(user)) return true;
    var plan = acct && acct.plan;
    return plan === 'Pro' || plan === 'Premium' || plan === 'Guild+' || plan === 'Plus' || plan === 'Ultimate';
  }
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; }
  }
  function save(rows) { localStorage.setItem(KEY, JSON.stringify(rows)); }
  function orgs() {
    return typeof loadPlatformOrgs === 'function' ? (loadPlatformOrgs() || []) : [];
  }
  function linkedIds(row) {
    var ids = Array.isArray(row.orgIds) ? row.orgIds.filter(Boolean).map(String) : [];
    if (row.orgId && ids.indexOf(String(row.orgId)) < 0) ids.push(String(row.orgId));
    return ids;
  }
  function writeOrg(orgId, row, on) {
    var prev = {};
    try { prev = JSON.parse(localStorage.getItem('guildora_bot_' + orgId) || '{}'); } catch (e) {}
    if (!on) {
      if (String(prev.guildId || '') === String(row.guildId)) {
        prev.guildId = '';
        prev.sessionChannel = '';
        prev.alertChannel = '';
        localStorage.setItem('guildora_bot_' + orgId, JSON.stringify(prev));
      }
      return;
    }
    localStorage.setItem('guildora_bot_' + orgId, JSON.stringify(Object.assign(prev, {
      guildId: row.guildId,
      guildName: row.name,
      sessionChannel: row.sessionChannel || '',
      alertChannel: row.alertChannel || '',
      sessions: !row.modules || row.modules.sessions !== false,
      hooks: prev.hooks || {}
    })));
  }
  function publish(row, previousIds) {
    var ids = linkedIds(row);
    (previousIds || []).forEach(function (id) {
      if (ids.indexOf(String(id)) < 0) writeOrg(id, row, false);
    });
    ids.forEach(function (id) { writeOrg(id, row, true); });
    row.orgId = ids[0] || '';
    row.orgIds = ids;
    fetch('/api/bot-config', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(row)
    }).catch(function () {});
  }
  function face(row, big) {
    var url = safeIcon(row.icon);
    var cls = big ? '' : 'face';
    if (url) return '<img class="' + cls + '" alt="" src="' + esc(url) + '">';
    return '<span class="face">' + esc((row.name || 'B').slice(0, 1).toUpperCase()) + '</span>';
  }
  var selected = '';
  function paintList() {
    var box = document.getElementById('guild-list');
    var rows = load();
    if (!rows.length) { box.innerHTML = '<p class="text-muted">No bot server yet. Paste a /connect code.</p>'; return; }
    box.innerHTML = rows.map(function (row) {
      return '<button class="guild-btn' + (row.guildId === selected ? ' on' : '') + '" data-id="' + esc(row.guildId) + '">' +
        face(row, false) + '<span>' + esc(row.name || 'Bot server') + (row.pro ? '<span class="pro-pill">PRO</span>' : '') + '</span></button>';
    }).join('');
    box.querySelectorAll('[data-id]').forEach(function (btn) {
      btn.onclick = function () {
        selected = btn.getAttribute('data-id');
        location.hash = 'server-' + selected;
        paintList();
        paintGuild();
      };
    });
  }
  function modules(pro) {
    return [
      ['moderation', 'Moderation', 'Ban, kick, timeout, warn, purge, lock, nick, and roles.', false],
      ['sessions', 'Sessions', 'A linked organization posts its hosted session here.', false],
      ['fun', 'Fun', 'Polls, reminders, dice, coins, choose, calc, and 8ball.', false],
      ['pro', 'Pro tools', 'Embeds, tickets, giveaways, emoji steal, and the server banner.', true]
    ].map(function (item) {
      var locked = item[3] && !pro;
      return '<button class="mod-card" type="button" data-mod="' + item[0] + '" data-locked="' + (locked ? '1' : '0') + '"><h3>' + item[1] + (item[3] ? ' <span class="lock">PRO</span>' : '') + '</h3><p>' + item[2] + '</p></button>';
    }).join('');
  }
  function channelOptions(channels, current) {
    var html = '<option value="">Choose a channel</option>';
    var seen = false;
    (channels || []).forEach(function (channel) {
      if (String(channel.id) === String(current)) seen = true;
      html += '<option value="' + esc(channel.id) + '"' + (String(channel.id) === String(current) ? ' selected' : '') + '>#' + esc(channel.name) + '</option>';
    });
    if (current && !seen) html += '<option value="' + esc(current) + '" selected>Saved channel</option>';
    return html;
  }
  function paintGuild(channels) {
    var panel = document.getElementById('guild-panel');
    var row = load().filter(function (item) { return item.guildId === selected; })[0];
    if (!row) { panel.innerHTML = '<p class="text-muted">Pick a bot server, or connect one with a code.</p>'; return; }
    var pro = planPro();
    row.pro = pro;
    row.modules = row.modules || { moderation: true, sessions: true, fun: true, pro: pro };
    row.automod = row.automod || {};
    var chosen = linkedIds(row);
    var orgBoxes = orgs().map(function (org) {
      var on = chosen.indexOf(String(org.id)) >= 0;
      return '<label style="display:flex;gap:0.45rem;align-items:center;margin:0.35rem 0"><input type="checkbox" data-org="' + esc(org.id) + '"' + (on ? ' checked' : '') + '> ' + esc(org.name || org.id) + '</label>';
    }).join('');
    var filters = [
      ['invites', 'Block Discord invites'],
      ['mentions', 'Block mention spam'],
      ['spam', 'Block spam bursts']
    ].map(function (item) {
      return '<label style="display:flex;gap:0.45rem;align-items:center;margin:0.35rem 0"><input type="checkbox" data-filter="' + item[0] + '"' + (row.automod[item[0]] ? ' checked' : '') + '> ' + item[1] + '</label>';
    }).join('');
    panel.innerHTML = '' +
      '<div class="panel hero">' + face(row, true) +
      '<div><h2 style="margin:0">' + esc(row.name || 'Bot server') + (pro ? '<span class="pro-pill">PRO</span>' : '<span class="pro-pill">FREE</span>') + '</h2>' +
      '<p class="text-muted" style="margin:0.2rem 0 0">Your Discord server' + (row.linkedBy ? ' · connected by ' + esc(row.linkedBy) : '') + '</p></div></div>' +
      '<div class="panel"><h3 style="margin-top:0">Connect to organizations</h3>' +
      '<p class="text-muted">Check an organization now or leave them all off and connect later. The organization only gets session posts and offline alerts. Every bot setting stays on this dashboard.</p>' +
      (orgBoxes || '<p class="text-muted">You have no organizations yet.</p>') + '</div>' +
      '<div class="panel"><h3 style="margin-top:0">Where it posts</h3>' +
      '<label>Session channel</label><div style="margin:0.3rem 0 0.7rem"><select id="ch-session">' + channelOptions(channels, row.sessionChannel) + '</select></div>' +
      '<label>Alert channel</label><div style="margin-top:0.3rem"><select id="ch-alert">' + channelOptions(channels, row.alertChannel) + '</select></div></div>' +
      '<div class="panel"><h3 style="margin-top:0">Modules</h3><div class="mod-grid" id="mod-grid">' + modules(pro) + '</div></div>' +
      '<div class="panel"><h3 style="margin-top:0">Discord filters</h3>' + filters +
      '<p class="text-muted">These are written into Discord when you save. The bot needs Manage Server.</p></div>' +
      '<div class="panel"><h3 style="margin-top:0">What you can do in Discord</h3>' +
      '<p class="text-muted">/help lists every command. Free: moderation, announcements, polls, reminders, user and server info. Pro: tickets, giveaways, embeds, emoji steal, and banner. Sessions are hosted in the organization, then posted here.</p></div>' +
      '<div class="row"><button class="btn btn-primary" type="button" id="save-guild">Save dashboard</button><button class="btn btn-ghost" type="button" id="drop-guild">Remove bot server</button></div>' +
      '<p id="save-status" class="text-muted"></p>';
    document.querySelectorAll('#mod-grid .mod-card').forEach(function (card) {
      var key = card.getAttribute('data-mod');
      if (row.modules[key] !== false && card.getAttribute('data-locked') !== '1') card.classList.add('on');
      card.onclick = function () {
        if (card.getAttribute('data-locked') === '1') {
          document.getElementById('save-status').textContent = 'That module needs Pro.';
          return;
        }
        row.modules[key] = !card.classList.contains('on');
        card.classList.toggle('on');
      };
    });
    document.getElementById('save-guild').onclick = function () {
      var before = linkedIds(row);
      var status = document.getElementById('save-status');
      row.sessionChannel = document.getElementById('ch-session').value;
      row.alertChannel = document.getElementById('ch-alert').value;
      row.orgIds = Array.prototype.map.call(document.querySelectorAll('[data-org]:checked'), function (box) { return box.getAttribute('data-org'); });
      row.automod = {};
      document.querySelectorAll('[data-filter]').forEach(function (box) { row.automod[box.getAttribute('data-filter')] = box.checked; });
      row.pro = planPro();
      save(load().map(function (item) { return item.guildId === row.guildId ? row : item; }));
      publish(row, before);
      status.textContent = 'Saving…';
      fetch('/api/bot-action', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'apply', guildId: row.guildId, automod: row.automod })
      }).then(function (r) { return r.json(); }).then(function (data) {
        status.textContent = data && data.ok
          ? 'Saved. ' + (row.orgIds.length ? 'Linked organizations will post here.' : 'No organization linked yet.')
          : 'Saved on this dashboard. Discord filters did not update.';
      }).catch(function () { status.textContent = 'Saved on this dashboard. Discord did not answer.'; });
    };
    document.getElementById('drop-guild').onclick = function () {
      publish(Object.assign({}, row, { orgIds: [], orgId: '' }), linkedIds(row));
      save(load().filter(function (item) { return item.guildId !== row.guildId; }));
      selected = '';
      location.hash = '';
      paintList();
      paintGuild();
    };
  }
  function loadChannels(row) {
    if (!row) { paintGuild(); return; }
    fetch('/api/bot-action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'channels', guildId: row.guildId })
    }).then(function (r) { return r.json(); }).then(function (data) {
      if (data && data.icon && !safeIcon(row.icon)) {
        row.icon = safeIcon(data.icon);
        if (data.name) row.name = data.name;
        save(load().map(function (item) { return item.guildId === row.guildId ? row : item; }));
        paintList();
      }
      paintGuild(data && data.channels ? data.channels : []);
    }).catch(function () { paintGuild([]); });
  }
  document.getElementById('link-go').onclick = function () {
    var status = document.getElementById('link-status');
    var code = document.getElementById('link-code').value.trim();
    if (!code) { status.textContent = 'Paste the code from /connect.'; return; }
    status.textContent = 'Checking that code…';
    fetch('/api/discord-link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: code })
    }).then(function (r) { return r.json(); }).then(function (data) {
      if (!data || !data.ok) { status.textContent = (data && data.error) || 'That code did not match. Run /connect again.'; return; }
      var rows = load().filter(function (item) { return item.guildId !== data.guildId; });
      var row = {
        guildId: data.guildId,
        name: data.guildName || 'Bot server',
        icon: safeIcon(data.guildIcon),
        sessionChannel: data.channelId || '',
        alertChannel: data.channelId || '',
        linkedBy: data.userTag || '',
        orgId: '',
        orgIds: [],
        pro: planPro(),
        automod: {},
        modules: { moderation: true, sessions: true, fun: true, pro: planPro() }
      };
      rows.push(row);
      save(rows);
      publish(row, []);
      selected = row.guildId;
      location.hash = 'server-' + row.guildId;
      document.getElementById('link-code').value = '';
      status.textContent = row.name + ' is yours. Connect it to an organization below, or do that later.';
      paintList();
      loadChannels(row);
    }).catch(function () { status.textContent = 'Could not reach Guildora.'; });
  };
  var opened = decodeURIComponent((location.hash || '').replace(/^#server-/, ''));
  if (opened && load().some(function (row) { return String(row.guildId) === opened; })) selected = opened;
  paintList();
  var current = load().filter(function (row) { return row.guildId === selected; })[0];
  if (current) loadChannels(current);
  else paintGuild();
})();
