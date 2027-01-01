/* lookup-page.js  -  player audit, logbook, reversible warnings */
(function () {
  if (typeof requireAuth === 'function' && !requireAuth()) return;
  var user = (typeof getUser === 'function' ? getUser() : null) || localStorage.getItem('guildora_user') || 'Staff';
  var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
  if (!org || !org.id) { location.href = '/orgs'; return; }
  var API = (typeof GUILDORA_API === 'string' && GUILDORA_API) || 'https://guildora-api.adamjcocolin.workers.dev';
  API = String(API).replace(/\/$/, '');
  var logKey = 'guildora_logbook_' + org.id;
  var state = { target: null, modalAct: null };
  try {
    var un = document.getElementById('user-name');
    if (un) un.textContent = '@' + user;
    var cn = document.getElementById('comm-name');
    if (cn) cn.textContent = org.name || '';
    if (typeof applyOrgTheme === 'function') applyOrgTheme(org);
  } catch (e) {}
  function headers() {
    var h = { 'Content-Type': 'application/json' };
    if (user) h['X-Guildora-User'] = user;
    return h;
  }
  function loadLog() {
    try { return JSON.parse(localStorage.getItem(logKey) || '[]'); } catch (e) { return []; }
  }
  function saveLog(list) {
    try { localStorage.setItem(logKey, JSON.stringify(list || [])); } catch (e) {}
    fetch(API + '/orgs/' + encodeURIComponent(org.id) + '/logbook', {
      method: 'PUT', headers: headers(), body: JSON.stringify({ entries: list })
    }).catch(function () {});
  }
  function isStaff() {
    try {
      if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(user)) return true;
    } catch (e) {}
    var o = String(org.ownerUsername || '').toLowerCase();
    return o === String(user).toLowerCase() || o === '';
  }
  function resolveAv(name, el) {
    if (!name || !el) return;
    if (typeof resolveAvatarUrl === 'function') {
      resolveAvatarUrl(name).then(function (u) { if (u) el.src = u; }).catch(function () {});
      return;
    }
    fetch('https://users.roproxy.com/v1/usernames/users', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [name], excludeBannedUsers: false })
    }).then(function (r) { return r.json(); }).then(function (j) {
      var id = j && j.data && j.data[0] && j.data[0].id;
      if (!id) return;
      return fetch('https://thumbnails.roproxy.com/v1/users/avatar-headshot?userIds=' + id + '&size=150x150&format=Png&isCircular=true');
    }).then(function (r) { return r && r.json ? r.json() : null; }).then(function (t) {
      var url = t && t.data && t.data[0] && t.data[0].imageUrl;
      if (url) el.src = url;
    }).catch(function () {});
  }
  async function loadRecent() {
    var box = document.getElementById('lk-recent');
    box.innerHTML = '<p class="muted" style="padding:0.5rem 0">Loading…</p>';
    var players = [];
    try {
      var res = await fetch(API + '/orgs/' + encodeURIComponent(org.id) + '/servers', { headers: headers() });
      var data = await res.json().catch(function () { return {}; });
      ((data && data.servers) || []).forEach(function (srv) {
        var fps = srv.fps || srv.serverFps || null;
        (srv.playerList || []).forEach(function (p) {
          var name = p.username || p.name;
          if (!name) return;
          if (players.some(function (x) { return x.username === name; })) return;
          players.push({
            username: name,
            displayName: p.displayName || name,
            userId: p.userId,
            fps: p.fps || fps,
            ping: p.ping || p.latency || null,
            placeName: srv.placeName || srv.name || '',
            jobId: srv.jobId || ''
          });
        });
      });
    } catch (e) {}
    if (!players.length) {
      box.innerHTML = '<p class="muted" style="padding:0.5rem 0">No live players. Connector fills this when servers heartbeat.</p>';
      return;
    }
    box.innerHTML = players.map(function (p) {
      return '<div class="lk-recent-item" data-u="' + p.username + '">' +
        '<img alt="" data-av="' + p.username + '">' +
        '<div><strong>@' + p.username + '</strong><span>' +
        (p.placeName ? p.placeName + ' · ' : '') +
        (p.fps != null ? p.fps + ' FPS' : 'In-game') +
        '</span></div></div>';
    }).join('');
    box.querySelectorAll('.lk-recent-item').forEach(function (el) {
      el.onclick = function () { openPlayer(el.getAttribute('data-u'), players.find(function (x) { return x.username === el.getAttribute('data-u'); })); };
      resolveAv(el.getAttribute('data-u'), el.querySelector('img'));
    });
  }
  function openPlayer(username, liveInfo) {
    state.target = username;
    document.getElementById('lk-empty').classList.add('hidden');
    document.getElementById('lk-profile').classList.remove('hidden');
    document.getElementById('lk-name').textContent = '@' + username;
    var av = document.getElementById('lk-av');
    av.removeAttribute('src');
    resolveAv(username, av);
    var entries = loadLog().filter(function (e) { return String(e.username).toLowerCase() === String(username).toLowerCase(); });
    var activeWarns = entries.filter(function (e) { return e.type === 'warn' && !e.reverted; }).length;
    var activeBans = entries.filter(function (e) { return e.type === 'ban' && !e.reverted; }).length;
    var tags = '';
    if (activeBans) tags += '<span class="lk-tag ban">Banned</span>';
    if (activeWarns) tags += '<span class="lk-tag warn">' + activeWarns + ' warn' + (activeWarns > 1 ? 's' : '') + '</span>';
    if (!tags) tags = '<span class="lk-tag">Clean record</span>';
    var role = 'Member';
    try { if (typeof getOrgMemberRole === 'function') role = getOrgMemberRole(org, username) || role; } catch (e) {}
    var reps = {};
    try { reps = JSON.parse(localStorage.getItem('guildora_org_rep_' + org.id) || '{}'); } catch (e2) {}
    var repRow = (reps[String(username).toLowerCase()] || {}).comments || [];
    var score = repRow.reduce(function (n, c) { return n + (Number(c.score) || 0); }, 0);
    document.getElementById('lk-tags').innerHTML = tags + '<span class="lk-tag">Role ' + role + '</span><span class="lk-tag">Rep ' + (score > 0 ? '+' : '') + score + '</span>';
    var grant = document.getElementById('lk-grant');
    if (!grant) {
      grant = document.createElement('div');
      grant.id = 'lk-grant';
      grant.style.cssText = 'display:flex;gap:0.4rem;flex-wrap:wrap;margin:0.7rem 0';
      document.getElementById('lk-actions').insertAdjacentElement('afterend', grant);
    }
    var owner = String(org.ownerUsername || '').toLowerCase() === String(user).toLowerCase();
    var lead = owner || (typeof hasPerm === 'function' && hasPerm(org, user, 'action_manage_binds'));
    grant.innerHTML = lead
      ? '<button type="button" class="btn-lk primary" id="lk-view-all">Let them view everything</button><button type="button" class="btn-lk" id="lk-make-staff">Make staff</button>'
      : '';
    var viewBtn = document.getElementById('lk-view-all');
    var staffBtn = document.getElementById('lk-make-staff');
    if (viewBtn) viewBtn.onclick = function () { giveAccess('viewer'); };
    if (staffBtn) staffBtn.onclick = function () { giveAccess('staff'); };
    var fps = liveInfo && liveInfo.fps != null ? liveInfo.fps : ' - ';
    var ping = liveInfo && liveInfo.ping != null ? liveInfo.ping + ' ms' : ' - ';
    var place = liveInfo && liveInfo.placeName ? liveInfo.placeName : 'Offline / unknown';
    document.getElementById('lk-conn-stats').innerHTML =
      '<span>Server <b>' + place + '</b></span>' +
      '<span>FPS <b>' + fps + '</b></span>' +
      '<span>Ping <b>' + ping + '</b></span>';
    var presence = Math.min(100, 55 + entries.filter(function (e) { return !e.reverted; }).length * 5);
    var professionalism = Math.max(20, 100 - activeWarns * 12 - activeBans * 30);
    var activity = liveInfo ? 92 : 40;
    var overall = Math.round((presence + professionalism + activity) / 3);
    function metric(label, val) {
      return '<div class="lk-metric"><div class="label">' + label + '</div><div class="val">' + val + '%</div>' +
        '<div class="bar"><i style="width:' + val + '%"></i></div></div>';
    }
    document.getElementById('lk-metrics').innerHTML =
      metric('Overall', overall) + metric('Presence', presence) +
      metric('Professionalism', professionalism) + metric('Activity', activity);
    renderLog(username);
  }
  function renderLog(username) {
    var list = loadLog().filter(function (e) {
      return String(e.username).toLowerCase() === String(username).toLowerCase();
    }).sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
    var box = document.getElementById('lk-log');
    if (!list.length) {
      box.innerHTML = '<p class="muted">Nothing here yet.</p>';
      return;
    }
    box.innerHTML = list.map(function (e) {
      var cls = 'lk-entry' + (e.reverted ? ' reverted' : '');
      var revertBtn = (!e.reverted && isStaff() && (e.type === 'warn' || e.type === 'ban' || e.type === 'note'))
        ? '<button type="button" class="btn-lk sm" data-revert="' + e.id + '">Revert</button>'
        : (e.reverted ? '<span class="meta">Reverted</span>' : '');
      return '<div class="' + cls + '"><div class="lk-entry-top">' +
        '<span class="lk-entry-type ' + e.type + '">' + e.type + '</span>' + revertBtn + '</div>' +
        '<p>' + (e.text || '') + '</p>' +
        '<div class="meta">by @' + (e.by || '?') + ' · ' + new Date(e.at || Date.now()).toLocaleString() +
        (e.reverted ? ' · reverted by @' + (e.revertedBy || '') : '') + '</div></div>';
    }).join('');
    box.querySelectorAll('[data-revert]').forEach(function (b) {
      b.onclick = function () { revertEntry(b.getAttribute('data-revert')); };
    });
  }
  function addEntry(type, text) {
    if (!state.target) return;
    var list = loadLog();
    list.unshift({
      id: String(Date.now()) + Math.random().toString(36).slice(2, 6),
      username: state.target, type: type, text: text, by: user, at: Date.now(), reverted: false
    });
    saveLog(list);
    try {
      var hKey = 'guildora_history_' + org.id;
      var hist = JSON.parse(localStorage.getItem(hKey) || '[]');
      hist.unshift({ id: String(Date.now()), type: type, username: state.target, reason: text, by: user, at: Date.now(), active: type === 'warn' || type === 'ban' });
      localStorage.setItem(hKey, JSON.stringify(hist.slice(0, 200)));
    } catch (e) {}
    openPlayer(state.target);
  }
  function revertEntry(id) {
    var list = loadLog();
    var i = list.findIndex(function (e) { return String(e.id) === String(id); });
    if (i < 0) return;
    list[i].reverted = true;
    list[i].revertedBy = user;
    list[i].revertedAt = Date.now();
    saveLog(list);
    openPlayer(state.target);
  }
  function giveAccess(roleId) {
    if (!state.target || typeof grantOrgPerson !== 'function') return;
    var updated = grantOrgPerson(org, state.target, roleId);
    if (updated) org = updated;
    if (typeof guildoraAlert === 'function') {
      guildoraAlert('@' + state.target + (roleId === 'viewer' ? ' can view every channel.' : ' is staff.'), 'Access');
    }
    openPlayer(state.target);
  }
  function openModal(act) {
    if (!state.target) return;
    state.modalAct = act;
    var titles = { comment: 'Add comment', warn: 'Issue warning', ban: 'Ban player', note: 'Staff note', up: 'Upvote', down: 'Downvote' };
    document.getElementById('lk-modal-title').textContent = titles[act] || 'Entry';
    document.getElementById('lk-modal-text').value = '';
    var ov = document.getElementById('lk-modal');
    ov.classList.add('active');
    ov.style.display = 'flex';
  }
  function closeModal() {
    var ov = document.getElementById('lk-modal');
    ov.classList.remove('active');
    ov.style.display = 'none';
  }
  document.getElementById('lk-go').onclick = function () {
    var q = (document.getElementById('lk-search').value || '').trim().replace(/^@/, '');
    if (!q) return;
    var known = (org.members || []).concat([org.ownerUsername, user]).filter(Boolean);
    var hit = known.filter(function (n) { return String(n).toLowerCase() === q.toLowerCase(); })[0] || q;
    openPlayer(hit);
  };
  document.getElementById('lk-search').oninput = function () {
    var q = (this.value || '').trim().toLowerCase().replace(/^@/, '');
    var box = document.getElementById('lk-recent');
    if (!q) { loadRecent(); return; }
    var known = {};
    (org.members || []).forEach(function (n) { if (n) known[String(n).toLowerCase()] = String(n); });
    if (org.ownerUsername) known[String(org.ownerUsername).toLowerCase()] = org.ownerUsername;
    loadLog().forEach(function (e) { if (e.username) known[String(e.username).toLowerCase()] = e.username; });
    var matches = Object.keys(known).filter(function (k) { return k.indexOf(q) >= 0; }).map(function (k) { return known[k]; });
    if (!matches.length) matches = [q.replace(/^@/, '')];
    box.innerHTML = matches.slice(0, 8).map(function (name) {
      var role = 'Member';
      try { if (typeof getOrgMemberRole === 'function') role = getOrgMemberRole(org, name) || role; } catch (e) {}
      return '<div class="lk-recent-item" data-u="' + name + '"><div><strong>@' + name + '</strong><span>' + role + '</span></div></div>';
    }).join('');
    box.querySelectorAll('.lk-recent-item').forEach(function (el) {
      el.onclick = function () { openPlayer(el.getAttribute('data-u')); };
    });
  };
  document.getElementById('lk-search').onkeydown = function (e) {
    if (e.key === 'Enter') document.getElementById('lk-go').click();
  };
  document.querySelectorAll('#lk-actions [data-act]').forEach(function (b) {
    b.onclick = function () { openModal(b.getAttribute('data-act')); };
  });
  document.getElementById('lk-modal-cancel').onclick = closeModal;
  document.getElementById('lk-modal-save').onclick = function () {
    var text = (document.getElementById('lk-modal-text').value || '').trim();
    if (!text) return;
    if (state.modalAct === 'up' || state.modalAct === 'down') {
      var reps = {};
      try { reps = JSON.parse(localStorage.getItem('guildora_org_rep_' + org.id) || '{}'); } catch (e) {}
      var key = String(state.target).toLowerCase();
      var row = reps[key] || { comments: [] };
      row.comments.push({ by: user, text: text, score: state.modalAct === 'up' ? 1 : -1, at: Date.now() });
      reps[key] = row;
      localStorage.setItem('guildora_org_rep_' + org.id, JSON.stringify(reps));
      closeModal();
      openPlayer(state.target);
      return;
    }
    addEntry(state.modalAct, text);
    closeModal();
  };
  document.getElementById('lk-modal').addEventListener('click', function (e) {
    if (e.target.id === 'lk-modal') closeModal();
  });
  loadRecent();
  setInterval(loadRecent, 15000);
})();
