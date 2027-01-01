(function () {
  var KEY = 'guildora_bot_guilds_ui';
  var VIEWS = [
    ['overview', 'Overview'],
    ['moderation', 'Moderation'],
    ['automod', 'Automod'],
    ['welcome', 'Welcome'],
    ['roles', 'Reaction roles'],
    ['levels', 'Levels'],
    ['starboard', 'Starboard'],
    ['commands', 'Custom commands'],
    ['music', 'Music'],
    ['logging', 'Logging'],
    ['sessions', 'Sessions'],
    ['tickets', 'Tickets']
  ];
  var view = 'overview';
  var selected = '';

  function esc(value) {
    var node = document.createElement('div');
    node.textContent = value == null ? '' : String(value);
    return node.innerHTML;
  }
  function safeIcon(url) {
    return /^https:\/\/(cdn|media)\.discordapp\.com\//.test(String(url || '')) ? String(url) : '';
  }
  function paidName(plan) {
    var p = typeof normalizeOrgPlan === 'function' ? normalizeOrgPlan(plan) : plan;
    if (p === 'Premium' || p === 'Guild+' || p === 'Ultimate') return p;
    return '';
  }
  function premiumState() {
    var user = typeof getUser === 'function' ? getUser() : '';
    if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(user)) return { on: true, plan: 'Guild+' };
    var acct = typeof getAccountPlan === 'function' ? getAccountPlan(user) : { plan: 'Free' };
    var fromAcct = '';
    if (!acct || acct.active !== false) fromAcct = paidName(acct && acct.plan);
    if (!fromAcct && typeof userPlanLabel === 'function') fromAcct = paidName(userPlanLabel(user));
    if (!fromAcct && typeof isPremiumUser === 'function' && isPremiumUser(user)) fromAcct = 'Premium';
    var best = fromAcct;
    orgs().forEach(function (org) {
      if (!org) return;
      var mine = String(org.ownerUsername || '').toLowerCase() === String(user || '').toLowerCase();
      if (!mine) return;
      var p = paidName(typeof getEffectiveOrgPlan === 'function' ? getEffectiveOrgPlan(org, user) : org.plan);
      if (p === 'Ultimate') best = 'Ultimate';
      else if (p === 'Guild+' && best !== 'Ultimate') best = 'Guild+';
      else if (p && !best) best = p;
    });
    return { on: !!best, plan: best || 'Free' };
  }
  function planPro() {
    return premiumState().on;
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
  function defaults(pro) {
    return {
      moderation: true, automod: true, welcome: true, roles: true, levels: true,
      starboard: true, commands: true, music: true, logging: true, sessions: true,
      fun: true, tickets: !!pro
    };
  }
  function ensure(row) {
    var state = premiumState();
    row.pro = state.on;
    row.premium = state.on;
    row.plan = state.plan;
    row.modules = Object.assign(defaults(state.on), row.modules || {});
    row.modules.pro = state.on;
    if (!state.on) row.modules.tickets = false;
    row.automod = row.automod || {};
    row.welcome = row.welcome || { message: 'Welcome to {server}, {user}.', goodbye: 'Goodbye, {user}.' };
    row.levels = row.levels || {};
    row.starboard = row.starboard || { threshold: 3 };
    row.music = row.music || {};
    row.logging = row.logging || {};
    row.reactionRoles = Array.isArray(row.reactionRoles) ? row.reactionRoles : [];
    row.customCommands = Array.isArray(row.customCommands) ? row.customCommands : [];
    return row;
  }
  function current() {
    return load().filter(function (item) { return item.guildId === selected; })[0] || null;
  }
  function persist(row) {
    save(load().map(function (item) { return item.guildId === row.guildId ? row : item; }));
  }
  function setPath(obj, path, value) {
    var parts = path.split('.');
    var cursor = obj;
    for (var i = 0; i < parts.length - 1; i += 1) {
      if (!cursor[parts[i]] || typeof cursor[parts[i]] !== 'object') cursor[parts[i]] = {};
      cursor = cursor[parts[i]];
    }
    cursor[parts[parts.length - 1]] = value;
  }
  function face(row, big) {
    var url = safeIcon(row.icon);
    if (url) return '<img class="' + (big ? 'hero-face' : 'face') + '" alt="" src="' + esc(url) + '">';
    return '<span class="' + (big ? 'hero-face' : 'face') + '">' + esc((row.name || 'G').slice(0, 1).toUpperCase()) + '</span>';
  }
  function channelOptions(channels, value) {
    var html = '<option value="">Same as this command</option>';
    var seen = false;
    (channels || []).forEach(function (channel) {
      if (String(channel.id) === String(value)) seen = true;
      html += '<option value="' + esc(channel.id) + '"' + (String(channel.id) === String(value) ? ' selected' : '') + '>#' + esc(channel.name) + '</option>';
    });
    if (value && !seen) html += '<option value="' + esc(value) + '" selected>Saved channel</option>';
    return html;
  }
  function check(path, on, title, about) {
    return '<label class="switch"><input type="checkbox" data-bind="' + path + '"' + (on ? ' checked' : '') + '><span class="track"></span><span><strong>' + title + '</strong><br><span class="muted">' + about + '</span></span></label>';
  }
  function field(label, inner) {
    return '<label class="field">' + label + inner + '</label>';
  }
  function paintList() {
    var box = document.getElementById('guild-list');
    var rows = load();
    box.innerHTML = rows.length ? rows.map(function (row) {
      return '<button class="server' + (row.guildId === selected ? ' on' : '') + '" data-id="' + esc(row.guildId) + '">' + face(row, false) + '<span>' + esc(row.name || 'Server') + '</span></button>';
    }).join('') : '<p class="muted">No server yet.</p>';
    box.querySelectorAll('[data-id]').forEach(function (btn) {
      btn.onclick = function () {
        selected = btn.getAttribute('data-id');
        location.hash = 'server-' + selected;
        paint();
      };
    });
  }
  function paintNav(row) {
    var nav = document.getElementById('mod-nav');
    if (!row) { nav.innerHTML = '<p class="kicker">Modules</p><p class="muted">Connect a server first.</p>'; return; }
    nav.innerHTML = '<p class="kicker">Modules</p>' + VIEWS.map(function (item) {
      var locked = item[0] === 'tickets' && !row.pro;
      return '<button class="mod' + (view === item[0] ? ' on' : '') + '" data-view="' + item[0] + '"><span>' + item[1] + (locked ? ' <span class="pro">PRO</span>' : '') + '</span></button>';
    }).join('');
    nav.querySelectorAll('[data-view]').forEach(function (btn) {
      btn.onclick = function () {
        view = btn.getAttribute('data-view');
        paint();
      };
    });
  }
  function commandsBlock() {
    var groups = [
      ['Music', '/play /skip /stop /pause /resume /queue /np'],
      ['Moderation', '/ban /unban /kick /timeout /warn /warnings /purge /lock /unlock /slowmode'],
      ['People', '/rank /roles /cmd /user /avatar /nick /role'],
      ['Server', '/announce /poll /testwelcome /modules /server /log']
    ];
    return groups.map(function (group) {
      return '<div class="panel"><h3>' + group[0] + '</h3><div class="chips">' + group[1].split(' ').map(function (cmd) {
        return '<span class="chip">' + cmd + '</span>';
      }).join('') + '</div></div>';
    }).join('');
  }
  function panelFor(row) {
    var channels = row.channels || [];
    if (view === 'overview') {
      var chosen = linkedIds(row);
      var orgBoxes = orgs().map(function (org) {
        var on = chosen.indexOf(String(org.id)) >= 0;
        return '<label class="switch"><input type="checkbox" data-org="' + esc(org.id) + '"' + (on ? ' checked' : '') + '><span class="track"></span><span>' + esc(org.name || org.id) + '</span></label>';
      }).join('');
      return '<div class="hero">' + face(row, true) + '<div><h2 style="margin:0">Hello, ' + esc(row.name || 'server') + '</h2><p class="muted" style="margin:0.25rem 0 0">Bot dashboard' + (row.linkedBy ? ' · connected by ' + esc(row.linkedBy) : '') + (row.premium ? ' · <span class="pro">' + esc(row.plan || 'Premium') + '</span>' : ' · <span class="pro off">Free</span>') + '</p></div></div>' +
        '<div class="panel"><h3>What this server can do</h3><p class="muted">Moderation, automod, welcome, reaction roles, levels, starboard, custom commands, music, logging, and session posts. Turn a module off from its page. Nothing here is a Roblox organization.</p></div>' +
        '<div class="panel"><h3>Link an organization</h3><p class="muted">Optional. A linked organization can post sessions and offline alerts into the channels you pick under Sessions. The bot settings stay here.</p>' + (orgBoxes || '<p class="muted">No organizations on this account yet.</p>') + '</div>' +
        commandsBlock();
    }
    if (view === 'moderation') {
      return '<div class="panel"><h3>Moderation</h3><p class="muted">Ban, kick, timeout, warn, purge, lock, slowmode, nickname, and roles. The bot role must be above the member.</p>' +
        check('modules.moderation', row.modules.moderation !== false, 'Moderation commands', 'Turn this off to block /ban, /kick, /warn, and the rest.') +
        check('logging.mod', row.logging.mod !== false, 'Log punishments', 'Warns and bans can also be read with /warnings.') +
        '</div>';
    }
    if (view === 'automod') {
      return '<div class="panel"><h3>Automod</h3><p class="muted">These filters are sent to Discord when you save. The bot needs Manage Server.</p>' +
        check('modules.automod', row.modules.automod !== false, 'Automod', 'Master switch for the filters below.') +
        check('automod.invites', !!row.automod.invites, 'Block Discord invites', 'Stops invite links in chat.') +
        check('automod.mentions', !!row.automod.mentions, 'Block mention spam', 'Stops messages that ping 5 or more people.') +
        check('automod.spam', !!row.automod.spam, 'Block spam bursts', 'Uses Discord spam detection.') +
        field('Extra blocked words, one per line', '<textarea data-bind="automod.words">' + esc(row.automod.words || '') + '</textarea>') +
        '</div>';
    }
    if (view === 'welcome') {
      return '<div class="panel"><h3>Welcome</h3><p class="muted">Use {user} and {server}. Run /testwelcome in Discord to post it. Goodbye is saved for when member events are enabled on the bot.</p>' +
        check('modules.welcome', row.modules.welcome !== false, 'Welcome module', 'Keeps the message ready for /testwelcome.') +
        field('Channel', '<select data-bind="welcome.channelId">' + channelOptions(channels, row.welcome.channelId) + '</select>') +
        field('Welcome message', '<textarea data-bind="welcome.message">' + esc(row.welcome.message || '') + '</textarea>') +
        field('Goodbye message', '<textarea data-bind="welcome.goodbye">' + esc(row.welcome.goodbye || '') + '</textarea>') +
        '</div>';
    }
    if (view === 'roles') {
      var roles = '';
      for (var i = 0; i < 6; i += 1) {
        var item = row.reactionRoles[i] || {};
        roles += '<div class="pair"><input data-list="reactionRoles" data-i="' + i + '" data-k="label" placeholder="Button label" value="' + esc(item.label || '') + '"><input data-list="reactionRoles" data-i="' + i + '" data-k="roleId" placeholder="Role id" value="' + esc(item.roleId || '') + '"></div>';
      }
      return '<div class="panel"><h3>Reaction roles</h3><p class="muted">Put a label and a role id on each row. In Discord, run /roles to post the buttons. Members click to take or remove the role. You can also run /roles role:@Role label:Member.</p>' +
        check('modules.roles', row.modules.roles !== false, 'Reaction roles', 'Turn this off to stop /roles.') + roles + '</div>';
    }
    if (view === 'levels') {
      return '<div class="panel"><h3>Levels</h3><p class="muted">Members earn 8 xp every time they use a Guildora command. /rank shows the level. This does not read private message content.</p>' +
        check('modules.levels', row.modules.levels !== false, 'Levels', 'Turn this off to stop xp and /rank.') +
        '</div>';
    }
    if (view === 'starboard') {
      return '<div class="panel"><h3>Starboard</h3><p class="muted">When a message gets enough star reactions, Guildora copies it into the starboard channel.</p>' +
        check('modules.starboard', row.modules.starboard !== false, 'Starboard', 'Needs a channel before it posts.') +
        field('Channel', '<select data-bind="starboard.channelId">' + channelOptions(channels, row.starboard.channelId) + '</select>') +
        field('Stars needed', '<input data-bind="starboard.threshold" type="number" min="1" max="20" value="' + esc(row.starboard.threshold || 3) + '">') +
        '</div>';
    }
    if (view === 'commands') {
      var cmds = '';
      for (var c = 0; c < 6; c += 1) {
        var cmd = row.customCommands[c] || {};
        cmds += '<div class="pair"><input data-list="customCommands" data-i="' + c + '" data-k="name" placeholder="name" value="' + esc(cmd.name || '') + '"><input data-list="customCommands" data-i="' + c + '" data-k="response" placeholder="Response. {user} {server}" value="' + esc(cmd.response || '') + '"></div>';
      }
      return '<div class="panel"><h3>Custom commands</h3><p class="muted">Members run them with /cmd run name:rules. Managers can also add one in Discord with /cmd add.</p>' +
        check('modules.commands', row.modules.commands !== false, 'Custom commands', 'Turn this off to block /cmd.') + cmds + '</div>';
    }
    if (view === 'music') {
      return '<div class="panel"><h3>Music</h3><p class="muted">Join a voice channel and type /play plus a song name or a YouTube link. /queue shows what is next. /skip, /pause, /resume, and /stop control it. /np shows the current song.</p>' +
        check('modules.music', row.modules.music !== false, 'Music', 'Turn this off to block /play and the other music commands.') +
        '<div class="chips"><span class="chip">/play</span><span class="chip">/skip</span><span class="chip">/stop</span><span class="chip">/pause</span><span class="chip">/resume</span><span class="chip">/queue</span><span class="chip">/np</span></div></div>';
    }
    if (view === 'logging') {
      return '<div class="panel"><h3>Logging</h3><p class="muted">Moderation notes and starboard use channels. /log in Discord also sets the mod log.</p>' +
        check('modules.logging', row.modules.logging !== false, 'Logging', 'Keeps log commands available.') +
        field('Mod log channel', '<select data-bind="logChannel">' + channelOptions(channels, row.logChannel) + '</select>') +
        field('Alert channel', '<select data-bind="alertChannel">' + channelOptions(channels, row.alertChannel) + '</select>') +
        '</div>';
    }
    if (view === 'sessions') {
      return '<div class="panel"><h3>Sessions</h3><p class="muted">Sessions are hosted in the organization, then posted here if this server is linked. There is no /session command.</p>' +
        check('modules.sessions', row.modules.sessions !== false, 'Session posts', 'Turn this off to stop organization sessions from posting.') +
        field('Session channel', '<select data-bind="sessionChannel">' + channelOptions(channels, row.sessionChannel) + '</select>') +
        field('Offline alert channel', '<select data-bind="alertChannel">' + channelOptions(channels, row.alertChannel) + '</select>') +
        '</div>';
    }
    var locked = !row.pro;
    return '<div class="panel"><h3>Tickets <span class="pro">PREMIUM</span></h3><p class="muted">' + (locked ? 'Tickets need Premium, Guild Plus, or Guild Ultimate. Press Save after the plan is on your account or an organization you own.' : 'Members run /ticket. The bot opens a private channel. The close button deletes it.') + '</p>' +
      check('modules.tickets', row.modules.tickets !== false && !locked, 'Tickets', 'Also covers /giveaway, /embed, /steal, and /banner.') +
      '</div>';
  }
  function bind(row) {
    document.querySelectorAll('[data-bind]').forEach(function (el) {
      el.onchange = function () {
        var value = el.type === 'checkbox' ? el.checked : (el.type === 'number' ? Number(el.value) : el.value);
        setPath(row, el.getAttribute('data-bind'), value);
        persist(row);
      };
    });
    document.querySelectorAll('[data-list]').forEach(function (el) {
      el.onchange = function () {
        var list = el.getAttribute('data-list');
        var index = Number(el.getAttribute('data-i'));
        var key = el.getAttribute('data-k');
        row[list] = row[list] || [];
        row[list][index] = row[list][index] || {};
        row[list][index][key] = el.value.trim();
        row[list] = row[list].filter(function (item) {
          if (!item) return false;
          return item.label || item.roleId || item.name || item.response;
        });
        persist(row);
      };
    });
    document.querySelectorAll('[data-org]').forEach(function (el) {
      el.onchange = function () {
        row.orgIds = Array.prototype.map.call(document.querySelectorAll('[data-org]:checked'), function (box) { return box.getAttribute('data-org'); });
        row.orgId = row.orgIds[0] || '';
        persist(row);
      };
    });
  }
  function publish(row) {
    var ids = linkedIds(row);
    ids.forEach(function (id) {
      var prev = {};
      try { prev = JSON.parse(localStorage.getItem('guildora_bot_' + id) || '{}'); } catch (e) {}
      localStorage.setItem('guildora_bot_' + id, JSON.stringify(Object.assign(prev, {
        guildId: row.guildId,
        guildName: row.name,
        sessionChannel: row.sessionChannel || '',
        alertChannel: row.alertChannel || '',
        webhookUrl: row.webhookUrl || prev.webhookUrl || '',
        sessions: row.modules.sessions !== false
      })));
    });
    fetch('/api/bot-config', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(row) }).catch(function () {});
    fetch('/api/bot-action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'apply', guildId: row.guildId, automod: row.automod })
    }).catch(function () {});
  }
  function paint() {
    paintList();
    var row = current();
    if (row) ensure(row);
    paintNav(row);
    var panel = document.getElementById('guild-panel');
    if (!row) {
      panel.innerHTML = '<div class="panel"><h2>Connect a Discord server</h2><p class="muted">Invite the bot, run /connect, and paste the code on the left. The dashboard for that server opens here: moderation, automod, welcome, roles, levels, starboard, custom commands, music, and logs.</p></div>';
      return;
    }
    panel.innerHTML = panelFor(row) + '<div class="row"><button class="btn btn-primary" type="button" id="save-guild">Save</button><button class="btn btn-ghost" type="button" id="drop-guild">Remove server</button><span id="save-status" class="muted"></span></div>';
    bind(row);
    persist(row);
    publish(row);
    document.getElementById('save-guild').onclick = function () {
      persist(row);
      publish(row);
      document.getElementById('save-status').textContent = 'Saved.';
    };
    document.getElementById('drop-guild').onclick = function () {
      row.orgIds = [];
      publish(row);
      save(load().filter(function (item) { return item.guildId !== row.guildId; }));
      selected = '';
      location.hash = '';
      paint();
    };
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
      var row = ensure({
        guildId: data.guildId,
        name: data.guildName || 'Bot server',
        icon: safeIcon(data.guildIcon),
        sessionChannel: data.channelId || '',
        alertChannel: data.channelId || '',
        logChannel: data.channelId || '',
        linkedBy: data.userTag || '',
        webhookUrl: data.webhookUrl || '',
        channels: Array.isArray(data.channels) ? data.channels : [],
        orgIds: []
      });
      rows.push(row);
      save(rows);
      publish(row);
      selected = row.guildId;
      view = 'overview';
      location.hash = 'server-' + row.guildId;
      document.getElementById('link-code').value = '';
      status.textContent = row.name + ' is connected.';
      paint();
    }).catch(function () { status.textContent = 'Could not reach Guildora.'; });
  };
  var opened = decodeURIComponent((location.hash || '').replace(/^#server-/, ''));
  if (opened && load().some(function (row) { return String(row.guildId) === opened; })) selected = opened;
  paint();
})();
