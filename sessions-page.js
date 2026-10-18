/* Guildora Sessions - BloxCord HQ, live checkmarks */
(function () {
  window.__guildoraSessionsPageOwns = true;
  if (typeof requireAuth === 'function' && !requireAuth()) return;
  var user = (typeof getUser === 'function' ? getUser() : null) || localStorage.getItem('guildora_user') || 'Host';
  var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
  if (!org || !org.id) { location.href = 'dashboard.html'; return; }
  var API = (typeof GUILDORA_API === 'string' && GUILDORA_API) || 'https://guildora-api.adamjcocolin.workers.dev';
  API = String(API).replace(/\/$/, '');
  var key = 'guildora_sessions_' + org.id;
  var bc = null;
  try { bc = new BroadcastChannel('guildora_sess_' + org.id); } catch (e) {}
  var DEFAULT_PHASES = [
    { id: 'briefing', name: 'Briefing' },
    { id: 'drills', name: 'Drills' },
    { id: 'passed', name: 'Passed', outcome: true },
    { id: 'exceptional', name: 'Exceptional', outcome: true }
  ];
  var SLOT_HOURS = [10, 13, 15, 18];
  var NAMES = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
  var state = { weekAnchor: startOfWeek(new Date()), activeId: null, hostMode: 'ondemand', cohosts: [], supervisors: [], helpers: [], addPick: {} };
  try {
    var un = document.getElementById('user-name');
    if (un) un.textContent = '@' + user;
    if (typeof applyOrgTheme === 'function') applyOrgTheme(org);
  } catch (e) {}
  function startOfWeek(d) {
    var x = new Date(d); var day = (x.getDay() + 6) % 7;
    x.setDate(x.getDate() - day); x.setHours(0, 0, 0, 0); return x;
  }
  function dayKey(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function headers() {
    var h = { 'Content-Type': 'application/json' };
    if (user) h['X-Guildora-User'] = user; return h;
  }
  function load() { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { return []; } }
  function save(list) {
    try { localStorage.setItem(key, JSON.stringify(list || [])); } catch (e) {}
    try { if (typeof orgStorePut === 'function') orgStorePut(org.id, 'sessions', list); } catch (e) {}
    fetch(API + '/orgs/' + encodeURIComponent(org.id) + '/sessions', {
      method: 'PUT', headers: headers(), body: JSON.stringify({ sessions: list })
    }).catch(function () {});
    if (bc) { try { bc.postMessage({ type: 'sessions', at: Date.now() }); } catch (e) {} }
  }
  function getSess(id) { return load().find(function (s) { return String(s.id) === String(id); }); }
  function updateSess(id, patch) {
    var list = load();
    var i = list.findIndex(function (s) { return String(s.id) === String(id); });
    if (i < 0) return null;
    list[i] = Object.assign({}, list[i], patch, { updatedAt: Date.now() });
    save(list); return list[i];
  }
  function isLive(s) {
    return !!(s && s.status !== 'ended' && (s.live || s.status === 'live' || s.status === 'active' || s.status === 'ready'));
  }
  function isAdminUser() {
    try {
      if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(user)) return true;
      if (typeof isAdmin === 'function' && isAdmin(user)) return true;
    } catch (e) {}
    var u = String(user || '').toLowerCase();
    return u === 'gsdobie' || u === 'bixqen';
  }
  function show(id) {
    ['view-cal', 'view-host', 'view-live'].forEach(function (v) {
      var el = document.getElementById(v);
      if (el) el.classList.toggle('hidden', v !== id);
    });
  }
  function showOv(id) {
    var el = document.getElementById(id); if (!el) return;
    el.classList.add('active'); el.style.display = 'flex';
  }
  function hideOv(id) {
    var el = document.getElementById(id); if (!el) return;
    el.classList.remove('active'); el.style.display = 'none';
  }
  function fmtTime(h) { return (h % 12 || 12) + ':00 ' + (h < 12 ? 'AM' : 'PM'); }

  function renderCal() {
    var days = []; var a = startOfWeek(state.weekAnchor);
    for (var i = 0; i < 7; i++) { var d = new Date(a); d.setDate(a.getDate() + i); days.push(d); }
    var label = document.getElementById('week-label');
    if (label) label.textContent = days[0].toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' – ' + days[6].toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    var sessions = load(); var todayK = dayKey(new Date());
    var cal = document.getElementById('sess-cal'); if (!cal) return;
    cal.innerHTML = days.map(function (d, i) {
      var k = dayKey(d);
      var daySess = sessions.filter(function (s) { return dayKey(new Date(s.startsAt || s.createdAt || 0)) === k; });
      var slots = SLOT_HOURS.map(function (h) {
        var match = daySess.find(function (s) { return new Date(s.startsAt || 0).getHours() === h; });
        if (match) {
          var cls = 'upcoming';
          if (match.status === 'ended') cls = 'ended';
          else if (isLive(match) && match.status !== 'ready') cls = 'live';
          else if (match.status === 'reserved') cls = 'reserved';
          var tag = match.status === 'ended' ? 'Ended' : (cls === 'live' ? 'Live' : (match.status === 'reserved' ? 'Reserved' : match.type || 'Session'));
          return '<button type="button" class="cal-slot ' + cls + '" data-sid="' + match.id + '">' + fmtTime(h) + ' · ' + tag + '</button>';
        }
        return '<button type="button" class="cal-slot" data-day="' + k + '" data-hour="' + h + '">' + fmtTime(h) + '</button>';
      }).join('');
      return '<div class="cal-day' + (k === todayK ? ' today' : '') + '"><div class="cal-day-name">' + NAMES[i] + '</div><div class="cal-day-num">' + d.getDate() + '</div>' + slots + '</div>';
    }).join('');
    cal.querySelectorAll('[data-sid]').forEach(function (b) { b.onclick = function () { openSession(b.getAttribute('data-sid')); }; });
    cal.querySelectorAll('[data-day]').forEach(function (b) {
      b.onclick = function () {
        state.reserveDay = b.getAttribute('data-day');
        state.reserveHour = Number(b.getAttribute('data-hour'));
        var el = document.getElementById('reserve-when');
        if (el) el.textContent = state.reserveDay + ' at ' + fmtTime(state.reserveHour);
        showOv('reserve-overlay');
      };
    });
    renderLiveStrip();
  }

  function renderLiveStrip() {
    var list = load().filter(function (s) { return isLive(s) || s.status === 'ready'; });
    var el = document.getElementById('live-list'); if (!el) return;
    if (!list.length) { el.innerHTML = '<span class="muted">No live sessions. Press Host to start one.</span>'; return; }
    el.innerHTML = list.map(function (s) {
      return '<div class="live-row" data-sid="' + s.id + '"><span class="dot live"></span><div style="flex:1"><strong>' + (s.type || 'Session') + '</strong><span>@' + (s.host || '?') + (s.placeId ? ' · ' + s.placeId : '') + ' · ' + (s.status || 'live') + '</span></div><button type="button" class="btn-sess primary sm" data-sid="' + s.id + '">Manage</button></div>';
    }).join('');
    el.querySelectorAll('[data-sid]').forEach(function (n) {
      n.onclick = function (e) { e.preventDefault(); openSession(n.getAttribute('data-sid')); };
    });
  }


  function applySessionPlaces() {
    var sel = document.getElementById('h-type');
    var place = document.getElementById('h-place');
    if (!sel || !org) return;
    var list = org.sessionPlaces || [];
    if (list.length) {
      sel.innerHTML = list.map(function (p) {
        return '<option value="' + String(p.type).replace(/"/g, '') + '" data-pid="' + (p.placeId || '') + '">' + p.type + (p.name ? ' · ' + p.name : '') + '</option>';
      }).join('');
    }
    function fill() {
      var opt = sel.options[sel.selectedIndex];
      var pid = opt && opt.getAttribute('data-pid');
      if (place && pid) place.value = pid;
    }
    sel.onchange = fill;
    fill();
  }

  function openHost() {
    state.hostMode = 'ondemand'; state.cohosts = []; state.supervisors = []; state.helpers = [];
    document.getElementById('opt-ondemand').classList.add('selected');
    document.getElementById('opt-claim').classList.remove('selected');
    renderRolePicks(); show('view-host');
  }
  function renderRolePicks() {
    function chips(arr, boxId, countId) {
      var box = document.getElementById(boxId); var cnt = document.getElementById(countId);
      if (cnt) cnt.textContent = arr.length + ' selected';
      if (!box) return;
      box.innerHTML = arr.map(function (n) {
        return '<span class="role-chip">' + n + ' <button type="button" data-n="' + n + '">×</button></span>';
      }).join('');
      box.querySelectorAll('button').forEach(function (b) {
        b.onclick = function () {
          var n = b.getAttribute('data-n');
          if (boxId === 'co-picked') state.cohosts = state.cohosts.filter(function (x) { return x !== n; });
          if (boxId === 'sup-picked') state.supervisors = state.supervisors.filter(function (x) { return x !== n; });
          if (boxId === 'help-picked') state.helpers = state.helpers.filter(function (x) { return x !== n; });
          renderRolePicks();
        };
      });
    }
    chips(state.cohosts, 'co-picked', 'co-count');
    chips(state.supervisors, 'sup-picked', 'sup-count');
    chips(state.helpers, 'help-picked', 'help-count');
  }
  function wireRoleSearch(inputId, arrRef) {
    var inp = document.getElementById(inputId); if (!inp) return;
    inp.onkeydown = function (e) {
      if (e.key !== 'Enter') return; e.preventDefault();
      var n = (inp.value || '').trim().replace(/^@/, ''); if (!n) return;
      if (arrRef === 'co' && state.cohosts.indexOf(n) < 0) state.cohosts.push(n);
      if (arrRef === 'sup' && state.supervisors.indexOf(n) < 0) state.supervisors.push(n);
      if (arrRef === 'help' && state.helpers.indexOf(n) < 0) state.helpers.push(n);
      inp.value = ''; renderRolePicks();
    };
  }
  function createSession() {
    var type = (document.getElementById('h-type') && document.getElementById('h-type').value) || 'Training';
    var place = ((document.getElementById('h-place') && document.getElementById('h-place').value) || '').trim();
    var placeId = place || null; var jobId = null; var offline = false;
    if (placeId) jobId = 'manual-' + String(Date.now()).slice(-6);
    else if (isAdminUser()) { offline = true; placeId = 'offline-place'; jobId = 'offline-' + String(Date.now()).slice(-8); }
    var sess = {
      id: String(Date.now()), type: type, title: type, host: user, status: 'ready', live: true,
      startsAt: Date.now(), createdAt: Date.now(), updatedAt: Date.now(), placeId: placeId, jobId: jobId, offline: offline,
      phases: DEFAULT_PHASES.map(function (p) { return { id: p.id, name: p.name, outcome: !!p.outcome, status: 'idle', startedAt: null }; }),
      activePhase: null, attendees: [], checks: {}, grades: {},
      admin: { cohosts: state.cohosts.slice(), supervisors: state.supervisors.slice(), helpers: state.helpers.slice() },
      startedAt: null, endedAt: null
    };
    var list = load(); list.unshift(sess); save(list); openSession(sess.id);
  }

  function openSession(id) {
    var s = getSess(id); if (!s) return;
    state.activeId = String(s.id);
    if (!s.phases) {
      s.phases = DEFAULT_PHASES.map(function (p) { return { id: p.id, name: p.name, outcome: !!p.outcome, status: 'idle', startedAt: null }; });
      updateSess(s.id, { phases: s.phases });
    }
    if (!s.checks) updateSess(s.id, { checks: {} });
    if (!s.admin) updateSess(s.id, { admin: { cohosts: [], supervisors: [], helpers: [] } });
    show('view-live'); renderLive();
  }

  function renderLive() {
    var s = getSess(state.activeId); if (!s) return;
    document.getElementById('live-title').textContent = s.type || 'Session';
    var st = document.getElementById('live-status');
    var meta = document.getElementById('live-meta');
    var timer = document.getElementById('live-timer');
    if (s.status === 'ended') { st.textContent = 'Ended'; st.className = 'badge soft'; }
    else if (s.status === 'ready') { st.textContent = 'Ready to start'; st.className = 'badge warn'; }
    else { st.textContent = 'Live'; st.className = 'badge'; }
    meta.textContent = (s.placeId ? s.placeId + ' · ' : '') + '@' + (s.host || '');
    if (s.startedAt && s.status !== 'ended') {
      var secs = Math.floor((Date.now() - s.startedAt) / 1000);
      var m = Math.floor(secs / 60), sec = secs % 60;
      timer.textContent = m + ':' + String(sec).padStart(2, '0');
    } else timer.textContent = '';
    var startBtn = document.getElementById('btn-start-sess');
    var endBtn = document.getElementById('btn-end-sess');
    if (s.status === 'ready') { startBtn.classList.remove('hidden'); endBtn.classList.add('hidden'); }
    else if (s.status === 'ended') { startBtn.classList.add('hidden'); endBtn.classList.add('hidden'); }
    else { startBtn.classList.add('hidden'); endBtn.classList.remove('hidden'); }

    var prow = document.getElementById('phases-row');
    prow.innerHTML = (s.phases || []).map(function (p) {
      var cls = 'phase-card';
      if (s.activePhase === p.id) cls += ' active';
      if (p.status === 'done') cls += ' done';
      var status = p.status === 'done' ? 'Complete' : (p.status === 'running' ? 'In progress' : 'Not started');
      if (p.status === 'running' && p.startedAt) status = Math.floor((Date.now() - p.startedAt) / 60000) + 'm';
      var btn = '';
      if (s.status === 'live' && !p.outcome && p.status === 'idle') btn = '<button type="button" data-phase="' + p.id + '">Start</button>';
      else if (s.status === 'live' && !p.outcome && p.status === 'running') btn = '<button type="button" data-phase-end="' + p.id + '">End</button>';
      return '<div class="' + cls + '"><div class="phase-name"><span class="phase-dot"></span>' + p.name +
        '</div><div class="phase-status">' + status + '</div>' + btn + '</div>';
    }).join('');
    prow.querySelectorAll('[data-phase]').forEach(function (b) { b.onclick = function () { startPhase(b.getAttribute('data-phase')); }; });
    prow.querySelectorAll('[data-phase-end]').forEach(function (b) { b.onclick = function () { endPhase(b.getAttribute('data-phase-end')); }; });

    var phases = (s.phases || []).filter(function (p) { return !p.outcome; }).concat((s.phases || []).filter(function (p) { return p.outcome; }));
    phases = phases.slice(0, 4);
    var head = document.getElementById('att-table-head');
    head.style.gridTemplateColumns = 'minmax(110px,1.5fr) ' + phases.map(function () { return '44px'; }).join(' ');
    head.innerHTML = '<span>Attendee</span>' + phases.map(function (p) { return '<span>' + p.name.slice(0, 8) + '</span>'; }).join('');

    var people = s.attendees || [];
    document.getElementById('att-count').textContent = people.length ? '· ' + people.length : '';
    var listEl = document.getElementById('attendee-list');
    if (!people.length) {
      listEl.innerHTML = '<p class="muted" style="padding:0.85rem 0;margin:0;font-size:0.85rem">No attendees yet. Use + Add attendees.</p>';
    } else {
      listEl.innerHTML = people.map(function (p) {
        var name = p.username || p.name || p;
        var rank = p.rank || '';
        var checks = (s.checks && s.checks[name]) || {};
        var cells = phases.map(function (ph) {
          return '<button type="button" class="check-btn' + (checks[ph.id] ? ' on' : '') + '" data-user="' + name + '" data-phase="' + ph.id + '"></button>';
        }).join('');
        return '<div class="att-row" style="grid-template-columns:minmax(110px,1.5fr) ' + phases.map(function () { return '44px'; }).join(' ') + '">' +
          '<div class="att-name"><div class="av"></div><div>@' + name + (rank ? '<small>' + rank + '</small>' : '') + '</div></div>' + cells + '</div>';
      }).join('');
      listEl.querySelectorAll('.check-btn').forEach(function (btn) {
        btn.onclick = function () { toggleCheck(btn.getAttribute('data-user'), btn.getAttribute('data-phase')); };
      });
    }

    var adm = s.admin || {};
    function adminRow(name, role, pct) {
      return '<div class="admin-person"><div class="av"></div><div class="info"><strong>@' + name + '</strong><span class="role-tag">' + role +
        '</span></div><span class="pct' + (pct >= 90 ? ' hi' : '') + '">' + pct + '%</span></div>';
    }
    var adminHtml = adminRow(s.host, 'Host', 98);
    (adm.cohosts || []).forEach(function (n) { adminHtml += adminRow(n, 'Co-host', 94); });
    (adm.supervisors || []).forEach(function (n) { adminHtml += adminRow(n, 'Supervisor', 91); });
    (adm.helpers || []).forEach(function (n) { adminHtml += adminRow(n, 'Helper', 89); });
    document.getElementById('admin-list').innerHTML = adminHtml;

    if (s.status === 'ended') {
      document.getElementById('summary-box').classList.remove('hidden');
      var pass = 0, total = people.length;
      people.forEach(function (p) {
        var name = p.username || p.name || p;
        if ((s.checks && s.checks[name] || {}).passed) pass++;
      });
      var dur = s.startedAt && s.endedAt ? Math.round((s.endedAt - s.startedAt) / 60000) : 0;
      document.getElementById('summary-stats').innerHTML =
        '<div>Duration <strong>' + dur + 'm</strong></div><div>Attendees <strong>' + total + '</strong></div>' +
        '<div>Pass rate <strong>' + (total ? Math.round(pass / total * 100) : 0) + '%</strong></div>';
    } else document.getElementById('summary-box').classList.add('hidden');
  }

  function toggleCheck(username, phaseId) {
    var s = getSess(state.activeId); if (!s || s.status === 'ended') return;
    var checks = Object.assign({}, s.checks || {});
    var userChecks = Object.assign({}, checks[username] || {});
    userChecks[phaseId] = !userChecks[phaseId];
    checks[username] = userChecks;
    updateSess(s.id, { checks: checks });
    renderLive();
  }
  function startPhase(phaseId) {
    var s = getSess(state.activeId); if (!s) return;
    var phases = (s.phases || []).map(function (p) {
      if (p.id === phaseId) return Object.assign({}, p, { status: 'running', startedAt: Date.now() });
      if (p.status === 'running') return Object.assign({}, p, { status: 'done' });
      return p;
    });
    updateSess(s.id, { phases: phases, activePhase: phaseId, status: 'live' }); renderLive();
  }
  function endPhase(phaseId) {
    var s = getSess(state.activeId); if (!s) return;
    var phases = (s.phases || []).map(function (p) {
      if (p.id === phaseId) return Object.assign({}, p, { status: 'done' }); return p;
    });
    updateSess(s.id, { phases: phases, activePhase: null }); renderLive();
  }
  function startSession() { updateSess(state.activeId, { status: 'live', live: true, startedAt: Date.now() }); renderLive(); }
  function endSession() {
    var s = getSess(state.activeId); if (!s) return;
    var team = [s.host].concat((s.admin && s.admin.cohosts) || [], (s.admin && s.admin.supervisors) || [], (s.admin && s.admin.helpers) || []);
    team = team.filter(function (n, i, a) { return n && a.indexOf(n) === i; });
    var box = document.getElementById('grade-list');
    box.innerHTML = team.map(function (n) {
      return '<div class="grade-row"><span>@' + n + '</span><div class="stars">' +
        [1,2,3,4,5].map(function (i) { return '<button type="button" class="star" data-u="' + n + '" data-v="' + i + '">★</button>'; }).join('') +
        '</div></div>';
    }).join('');
    var grades = {};
    box.querySelectorAll('.star').forEach(function (b) {
      b.onclick = function () {
        var u = b.getAttribute('data-u'); var v = Number(b.getAttribute('data-v')); grades[u] = v;
        box.querySelectorAll('.star[data-u="' + u + '"]').forEach(function (x) { x.classList.toggle('on', Number(x.getAttribute('data-v')) <= v); });
      };
    });
    document.getElementById('btn-submit-grades').onclick = function () {
      updateSess(state.activeId, { status: 'ended', live: false, endedAt: Date.now(), grades: grades });
      hideOv('grade-overlay'); renderLive(); renderCal();
    };
    showOv('grade-overlay');
  }

  async function openAddAtt() {
    state.addPick = {};
    var list = document.getElementById('add-att-list');
    list.innerHTML = '<p class="muted">Loading…</p>'; showOv('add-att-overlay');
    var players = [];
    try {
      var res = await fetch(API + '/orgs/' + encodeURIComponent(org.id) + '/servers', { headers: headers() });
      var data = await res.json().catch(function () { return {}; });
      ((data && data.servers) || []).forEach(function (srv) {
        (srv.playerList || []).forEach(function (p) {
          var name = p.username || p.name;
          if (name && !players.some(function (x) { return x.username === name; })) players.push({ username: name, rank: p.rank || '' });
        });
      });
    } catch (e) {}
    function paint(filter) {
      var q = (filter || '').toLowerCase();
      var shown = players.filter(function (p) { return !q || p.username.toLowerCase().indexOf(q) >= 0; });
      if (!shown.length && q) {
        list.innerHTML = '<div class="add-att-item sel"><input type="checkbox" checked disabled> Add <strong>@' + filter + '</strong></div>';
        state.addPick[filter] = true; return;
      }
      if (!shown.length) { list.innerHTML = '<p class="muted">Type a username and press Enter.</p>'; return; }
      list.innerHTML = shown.map(function (p) {
        var on = !!state.addPick[p.username];
        return '<label class="add-att-item' + (on ? ' sel' : '') + '"><input type="checkbox" data-u="' + p.username + '"' + (on ? ' checked' : '') + '> @' + p.username + '</label>';
      }).join('');
      list.querySelectorAll('input[data-u]').forEach(function (inp) {
        inp.onchange = function () {
          if (inp.checked) state.addPick[inp.getAttribute('data-u')] = true;
          else delete state.addPick[inp.getAttribute('data-u')];
        };
      });
    }
    paint('');
    var search = document.getElementById('add-att-search');
    search.value = '';
    search.oninput = function () { paint(search.value.trim()); };
    search.onkeydown = function (e) {
      if (e.key === 'Enter') { e.preventDefault(); var n = search.value.trim().replace(/^@/, ''); if (n) { state.addPick[n] = true; paint(n); } }
    };
  }
  function confirmAddAtt() {
    var s = getSess(state.activeId); if (!s) return;
    var people = (s.attendees || []).slice();
    Object.keys(state.addPick).forEach(function (name) {
      if (!people.some(function (p) { return (p.username || p) === name; })) people.push({ username: name });
    });
    updateSess(s.id, { attendees: people }); hideOv('add-att-overlay'); renderLive();
  }

  function softPull() {
    fetch(API + '/orgs/' + encodeURIComponent(org.id) + '/sessions', { headers: headers() })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !Array.isArray(data.sessions) || !data.sessions.length) return;
        var local = load(); var byId = {};
        local.forEach(function (s) { byId[String(s.id)] = s; });
        data.sessions.forEach(function (s) {
          var id = String(s.id); var cur = byId[id];
          if (!cur) byId[id] = s;
          else if ((s.updatedAt || 0) > (cur.updatedAt || 0)) byId[id] = Object.assign({}, cur, s);
        });
        var merged = Object.keys(byId).map(function (k) { return byId[k]; });
        merged.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
        try { localStorage.setItem(key, JSON.stringify(merged)); } catch (e) {}
        if (state.activeId) renderLive(); renderCal();
      }).catch(function () {});
  }
  if (bc) bc.onmessage = function () { if (state.activeId) renderLive(); renderCal(); };
  window.addEventListener('storage', function (e) {
    if (e.key === key) { if (state.activeId) renderLive(); renderCal(); }
  });

  document.getElementById('btn-host').onclick = function (e) { e.preventDefault(); openHost(); };
  document.getElementById('host-back').onclick = function () { show('view-cal'); renderCal(); };
  document.getElementById('opt-ondemand').onclick = function () {
    state.hostMode = 'ondemand'; this.classList.add('selected');
    document.getElementById('opt-claim').classList.remove('selected');
  };
  document.getElementById('opt-claim').onclick = function () {
    state.hostMode = 'claim'; this.classList.add('selected');
    document.getElementById('opt-ondemand').classList.remove('selected');
  };
  document.getElementById('h-go').onclick = function (e) { e.preventDefault(); createSession(); };
  wireRoleSearch('co-search', 'co'); wireRoleSearch('sup-search', 'sup'); wireRoleSearch('help-search', 'help');
  document.getElementById('live-back').onclick = function () { state.activeId = null; show('view-cal'); renderCal(); };
  document.getElementById('btn-start-sess').onclick = startSession;
  document.getElementById('btn-end-sess').onclick = endSession;
  document.getElementById('btn-add-att').onclick = openAddAtt;
  document.getElementById('add-att-cancel').onclick = function () { hideOv('add-att-overlay'); };
  document.getElementById('add-att-go').onclick = confirmAddAtt;
  document.getElementById('r-cancel').onclick = function () { hideOv('reserve-overlay'); };
  document.getElementById('r-save').onclick = function () {
    var parts = state.reserveDay.split('-');
    var startsAt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), state.reserveHour, 0, 0).getTime();
    var type = document.getElementById('r-type').value || 'Training';
    var list = load();
    list.unshift({
      id: String(Date.now()), type: type, title: type, host: user, status: 'reserved', live: false,
      startsAt: startsAt, createdAt: Date.now(), updatedAt: Date.now(), attendees: [], checks: {},
      phases: DEFAULT_PHASES.map(function (p) { return { id: p.id, name: p.name, outcome: !!p.outcome, status: 'idle' }; }),
      admin: { cohosts: [], supervisors: [], helpers: [] }
    });
    save(list); hideOv('reserve-overlay'); renderCal();
  };
  document.getElementById('wk-prev').onclick = function () {
    state.weekAnchor = new Date(state.weekAnchor); state.weekAnchor.setDate(state.weekAnchor.getDate() - 7); renderCal();
  };
  document.getElementById('wk-next').onclick = function () {
    state.weekAnchor = new Date(state.weekAnchor); state.weekAnchor.setDate(state.weekAnchor.getDate() + 7); renderCal();
  };
  document.getElementById('wk-today').onclick = function () { state.weekAnchor = startOfWeek(new Date()); renderCal(); };
  ['grade-overlay', 'reserve-overlay', 'add-att-overlay'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', function (e) { if (e.target === el) hideOv(id); });
  });
  renderCal(); softPull();
  setInterval(function () { softPull(); if (state.activeId) renderLive(); }, 2500);
})();
