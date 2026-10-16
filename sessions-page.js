(function () {
  window.__guildoraSessionsPageOwns = true;
  if (typeof requireAuth === 'function' && !requireAuth()) return;
  var user = (typeof getUser === 'function' ? getUser() : null) || localStorage.getItem('guildora_user') || 'Host';
  var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
  if (!org || !org.id) { location.href = 'dashboard.html'; return; }

  try {
    var un = document.getElementById('user-name');
    if (un) un.textContent = '@' + user;
    var cn = document.getElementById('comm-name');
    if (cn) cn.textContent = org.name || '';
    if (typeof applyOrgTheme === 'function') applyOrgTheme(org);
  } catch (e) {}

  var key = 'guildora_sessions_' + org.id;
  window.activeSessionId = null;

  function load() {
    try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { return []; }
  }
  function save(list) {
    try { localStorage.setItem(key, JSON.stringify(list || [])); } catch (e) {}
    try { if (typeof orgStorePut === 'function') orgStorePut(org.id, 'sessions', list); } catch (e) {}
  }
  function isLive(s) {
    return !!(s && s.status !== 'ended' && (s.live || s.status === 'live' || s.status === 'active'));
  }
  function showOv() {
    var el = document.getElementById('host-overlay');
    if (!el) return;
    el.classList.add('active');
    el.style.display = 'flex';
    el.style.zIndex = '9999';
  }
  function hideOv() {
    var el = document.getElementById('host-overlay');
    if (!el) return;
    el.classList.remove('active');
    el.style.display = 'none';
  }

  window.openSession = function (sid) {
    var list = load();
    var s = list.find(function (x) { return String(x.id) === String(sid); });
    if (!s) return;
    window.activeSessionId = String(s.id);
    if (s.status !== 'ended') {
      s.live = true; s.status = 'live';
      var i = list.findIndex(function (x) { return String(x.id) === String(sid); });
      if (i >= 0) { list[i] = s; save(list); }
    }
    document.getElementById('view-cal').classList.add('hidden');
    document.getElementById('view-ranking').classList.add('hidden');
    document.getElementById('view-live').classList.remove('hidden');
    document.getElementById('live-title').textContent = s.type || s.title || 'Session';
    document.getElementById('live-meta').textContent =
      (isLive(s) ? 'Live' : s.status) + (s.host ? ' \u00b7 @' + s.host : '') + (s.placeId ? ' \u00b7 ' + s.placeId : '');
    document.getElementById('live-phases').innerHTML =
      '<p class="text-muted" style="margin:0;font-size:0.9rem">Session running. Rank or end when finished.</p>';
    var people = s.attendees || [];
    document.getElementById('attendee-list').innerHTML = people.length
      ? people.map(function (p) { return '<div style="padding:0.35rem 0">@' + (p.username || p) + '</div>'; }).join('')
      : '<span class="text-muted">No attendees yet.</span>';
    renderLive();
  };

  function showCal() {
    document.getElementById('view-live').classList.add('hidden');
    document.getElementById('view-ranking').classList.add('hidden');
    document.getElementById('view-cal').classList.remove('hidden');
    window.activeSessionId = null;
    renderLive();
  }

  function renderLive() {
    var el = document.getElementById('live-sessions-list');
    if (!el) return;
    var list = load().filter(isLive);
    if (!list.length) {
      el.innerHTML = '<span class="text-muted">No live sessions. Press Host to start one.</span>';
      return;
    }
    el.innerHTML = list.map(function (s) {
      return '<div data-sid="' + s.id + '" style="display:flex;align-items:center;gap:0.75rem;padding:0.75rem;border:1px solid rgba(255,255,255,0.08);border-radius:12px;background:#121212;margin-bottom:0.5rem;cursor:pointer">' +
        '<span style="width:8px;height:8px;border-radius:50%;background:#22c55e;flex-shrink:0"></span>' +
        '<div style="flex:1"><strong style="display:block">' + (s.type || 'Session') + '</strong>' +
        '<span style="font-size:0.8rem;color:#a1a1aa">@' + (s.host || '?') + (s.placeId ? ' \u00b7 ' + s.placeId : '') + '</span></div>' +
        '<button type="button" class="btn btn-primary" data-sid="' + s.id + '">Manage</button></div>';
    }).join('');
    el.querySelectorAll('[data-sid]').forEach(function (n) {
      n.onclick = function (e) {
        e.preventDefault();
        openSession(n.getAttribute('data-sid'));
      };
    });
  }

  function renderCal() {
    var cal = document.getElementById('bc-cal');
    if (!cal) return;
    var sessions = load();
    var now = new Date();
    var html = '';
    for (var i = 0; i < 7; i++) {
      var d = new Date(now); d.setDate(now.getDate() - ((now.getDay() + 6) % 7) + i);
      var k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      var todayK = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
      var daySess = sessions.filter(function (s) {
        var x = new Date(s.startsAt || s.createdAt || 0);
        return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth() && x.getDate() === d.getDate();
      });
      html += '<div class="bc-day' + (k === todayK ? ' today' : '') + '">';
      html += '<div class="day-label">' + ['MON','TUE','WED','THU','FRI','SAT','SUN'][i] + '</div>';
      html += '<div class="day-num">' + d.getDate() + '</div>';
      if (!daySess.length) html += '<div style="font-size:0.72rem;color:#6b7280">\u2014</div>';
      daySess.forEach(function (s) {
        html += '<button type="button" class="bc-slot filled" data-sid="' + s.id + '">' + (s.type || 'Session') + (isLive(s) ? ' \u00b7 live' : '') + '</button>';
      });
      html += '</div>';
    }
    cal.innerHTML = html;
    cal.querySelectorAll('[data-sid]').forEach(function (b) {
      b.onclick = function () { openSession(b.getAttribute('data-sid')); };
    });
    var wl = document.getElementById('week-label');
    if (wl) wl.textContent = 'This week';
  }

  function createSession() {
    var type = (document.getElementById('h-type') && document.getElementById('h-type').value) || 'Training';
    var when = document.getElementById('h-when') && document.getElementById('h-when').value;
    var place = ((document.getElementById('h-place') && document.getElementById('h-place').value) || '').trim();
    var startsAt = when ? new Date(when).getTime() : Date.now();
    if (isNaN(startsAt)) startsAt = Date.now();

    var admin = false;
    try {
      if (typeof isPlatformAdmin === 'function') admin = isPlatformAdmin(user);
      if (typeof isAdmin === 'function') admin = admin || isAdmin(user);
    } catch (e) {}
    var u = String(user || '').toLowerCase();
    if (u === 'gsdobie' || u === 'bixqen') admin = true;

    var placeId = place || null;
    var jobId = null;
    var offline = false;
    if (placeId) {
      jobId = 'manual-' + String(Date.now()).slice(-6);
    } else if (admin) {
      offline = true;
      placeId = 'offline-place';
      jobId = 'offline-' + String(Date.now()).slice(-8);
    }

    var list = load();
    var sess = {
      id: String(Date.now()),
      type: type,
      title: type,
      host: user,
      status: 'live',
      live: true,
      startsAt: startsAt,
      createdAt: Date.now(),
      placeId: placeId,
      jobId: jobId,
      offline: offline,
      attendees: []
    };
    list.unshift(sess);
    save(list);
    hideOv();
    renderCal();
    renderLive();
    openSession(sess.id);
  }

  function bind() {
    var host = document.getElementById('btn-host');
    var go = document.getElementById('h-go');
    var cancel = document.getElementById('h-cancel');
    var ov = document.getElementById('host-overlay');
    if (host) host.onclick = function (e) {
      e.preventDefault();
      var inp = document.getElementById('h-when');
      if (inp && !inp.value) {
        var d = new Date();
        d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
        inp.value = d.toISOString().slice(0, 16);
      }
      showOv();
    };
    if (cancel) cancel.onclick = function () { hideOv(); };
    if (ov) ov.addEventListener('click', function (e) { if (e.target === ov) hideOv(); });
    if (go) go.onclick = function (e) { e.preventDefault(); createSession(); };

    var back = document.getElementById('live-back');
    if (back) back.onclick = showCal;
    var end = document.getElementById('btn-end-live');
    if (end) end.onclick = function () {
      if (!window.activeSessionId) return;
      var list = load();
      var i = list.findIndex(function (x) { return String(x.id) === String(window.activeSessionId); });
      if (i >= 0) {
        list[i].status = 'ended';
        list[i].live = false;
        list[i].endedAt = Date.now();
        save(list);
      }
      window.activeSessionId = null;
      showCal();
    };
    var join = document.getElementById('btn-join-session');
    if (join) join.onclick = function () {
      if (typeof guildoraAlert === 'function') guildoraAlert('Join uses the in-game connector when a live server is online.', 'Join');
    };
    var rank = document.getElementById('btn-ranking');
    if (rank) rank.onclick = function () {
      if (!window.activeSessionId) return;
      document.getElementById('view-live').classList.add('hidden');
      document.getElementById('view-ranking').classList.remove('hidden');
      var box = document.getElementById('ranking-list');
      box.innerHTML = '<p class="text-muted">Type a username and rank to promote.</p>' +
        '<div style="display:flex;gap:0.5rem;margin-top:0.75rem;flex-wrap:wrap">' +
        '<input type="text" id="manual-rank-user" placeholder="Username" style="flex:1;min-width:120px">' +
        '<input type="text" id="manual-rank-to" placeholder="Rank name" style="flex:1;min-width:120px">' +
        '<button type="button" class="btn btn-primary" id="manual-rank-go">Promote</button></div>';
      var btn = document.getElementById('manual-rank-go');
      if (btn) btn.onclick = async function () {
        var uu = (document.getElementById('manual-rank-user').value || '').trim();
        var to = (document.getElementById('manual-rank-to').value || '').trim();
        if (!uu || !to) return;
        btn.textContent = '...';
        try {
          if (typeof executeOrgRank === 'function') await executeOrgRank(org.id, { username: uu, toRank: to });
          btn.textContent = 'Done';
        } catch (err) { btn.textContent = 'Fail'; }
      };
    };
    var rb = document.getElementById('rank-back');
    if (rb) rb.onclick = function () {
      if (window.activeSessionId) openSession(window.activeSessionId); else showCal();
    };
    var rd = document.getElementById('btn-rank-done');
    if (rd) rd.onclick = function () {
      if (window.activeSessionId) openSession(window.activeSessionId); else showCal();
    };
  }

  bind();
  setTimeout(bind, 250);
  renderCal();
  renderLive();
})();
