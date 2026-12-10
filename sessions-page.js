/* Guildora Sessions - BloxCord HQ, live checkmarks */
(function () {
  window.__guildoraSessionsPageOwns = true;
  if (typeof requireAuth === 'function' && !requireAuth()) return;
  var user = (typeof getUser === 'function' ? getUser() : null) || localStorage.getItem('guildora_user') || 'Host';
  var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
  if (!org || !org.id) { location.href = '/orgs'; return; }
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
  var state = { weekAnchor: startOfWeek(new Date()), activeId: null, hostMode: 'ondemand', cohosts: [], supervisors: [], helpers: [], rankers: [], addPick: {} };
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
  var SESSION_LIFE = 24 * 60 * 60 * 1000;
  function sessionClock(s) {
    if (!s) return 0;
    if (s.status === 'reserved') return Number(s.startsAt) || 0;
    return Number(s.startedAt) || Number(s.createdAt) || Number(s.startsAt) || 0;
  }
  function expireSessions() {
    var list = load();
    var now = Date.now();
    var ended = [];
    var changed = false;
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s || s.status === 'ended') continue;
      var t = sessionClock(s);
      if (!t || now - t < SESSION_LIFE) continue;
      var phases = (s.phases || []).map(function (p) {
        if (p && p.status === 'running') return Object.assign({}, p, { status: 'done' });
        return p;
      });
      var next = Object.assign({}, s, {
        status: 'ended', live: false, endedAt: now, autoEnded: true,
        activePhase: null, phases: phases, updatedAt: now
      });
      list[i] = next;
      ended.push(next);
      changed = true;
    }
    if (changed) {
      save(list);
      try { renderCal(); if (state.activeId) renderLive(); } catch (e) {}
    }
    ended.forEach(function (s) { if (s.discordMessageId) hookSoon(s); });
    return changed;
  }
  function isAdminUser() {
    try {
      if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(user)) return true;
      if (typeof isAdmin === 'function' && isAdmin(user)) return true;
    } catch (e) {}
    var u = String(user || '').toLowerCase();
    return u === 'gsdobie' || u === 'bixqen';
  }
  function canHost() {
    try {
      if (typeof hasPerm === 'function') return !!hasPerm(org, user, 'action_host_session');
    } catch (e) {}
    return isAdminUser();
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return '&#' + c.charCodeAt(0) + ';';
    });
  }
  var serverCache = { at: 0, players: [] };
  function loadServerPlayers(force) {
    if (!force && serverCache.at && (Date.now() - serverCache.at) < 8000) return Promise.resolve(serverCache.players);
    return fetch(API + '/orgs/' + encodeURIComponent(org.id) + '/servers', { headers: headers() })
      .then(function (r) { return r.json(); })
      .catch(function () { return {}; })
      .then(function (data) {
        var players = [];
        ((data && data.servers) || []).forEach(function (srv) {
          (srv.playerList || []).forEach(function (p) {
            var name = p && (p.username || p.name);
            if (!name) return;
            if (players.some(function (x) { return x.username.toLowerCase() === String(name).toLowerCase(); })) return;
            players.push({ username: String(name), rank: p.rank || p.role || '' });
          });
        });
        serverCache = { at: Date.now(), players: players };
        return players;
      });
  }
  function hookSoon(sess) {
    if (!sess || typeof guildoraPushSessionHook !== 'function') return;
    var before = sess.discordMessageId || '';
    guildoraPushSessionHook(org, sess).then(function (next) {
      if (!next) return;
      var patch = {};
      if (next.discordRemoved) patch.discordMessageId = '';
      else if (next.discordMessageId && next.discordMessageId !== before) patch.discordMessageId = next.discordMessageId;
      if (patch.discordMessageId !== undefined) updateSess(sess.id, patch);
    }).catch(function () {});
  }
  function applyHostGate() {
    var host = canHost();
    document.body.classList.toggle('sess-watch', !host);
    var b = document.getElementById('btn-host');
    if (b) b.hidden = !host;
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
        return '<button type="button" class="cal-slot' + (canHost() ? '' : ' quiet') + '" data-day="' + k + '" data-hour="' + h + '">' + fmtTime(h) + '</button>';
      }).join('');
      return '<div class="cal-day' + (k === todayK ? ' today' : '') + '"><div class="cal-day-name">' + NAMES[i] + '</div><div class="cal-day-num">' + d.getDate() + '</div>' + slots + '</div>';
    }).join('');
    cal.querySelectorAll('[data-sid]').forEach(function (b) { b.onclick = function () { openSession(b.getAttribute('data-sid')); }; });
    cal.querySelectorAll('[data-day]').forEach(function (b) {
      b.onclick = function () {
        if (!canHost()) return;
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
      return '<div class="live-row" data-sid="' + s.id + '"><span class="dot live"></span><div style="flex:1"><strong>' + (s.type || 'Session') + '</strong><span>@' + (s.host || '?') + (s.placeId ? ' · ' + s.placeId : '') + ' · ' + (s.status || 'live') + '</span></div><button type="button" class="btn-sess primary sm" data-sid="' + s.id + '">' + (canHost() ? 'Manage' : 'Watch') + '</button></div>';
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
    if (!canHost()) return;
    state.hostMode = 'ondemand'; state.cohosts = []; state.supervisors = []; state.helpers = []; state.rankers = [];
    document.getElementById('opt-ondemand').classList.add('selected');
    document.getElementById('opt-claim').classList.remove('selected');
    renderRolePicks(); show('view-host'); paintServerNow();
    ['cohosts', 'supervisors', 'helpers', 'rankers'].forEach(function (k) { if (window.__guildoraRolePaint && window.__guildoraRolePaint[k]) window.__guildoraRolePaint[k](); });
  }
  function paintServerNow() {
    var el = document.getElementById('server-now');
    if (!el) return;
    el.innerHTML = '<div class="server-now-head">In your server</div><p class="muted">Checking who is in the Roblox server…</p>';
    loadServerPlayers(true).then(function (players) {
      if (!players.length) {
        el.innerHTML = '<div class="server-now-head">In your server</div><p class="muted">No players detected yet. Join with the game connector, or type a full username and press Enter.</p>';
        return;
      }
      el.innerHTML = '<div class="server-now-head">In your server · ' + players.length + '</div><div class="server-pills">' +
        players.map(function (p) {
          return '<span class="server-pill"><span class="av g-face" data-username="' + esc(p.username) + '"></span>@' + esc(p.username) + '<em>In server</em></span>';
        }).join('') + '</div>';
      if (typeof paintAllAvatars === 'function') paintAllAvatars();
    });
  }
  function renderRolePicks() {
    function chips(arr, boxId, countId) {
      var box = document.getElementById(boxId); var cnt = document.getElementById(countId);
      if (cnt) cnt.textContent = arr.length + ' selected';
      if (!box) return;
      box.innerHTML = arr.map(function (n) {
        return '<span class="role-chip"><span class="av g-face" data-username="' + esc(n) + '"></span>' + esc(n) + ' <button type="button" data-n="' + esc(n) + '">×</button></span>';
      }).join('');
      box.querySelectorAll('button').forEach(function (b) {
        b.onclick = function () {
          var n = b.getAttribute('data-n');
          if (boxId === 'co-picked') state.cohosts = state.cohosts.filter(function (x) { return x !== n; });
          if (boxId === 'sup-picked') state.supervisors = state.supervisors.filter(function (x) { return x !== n; });
          if (boxId === 'help-picked') state.helpers = state.helpers.filter(function (x) { return x !== n; });
          if (boxId === 'rank-picked') state.rankers = state.rankers.filter(function (x) { return x !== n; });
          renderRolePicks();
        };
      });
    }
    chips(state.cohosts, 'co-picked', 'co-count');
    chips(state.supervisors, 'sup-picked', 'sup-count');
    chips(state.helpers, 'help-picked', 'help-count');
    chips(state.rankers, 'rank-picked', 'rank-count');
    if (typeof paintAllAvatars === 'function') paintAllAvatars();
  }
  function wireRoleSearch(inputId, listId, key) {
    var inp = document.getElementById(inputId);
    var box = document.getElementById(listId);
    if (!inp || !box) return;
    function paint() {
      var q = (inp.value || '').trim().toLowerCase().replace(/^@/, '');
      loadServerPlayers(false).then(function (players) {
        var shown = players.filter(function (p) { return !q || p.username.toLowerCase().indexOf(q) >= 0; }).slice(0, 8);
        var exact = q && players.some(function (p) { return p.username.toLowerCase() === q; });
        var html = '';
        if (!shown.length) {
          html = q
            ? '<button type="button" class="suggest-add" data-add="1">Press Enter to add @' + esc(q) + '</button>'
            : '<p class="muted" style="margin:0.35rem 0">No one in the server yet.</p>';
        } else {
          html = shown.map(function (p) {
            var on = state[key].some(function (n) { return n.toLowerCase() === p.username.toLowerCase(); });
            return '<button type="button" class="suggest-row' + (on ? ' on' : '') + '" data-u="' + esc(p.username) + '"><span>@' + esc(p.username) + '</span><em><span class="tag">In server</span>' + (p.rank ? ' · ' + esc(p.rank) : '') + '</em></button>';
          }).join('');
          if (q && !exact) html += '<button type="button" class="suggest-add" data-add="1">Press Enter to add @' + esc(q) + '</button>';
        }
        box.innerHTML = html;
        box.querySelectorAll('[data-u]').forEach(function (b) {
          b.onclick = function () {
            var n = b.getAttribute('data-u');
            var i = state[key].findIndex(function (x) { return x.toLowerCase() === n.toLowerCase(); });
            if (i >= 0) state[key].splice(i, 1); else state[key].push(n);
            inp.value = '';
            renderRolePicks();
            paint();
          };
        });
        var add = box.querySelector('[data-add]');
        if (add) add.onclick = function () { commitTyped(); };
      });
    }
    function commitTyped() {
      var n = (inp.value || '').trim().replace(/^@/, '');
      if (!n) return;
      if (!state[key].some(function (x) { return x.toLowerCase() === n.toLowerCase(); })) state[key].push(n);
      inp.value = '';
      renderRolePicks();
      paint();
    }
    inp.oninput = function () { paint(); };
    inp.onfocus = function () { loadServerPlayers(true).then(paint); };
    inp.onkeydown = function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      commitTyped();
    };
    window.__guildoraRolePaint = window.__guildoraRolePaint || {};
    window.__guildoraRolePaint[key] = paint;
    paint();
  }
  function createSession() {
    if (!canHost()) return;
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
      admin: { cohosts: state.cohosts.slice(), supervisors: state.supervisors.slice(), helpers: state.helpers.slice(), rankers: state.rankers.slice() },
      startedAt: null, endedAt: null
    };
    var list = load(); list.unshift(sess); save(list); openSession(sess.id); hookSoon(sess);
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
    if (s.status === 'ended') { st.textContent = s.autoEnded ? 'Ended after 24h' : 'Ended'; st.className = 'badge soft'; }
    else if (s.status === 'ready') { st.textContent = 'Ready to start'; st.className = 'badge warn'; }
    else { st.textContent = 'Live'; st.className = 'badge'; }
    meta.textContent = (s.placeId && String(s.placeId).indexOf('offline') !== 0 ? s.placeId + ' · ' : '') + '@' + (s.host || '');
    if (s.autoEnded) meta.textContent += ' · closed automatically';
    if (s.startedAt && s.status !== 'ended') {
      var secs = Math.floor((Date.now() - s.startedAt) / 1000);
      var m = Math.floor(secs / 60), sec = secs % 60;
      timer.textContent = m + ':' + String(sec).padStart(2, '0');
    } else timer.textContent = '';
    var addBtn = document.getElementById('btn-add-att');
    var startBtn = document.getElementById('btn-start-sess');
    var endBtn = document.getElementById('btn-end-sess');
    if (addBtn) addBtn.classList.toggle('hidden', !canHost());
    if (!canHost()) { startBtn.classList.add('hidden'); endBtn.classList.add('hidden'); }
    else if (s.status === 'ready') { startBtn.classList.remove('hidden'); endBtn.classList.add('hidden'); }
    else if (s.status === 'ended') { startBtn.classList.add('hidden'); endBtn.classList.add('hidden'); }
    else { startBtn.classList.add('hidden'); endBtn.classList.remove('hidden'); }

    var prow = document.getElementById('phases-row');
    var roster = document.getElementById('roster-strip');
    var admEarly = s.admin || {};
    if (roster) {
      var cols = [
        ['HOST', [s.host].filter(Boolean)],
        ['CO-HOST', admEarly.cohosts || []],
        ['RANKER', admEarly.rankers || []],
        ['SUPERVISOR', admEarly.supervisors || []],
        ['HELPER', admEarly.helpers || []]
      ];
      roster.innerHTML = cols.map(function (col) {
        var people = col[1].filter(Boolean);
        var body = people.length ? people.map(function (n) {
          return '<div class="roster-person"><div class="av g-face" data-username="' + esc(n) + '"></div><span>@' + esc(n) + '</span></div>';
        }).join('') : '<div class="roster-empty">None</div>';
        return '<section class="roster-col"><h4>' + col[0] + '</h4>' + body + '</section>';
      }).join('');
    }
    prow.innerHTML = (s.phases || []).map(function (p) {
      var cls = 'phase-card';
      if (s.activePhase === p.id) cls += ' active';
      if (p.status === 'done') cls += ' done';
      var status = p.status === 'done' ? 'Complete' : (p.status === 'running' ? 'In progress' : 'Not started');
      if (p.status === 'running' && p.startedAt) status = Math.floor((Date.now() - p.startedAt) / 60000) + 'm';
      var btn = '';
      if (s.status === 'live' && canHost() && !p.outcome && p.status === 'idle') btn = '<button type="button" data-phase="' + p.id + '">Start</button>';
      else if (s.status === 'live' && canHost() && !p.outcome && p.status === 'running') btn = '<button type="button" data-phase-end="' + p.id + '">End</button>';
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
        return '<div class="att-row" style="grid-template-columns:minmax(140px,1.5fr) ' + phases.map(function () { return '44px'; }).join(' ') + '">' +
          '<div class="att-name"><div class="av g-face" data-username="' + esc(name) + '"></div><div>@' + esc(name) + (rank ? '<small>' + esc(rank) + '</small>' : '') + '</div></div>' + cells + '</div>';
      }).join('');
      listEl.querySelectorAll('.check-btn').forEach(function (btn) {
        btn.onclick = function () { toggleCheck(btn.getAttribute('data-user'), btn.getAttribute('data-phase')); };
      });
    }

    var adm = s.admin || {};
    function adminRow(name, role) {
      return '<div class="admin-person"><div class="av g-face" data-username="' + esc(name) + '"></div><div class="info"><strong>@' + esc(name) + '</strong><span class="role-tag">' + esc(role) +
        '</span></div></div>';
    }
    var adminHtml = adminRow(s.host || 'Host', 'Host');
    (adm.cohosts || []).forEach(function (n) { adminHtml += adminRow(n, 'Co-host'); });
    (adm.rankers || []).forEach(function (n) { adminHtml += adminRow(n, 'Ranker'); });
    (adm.supervisors || []).forEach(function (n) { adminHtml += adminRow(n, 'Supervisor'); });
    (adm.helpers || []).forEach(function (n) { adminHtml += adminRow(n, 'Helper'); });
    document.getElementById('admin-list').innerHTML = adminHtml;
    if (typeof paintAllAvatars === 'function') paintAllAvatars();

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
    if (!canHost()) return;
    var s = getSess(state.activeId); if (!s || s.status === 'ended') return;
    var checks = Object.assign({}, s.checks || {});
    var userChecks = Object.assign({}, checks[username] || {});
    userChecks[phaseId] = !userChecks[phaseId];
    checks[username] = userChecks;
    updateSess(s.id, { checks: checks });
    renderLive();
  }
  function startPhase(phaseId) {
    var s = getSess(state.activeId); if (!s || !canHost() || s.status === 'ended') return;
    var phases = (s.phases || []).map(function (p) {
      if (p.id === phaseId) return Object.assign({}, p, { status: 'running', startedAt: Date.now() });
      if (p.status === 'running') return Object.assign({}, p, { status: 'done' });
      return p;
    });
    updateSess(s.id, { phases: phases, activePhase: phaseId, status: 'live' }); renderLive(); hookSoon(getSess(s.id));
  }
  function endPhase(phaseId) {
    var s = getSess(state.activeId); if (!s || !canHost()) return;
    var phases = (s.phases || []).map(function (p) {
      if (p.id === phaseId) return Object.assign({}, p, { status: 'done' }); return p;
    });
    updateSess(s.id, { phases: phases, activePhase: null }); renderLive(); hookSoon(getSess(s.id));
  }
  function startSession() {
    if (!canHost()) return;
    var s = updateSess(state.activeId, { status: 'live', live: true, startedAt: Date.now() });
    renderLive(); hookSoon(s);
  }
  function endSession() {
    if (!canHost()) return;
    var s = getSess(state.activeId); if (!s) return;
    var team = [s.host].concat((s.admin && s.admin.cohosts) || [], (s.admin && s.admin.rankers) || [], (s.admin && s.admin.supervisors) || [], (s.admin && s.admin.helpers) || []);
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
      hideOv('grade-overlay'); renderLive(); renderCal(); hookSoon(getSess(state.activeId));
    };
    showOv('grade-overlay');
  }

  async function openAddAtt() {
    if (!canHost()) return;
    state.addPick = {};
    var list = document.getElementById('add-att-list');
    var chips = document.getElementById('add-att-chips');
    list.innerHTML = '<p class="muted">Loading players in your server…</p>';
    showOv('add-att-overlay');
    var players = [];
    try { players = await loadServerPlayers(true); } catch (e) {}
    function paintChips() {
      if (!chips) return;
      var names = Object.keys(state.addPick);
      chips.innerHTML = names.length
        ? names.map(function (n) { return '<span class="role-chip">@' + esc(n) + '</span>'; }).join('')
        : '<span class="muted">Nothing selected yet</span>';
    }
    function commitName(raw) {
      var n = String(raw || '').trim().replace(/^@/, '');
      if (!n) return;
      var known = {};
      players.forEach(function (p) { known[p.username.toLowerCase()] = 1; });
      Object.keys(state.addPick).forEach(function (k) {
        if (known[k.toLowerCase()]) return;
        if (k.length < n.length && n.toLowerCase().indexOf(k.toLowerCase()) === 0) delete state.addPick[k];
      });
      state.addPick[n] = true;
      paintChips();
    }
    function paint(filter) {
      var q = String(filter || '').trim().toLowerCase().replace(/^@/, '');
      var shown = players.filter(function (p) { return !q || p.username.toLowerCase().indexOf(q) >= 0; });
      var exact = shown.some(function (p) { return p.username.toLowerCase() === q; });
      var html = '';
      if (q && !exact) {
        html += '<button type="button" class="suggest-add" id="add-typed">Press Enter to add @' + esc(q) + '</button>';
      }
      if (!shown.length && !q) {
        html += '<p class="muted">Nobody detected in the server. Type the full username and press Enter.</p>';
      }
      html += shown.map(function (p) {
        var on = !!state.addPick[p.username];
        return '<label class="add-att-item' + (on ? ' sel' : '') + '"><input type="checkbox" data-u="' + esc(p.username) + '"' + (on ? ' checked' : '') + '> @' + esc(p.username) +
          '<em class="tag" style="margin-left:auto;color:#4ade80;font-style:normal;font-size:0.72rem">In server</em>' +
          (p.rank ? '<span class="muted">' + esc(p.rank) + '</span>' : '') + '</label>';
      }).join('');
      list.innerHTML = html;
      var typed = document.getElementById('add-typed');
      if (typed) typed.onclick = function () { commitName(q); paint(q); };
      list.querySelectorAll('input[data-u]').forEach(function (inp) {
        inp.onchange = function () {
          var name = inp.getAttribute('data-u');
          if (inp.checked) state.addPick[name] = true;
          else delete state.addPick[name];
          paintChips();
          inp.closest('.add-att-item').classList.toggle('sel', inp.checked);
        };
      });
      paintChips();
    }
    paint('');
    var search = document.getElementById('add-att-search');
    search.value = '';
    search.oninput = function () { paint(search.value); };
    search.onkeydown = function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      var n = search.value.trim().replace(/^@/, '');
      if (!n) return;
      commitName(n);
      search.value = '';
      paint('');
    };
  }
  function confirmAddAtt() {
    if (!canHost()) return;
    var s = getSess(state.activeId); if (!s) return;
    var people = (s.attendees || []).slice();
    Object.keys(state.addPick).forEach(function (name) {
      if (!name) return;
      if (!people.some(function (p) { return String(p.username || p).toLowerCase() === name.toLowerCase(); })) people.push({ username: name });
    });
    var next = updateSess(s.id, { attendees: people });
    hideOv('add-att-overlay'); renderLive(); hookSoon(next);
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
        expireSessions();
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
  wireRoleSearch('co-search', 'co-suggest', 'cohosts');
  wireRoleSearch('sup-search', 'sup-suggest', 'supervisors');
  wireRoleSearch('help-search', 'help-suggest', 'helpers');
  wireRoleSearch('rank-search', 'rank-suggest', 'rankers');
  document.getElementById('live-back').onclick = function () { state.activeId = null; show('view-cal'); renderCal(); };
  document.getElementById('btn-start-sess').onclick = startSession;
  document.getElementById('btn-end-sess').onclick = endSession;
  document.getElementById('btn-add-att').onclick = openAddAtt;
  var joinBtn = document.getElementById('btn-join-sess');
  if (joinBtn) joinBtn.onclick = function () {
    var s = getSess(state.activeId); if (!s) return;
    var url = (typeof guildoraJoinUrl === 'function') ? guildoraJoinUrl(s) : ('/join?sid=' + encodeURIComponent(s.id));
    window.open(url, '_blank', 'noopener');
  };
  var replayBtn = document.getElementById('btn-replay');
  if (replayBtn) replayBtn.onclick = function () {
    var s = getSess(state.activeId); if (!s) return;
    var meta = document.getElementById('replay-meta');
    var box = document.getElementById('replay-timeline');
    if (meta) meta.textContent = (s.type || 'Session') + ' · @' + (s.host || '') + ' · ' + (s.status || '');
    if (box) {
      var rows = (s.phases || []).map(function (p) {
        return '<div class="act-row" style="margin-bottom:0.4rem"><strong>' + esc(p.name) + '</strong><div class="muted">' + esc(p.status || 'idle') + '</div></div>';
      }).join('');
      var names = (s.attendees || []).map(function (p) { return '@' + esc(p.username || p.name || p); }).join(', ') || 'No attendees';
      box.innerHTML = rows + '<p class="muted" style="margin-top:0.6rem">' + names + '</p>';
    }
    showOv('replay-overlay');
  };
  var replayClose = document.getElementById('replay-close');
  if (replayClose) replayClose.onclick = function () { hideOv('replay-overlay'); };
  document.getElementById('add-att-cancel').onclick = function () { hideOv('add-att-overlay'); };
  document.getElementById('add-att-go').onclick = confirmAddAtt;
  document.getElementById('r-cancel').onclick = function () { hideOv('reserve-overlay'); };
  document.getElementById('r-save').onclick = function () {
    if (!canHost()) return;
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
  ['grade-overlay', 'reserve-overlay', 'add-att-overlay', 'replay-overlay'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', function (e) { if (e.target === el) hideOv(id); });
  });
  expireSessions();
  applyHostGate();
  renderCal(); softPull();
  setInterval(function () { if (state.activeId) renderLive(); }, 1000);
  setInterval(function () { expireSessions(); softPull(); }, 15000);
})();
