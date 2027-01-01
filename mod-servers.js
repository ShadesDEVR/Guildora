(function () {
  var KEY = 'guildora_bot_guilds_ui';
  var editing = '';

  function esc(value) {
    return String(value || '').replace(/[&<>"']/g, function (ch) {
      return { '&': '&', '<': '<', '>': '>', '"': '"', "'": '&#39;' }[ch];
    });
  }
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; }
  }
  function save(rows) { localStorage.setItem(KEY, JSON.stringify(rows)); }
  function orgs() {
    return typeof loadPlatformOrgs === 'function' ? (loadPlatformOrgs() || []) : [];
  }
  function planPro() {
    var user = typeof getUser === 'function' ? getUser() : '';
    if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(user)) return true;
    if (typeof isPremiumUser === 'function' && isPremiumUser(user)) return true;
    var acct = typeof getAccountPlan === 'function' ? getAccountPlan(user) : { plan: 'Free' };
    var plan = typeof normalizeOrgPlan === 'function' ? normalizeOrgPlan(acct && acct.plan) : (acct && acct.plan);
    if (plan === 'Premium' || plan === 'Guild+' || plan === 'Ultimate') return true;
    var rows = typeof loadPlatformOrgs === 'function' ? (loadPlatformOrgs() || []) : [];
    return rows.some(function (org) {
      if (!org || String(org.ownerUsername || '').toLowerCase() !== String(user || '').toLowerCase()) return false;
      var p = typeof normalizeOrgPlan === 'function' ? normalizeOrgPlan(org.plan) : org.plan;
      return p === 'Premium' || p === 'Guild+' || p === 'Ultimate';
    });
  }
  function idsOf(row) {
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
      webhookUrl: row.webhookUrl || prev.webhookUrl || '',
      sessions: !row.modules || row.modules.sessions !== false,
      hooks: prev.hooks || {}
    })));
  }
  function publish(row, previousIds) {
    var ids = idsOf(row);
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
  function orgLabel(id) {
    var org = orgs().filter(function (item) { return String(item.id) === String(id); })[0];
    return org ? (org.name || id) : '';
  }

  function safeIcon(url) {
    return /^https:\/\/(cdn|media)\.discordapp\.com\//.test(String(url || '')) ? String(url) : '';
  }
  function picture(row, size) {
    var url = safeIcon(row.icon);
    if (url) return '<img alt="" src="' + esc(url) + '" width="' + size + '" height="' + size + '" style="width:' + size + 'px;height:' + size + 'px;border-radius:12px;object-fit:cover;flex:none">';
    var letter = esc((row.name || 'B').slice(0, 1).toUpperCase());
    return '<span class="org-plus bot" style="width:' + size + 'px;height:' + size + 'px;font-size:1rem">' + letter + '</span>';
  }
  function paintOwned() {
    var box = document.getElementById('bot-owned');
    if (!box) return;
    var rows = load();
    box.innerHTML = rows.length ? rows.map(function (row) {
      var names = idsOf(row).map(orgLabel).filter(Boolean);
      var linked = names.length ? ('Linked to ' + names.join(', ')) : 'Not linked to an organization yet';
      return '<div class="org-row" data-bot="' + esc(row.guildId) + '" style="margin-bottom:0.55rem">' +
        '<div class="org-row-main">' + picture(row, 48) +
        '<div style="min-width:0"><h3>' + esc(row.name || 'Bot server') + '</h3>' +
        '<div class="meta">' + esc(linked) + '</div></div></div>' +
        '<button type="button" class="btn btn-primary" style="padding:0.4rem 0.8rem" data-dash="' + esc(row.guildId) + '">Dashboard</button>' +
        '<button type="button" class="org-link" data-link="' + esc(row.guildId) + '" aria-label="Connect to an organization" title="Connect to an organization">' +
        '<svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4"/><path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07L13 20"/></svg>' +
        '</button></div>';
    }).join('') : '';
    if (typeof window.guildoraBindBotTiles === 'function') window.guildoraBindBotTiles();
  }
  window.guildoraBotCards = function () { return ''; };

  function overlay(open) {
    var box = document.getElementById('bot-overlay');
    if (box) box.classList.toggle('active', !!open);
  }
  function hideSteps() {
    document.getElementById('bot-step-code').style.display = 'none';
    document.getElementById('bot-step-orgs').style.display = 'none';
    document.getElementById('bot-step-edit').style.display = 'none';
    document.getElementById('bot-later').style.display = 'none';
    document.getElementById('bot-remove').style.display = 'none';
  }
  function showCode() {
    document.getElementById('bot-modal-title').textContent = 'Create bot server';
    hideSteps();
    document.getElementById('bot-step-code').style.display = '';
    document.getElementById('bot-go').textContent = 'Connect Discord';
    document.getElementById('bot-go').style.display = '';
    document.getElementById('bot-modal-status').textContent = '';
  }
  function fillSelect(id, channels, current) {
    var html = '<option value="">Choose a channel</option>';
    var seen = false;
    (channels || []).forEach(function (channel) {
      if (String(channel.id) === String(current)) seen = true;
      html += '<option value="' + esc(channel.id) + '"' + (String(channel.id) === String(current) ? ' selected' : '') + '>#' + esc(channel.name) + '</option>';
    });
    if (current && !seen) html += '<option value="' + esc(current) + '" selected>Saved channel</option>';
    document.getElementById(id).innerHTML = html;
  }
  function showEdit(row) {
    editing = row.guildId;
    hideSteps();
    document.getElementById('bot-modal-title').textContent = 'Modify ' + (row.name || 'bot server');
    document.getElementById('bot-step-edit').style.display = '';
    document.getElementById('bot-remove').style.display = '';
    document.getElementById('bot-go').textContent = 'Save';
    document.getElementById('bot-go').style.display = '';
    var pro = planPro();
    row.modules = row.modules || { moderation: true, sessions: true, fun: true, pro: pro };
    row.automod = row.automod || {};
    var mods = [
      ['moderation', 'Moderation', 'Ban, kick, timeout, warn, purge, lock, and roles.'],
      ['sessions', 'Sessions', 'Hosted organization sessions post in the session channel.'],
      ['fun', 'Fun', 'Polls, reminders, dice, coins, and 8ball.'],
      ['pro', 'Pro tools', 'Embeds, tickets, giveaways, emoji steal, and banners.']
    ];
    document.getElementById('bot-edit-modules').innerHTML = mods.map(function (item) {
      var locked = item[0] === 'pro' && !pro;
      var on = !locked && row.modules[item[0]] !== false;
      return '<label style="display:flex;gap:0.5rem;align-items:flex-start;margin:0.4rem 0"><input type="checkbox" data-bot-mod="' + item[0] + '"' + (on ? ' checked' : '') + (locked ? ' disabled' : '') + '><span><strong>' + item[1] + (locked ? ' · needs Pro' : '') + '</strong><br><span class="text-muted" style="font-size:0.8rem">' + item[2] + '</span></span></label>';
    }).join('');
    var filters = [
      ['invites', 'Block Discord invites'],
      ['mentions', 'Block mention spam (5 or more)'],
      ['spam', 'Block spam bursts']
    ];
    document.getElementById('bot-edit-filters').innerHTML = filters.map(function (item) {
      return '<label style="display:flex;gap:0.5rem;align-items:center;margin:0.35rem 0"><input type="checkbox" data-bot-filter="' + item[0] + '"' + (row.automod[item[0]] ? ' checked' : '') + '> ' + item[1] + '</label>';
    }).join('');
    fillSelect('bot-edit-session', row.channels || [], row.sessionChannel);
    fillSelect('bot-edit-alert', row.channels || [], row.alertChannel);
    document.getElementById('bot-modal-status').textContent = (row.channels && row.channels.length) ? '' : 'Loading channels from Discord…';
    overlay(true);
    fetch('/api/bot-action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'channels', guildId: row.guildId })
    }).then(function (r) { return r.json(); }).then(function (data) {
      if (!data || !data.ok || !data.channels) {
        document.getElementById('bot-modal-status').textContent = (row.channels && row.channels.length) ? '' : ((data && data.error) || 'Could not list channels. The saved ones still work.');
        return;
      }
      fillSelect('bot-edit-session', data.channels, row.sessionChannel);
      fillSelect('bot-edit-alert', data.channels, row.alertChannel);
      document.getElementById('bot-modal-status').textContent = '';
    }).catch(function () {
      document.getElementById('bot-modal-status').textContent = (row.channels && row.channels.length) ? '' : 'Could not list channels. The saved ones still work.';
    });
  }
  function showOrgs(row) {
    editing = row.guildId;
    hideSteps();
    document.getElementById('bot-modal-title').textContent = 'Connect to an organization';
    document.getElementById('bot-step-orgs').style.display = '';
    document.getElementById('bot-server-name').textContent = row.name || 'this server';
    document.getElementById('bot-later').style.display = '';
    document.getElementById('bot-go').textContent = 'Save link';
    document.getElementById('bot-go').style.display = '';
    var chosen = idsOf(row);
    var list = orgs();
    document.getElementById('bot-org-picks').innerHTML = list.length ? list.map(function (org) {
      var on = chosen.indexOf(String(org.id)) >= 0;
      return '<label style="display:flex;gap:0.5rem;align-items:center;margin:0.4rem 0"><input type="checkbox" data-bot-org="' + esc(org.id) + '"' + (on ? ' checked' : '') + '> ' + esc(org.name || org.id) + '</label>';
    }).join('') : '<p class="text-muted">No organizations yet. You can connect one later.</p>';
    document.getElementById('bot-modal-status').textContent = '';
    overlay(true);
  }
  function close() {
    editing = '';
    overlay(false);
  }
  function redraw() {
    paintOwned();
  }

  window.guildoraBindBotTiles = function () {
    var create = document.getElementById('tile-bot');
    if (create) create.onclick = function (event) {
      if (event) event.stopPropagation();
      editing = '';
      var input = document.getElementById('bot-code');
      if (input) input.value = '';
      showCode();
      overlay(true);
    };
    document.querySelectorAll('[data-dash]').forEach(function (btn) {
      btn.onclick = function (event) {
        event.stopPropagation();
        location.href = '/bot#server-' + encodeURIComponent(btn.getAttribute('data-dash'));
      };
    });
    document.querySelectorAll('[data-link]').forEach(function (btn) {
      btn.onclick = function (event) {
        event.stopPropagation();
        var row = load().filter(function (item) { return String(item.guildId) === btn.getAttribute('data-link'); })[0];
        if (row) showOrgs(row);
      };
    });
  };

  function boot() {
    paintOwned();
    var cancel = document.getElementById('bot-cancel');
    var later = document.getElementById('bot-later');
    var go = document.getElementById('bot-go');
    var remove = document.getElementById('bot-remove');
    if (remove) remove.onclick = function () {
      var row = load().filter(function (item) { return String(item.guildId) === String(editing); })[0];
      if (!row) { close(); return; }
      publish(Object.assign({}, row, { orgIds: [], orgId: '' }), idsOf(row));
      save(load().filter(function (item) { return String(item.guildId) !== String(row.guildId); }));
      close();
      redraw();
    };
    if (cancel) cancel.onclick = close;
    if (later) later.onclick = function () { close(); redraw(); };
    var box = document.getElementById('bot-overlay');
    if (box) box.addEventListener('click', function (event) { if (event.target === box) close(); });
    if (!go) return;
    go.onclick = function () {
      var status = document.getElementById('bot-modal-status');
      if (document.getElementById('bot-step-edit').style.display !== 'none') {
        var editingRow = load().filter(function (item) { return String(item.guildId) === String(editing); })[0];
        if (!editingRow) { close(); return; }
        var beforeIds = idsOf(editingRow);
        editingRow.sessionChannel = document.getElementById('bot-edit-session').value;
        editingRow.alertChannel = document.getElementById('bot-edit-alert').value;
        editingRow.modules = editingRow.modules || {};
        document.querySelectorAll('[data-bot-mod]').forEach(function (box) {
          editingRow.modules[box.getAttribute('data-bot-mod')] = box.checked;
        });
        editingRow.automod = {};
        document.querySelectorAll('[data-bot-filter]').forEach(function (box) {
          editingRow.automod[box.getAttribute('data-bot-filter')] = box.checked;
        });
        editingRow.pro = planPro();
        save(load().map(function (item) { return String(item.guildId) === String(editingRow.guildId) ? editingRow : item; }));
        publish(editingRow, beforeIds);
        status.textContent = 'Saving filters to Discord…';
        fetch('/api/bot-action', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'apply', guildId: editingRow.guildId, automod: editingRow.automod })
        }).then(function (r) { return r.json(); }).then(function (data) {
          status.textContent = data && data.ok ? 'Saved. ' + (data.note || '') : ((data && data.error) || 'Saved here. Discord filters did not update.');
          redraw();
        }).catch(function () {
          status.textContent = 'Saved here. Discord did not answer, so filters were not updated.';
          redraw();
        });
        return;
      }
      if (document.getElementById('bot-step-orgs').style.display !== 'none') {
        var row = load().filter(function (item) { return String(item.guildId) === String(editing); })[0];
        if (!row) { close(); return; }
        var before = idsOf(row);
        row.orgIds = Array.prototype.map.call(document.querySelectorAll('[data-bot-org]:checked'), function (input) {
          return input.getAttribute('data-bot-org');
        });
        row.orgId = row.orgIds[0] || '';
        save(load().map(function (item) { return String(item.guildId) === String(row.guildId) ? row : item; }));
        publish(row, before);
        close();
        redraw();
        return;
      }
      var code = (document.getElementById('bot-code').value || '').trim();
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
        var pro = planPro();
        var row = {
          guildId: data.guildId,
          name: data.guildName || 'Bot server',
          icon: safeIcon(data.guildIcon),
          sessionChannel: data.channelId || '',
          alertChannel: data.channelId || '',
          webhookUrl: data.webhookUrl || '',
          channels: Array.isArray(data.channels) ? data.channels : [],
          linkedBy: data.userTag || '',
          orgId: '',
          orgIds: [],
          pro: pro,
          modules: { moderation: true, sessions: true, fun: true, pro: pro }
        };
        var rows = load().filter(function (item) { return String(item.guildId) !== String(row.guildId); });
        rows.push(row);
        save(rows);
        publish(row, []);
        showOrgs(row);
      }).catch(function () { status.textContent = 'Could not reach Guildora.'; });
    };
  }
  function refreshIcons() {
    load().forEach(function (row) {
      if (safeIcon(row.icon)) return;
      fetch('/api/bot-action', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'channels', guildId: row.guildId })
      }).then(function (r) { return r.json(); }).then(function (data) {
        if (!data || !safeIcon(data.icon)) return;
        var rows = load();
        var hit = rows.filter(function (item) { return String(item.guildId) === String(row.guildId); })[0];
        if (!hit || safeIcon(hit.icon)) return;
        hit.icon = safeIcon(data.icon);
        if (data.name) hit.name = data.name;
        save(rows);
        redraw();
      }).catch(function () {});
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { boot(); refreshIcons(); });
  else { boot(); refreshIcons(); }
})();
