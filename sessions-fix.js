/* sessions-fix.js — host, live list, join queue, server sync */
(function () {
  var API = (typeof GUILDORA_API === 'string' && GUILDORA_API) || 'https://guildora-api.adamjcocolin.workers.dev';
  API = String(API).replace(/\/$/, '');

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  function orgId() {
    try {
      var o = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
      return o && o.id ? String(o.id) : null;
    } catch (e) { return null; }
  }

  function userName() {
    try {
      return (typeof getUser === 'function' ? getUser() : null) || localStorage.getItem('guildora_user') || 'Host';
    } catch (e) { return 'Host'; }
  }

  function headers() {
    var h = { 'Content-Type': 'application/json' };
    var u = userName();
    if (u) h['X-Guildora-User'] = u;
    return h;
  }

  function localKey(id) { return 'guildora_sessions_' + id; }

  function readLocal(id) {
    try { return JSON.parse(localStorage.getItem(localKey(id)) || '[]'); } catch (e) { return []; }
  }

  function writeLocal(id, list) {
    try { localStorage.setItem(localKey(id), JSON.stringify(list || [])); } catch (e) {}
  }

  async function pullSessions(id) {
    try {
      var res = await fetch(API + '/orgs/' + encodeURIComponent(id) + '/sessions', { headers: headers() });
      var data = await res.json().catch(function () { return {}; });
      if (data && Array.isArray(data.sessions)) {
        writeLocal(id, data.sessions);
        return data.sessions;
      }
    } catch (e) {}
    return readLocal(id);
  }

  async function pushSessions(id, list) {
    writeLocal(id, list);
    try {
      await fetch(API + '/orgs/' + encodeURIComponent(id) + '/sessions', {
        method: 'PUT',
        headers: headers(),
        body: JSON.stringify({ sessions: list })
      });
    } catch (e) {}
    try {
      if (typeof orgStorePut === 'function') orgStorePut(id, 'sessions', list);
    } catch (e2) {}
  }

  async function fetchLiveServers(id) {
    try {
      var res = await fetch(API + '/orgs/' + encodeURIComponent(id) + '/servers', { headers: headers() });
      var data = await res.json().catch(function () { return {}; });
      return (data && data.servers) || [];
    } catch (e) { return []; }
  }

  async function queueJoin(id, payload) {
    var res = await fetch(API + '/orgs/' + encodeURIComponent(id) + '/join-queue', {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(payload)
    });
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok || data.ok === false) throw new Error(data.error || 'Join queue failed');
    return data;
  }

  function isLive(s) {
    if (!s || s.status === 'ended') return false;
    return !!(s.live || s.status === 'live' || s.status === 'active');
  }

  function ensureOverlayCss() {
    if (document.getElementById('sessions-fix-css')) return;
    var st = document.createElement('style');
    st.id = 'sessions-fix-css';
    st.textContent = '#host-overlay.active,#host-overlay[style*="flex"]{display:flex!important;align-items:center;justify-content:center;position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:120}#host-overlay .modal{background:#121212;border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:1.25rem;max-width:420px;width:92%}#host-overlay label{display:block;font-size:.78rem;color:#a1a1aa;margin:.55rem 0 .25rem;font-weight:600}#host-overlay input,#host-overlay select{width:100%;box-sizing:border-box;padding:.55rem .75rem;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:#0c0c0c;color:#f4f4f5;font:inherit}.live-sess-card{display:flex;align-items:center;gap:.75rem;padding:.85rem 1rem;border:1px solid rgba(255,255,255,.08);border-radius:14px;background:#121212;margin-bottom:.55rem}.live-sess-card .dot{width:8px;height:8px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 4px rgba(34,197,94,.15);flex-shrink:0}.live-sess-card strong{display:block;font-size:.95rem}.live-sess-card span{font-size:.8rem;color:#a1a1aa}';
    document.head.appendChild(st);
  }

  ready(function () {
    if (!/org-sessions\.html/i.test(location.pathname + location.href)) return;
    ensureOverlayCss();

    var id = orgId();
    if (!id) return;

    var hostBtn = document.getElementById('btn-host');
    var overlay = document.getElementById('host-overlay');
    var goBtn = document.getElementById('h-go');
    var cancelBtn = document.getElementById('h-cancel');
    var joinBtn = document.getElementById('btn-join-session');
    var endBtn = document.getElementById('btn-end-live');

    window.loadSessions = function () { return readLocal(id); };
    window.saveSessions = function (list) {
      writeLocal(id, list);
      pushSessions(id, list);
    };

    function renderLiveCards(list) {
      var el = document.getElementById('live-sessions-list');
      if (!el) return;
      var live = (list || []).filter(isLive);
      if (!live.length) {
        el.innerHTML = '<span class="text-muted">No live sessions right now. Press Host to start one.</span>';
        return;
      }
      el.innerHTML = live.map(function (s) {
        return '<div class="live-sess-card" data-sid="' + s.id + '">' +
          '<span class="dot"></span>' +
          '<div style="flex:1;min-width:0">' +
          '<strong>' + (s.type || s.title || 'Session') + '</strong>' +
          '<span>@' + (s.host || '?') + (s.placeId ? ' · place ' + s.placeId : '') + (s.jobId ? ' · server ' + String(s.jobId).slice(0, 8) + '…' : '') + '</span>' +
          '</div>' +
          '<button type="button" class="btn btn-primary btn-open-live" data-sid="' + s.id + '">Open</button>' +
          '</div>';
      }).join('');
      el.querySelectorAll('.btn-open-live').forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          var sid = b.getAttribute('data-sid');
          if (sid && typeof openSession === 'function') openSession(sid);
        };
      });
    }

    window.renderLive = function () {
      renderLiveCards(readLocal(id));
    };

    if (hostBtn) {
      hostBtn.style.display = '';
      hostBtn.onclick = function (e) {
        e.preventDefault();
        var inp = document.getElementById('h-when');
        if (inp && !inp.value) {
          var d = new Date();
          d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
          inp.value = d.toISOString().slice(0, 16);
        }
        if (overlay) {
          overlay.classList.add('active');
          overlay.style.display = 'flex';
        }
      };
    }

    if (cancelBtn) {
      cancelBtn.onclick = function () {
        if (overlay) {
          overlay.classList.remove('active');
          overlay.style.display = 'none';
        }
      };
    }

    if (goBtn) {
      goBtn.onclick = async function () {
        try {
          var type = (document.getElementById('h-type') && document.getElementById('h-type').value) || 'Training';
          var when = document.getElementById('h-when') && document.getElementById('h-when').value;
          var place = document.getElementById('h-place') && document.getElementById('h-place').value.trim();
          var startsAt = when ? new Date(when).getTime() : Date.now();
          if (isNaN(startsAt)) startsAt = Date.now();
          var goLive = !when || startsAt <= Date.now() + 60000;

          var servers = await fetchLiveServers(id);
          var best = servers[0] || null;

          var list = readLocal(id);
          var sess = {
            id: String(Date.now()),
            type: type,
            title: type,
            host: userName(),
            status: goLive ? 'live' : 'scheduled',
            live: !!goLive,
            startsAt: startsAt,
            createdAt: Date.now(),
            placeId: place || (best && best.placeId) || null,
            jobId: best && best.jobId ? best.jobId : null,
            placeName: best && best.placeName ? best.placeName : null,
            attendees: []
          };
          list.unshift(sess);
          await pushSessions(id, list);

          if (overlay) {
            overlay.classList.remove('active');
            overlay.style.display = 'none';
          }
          renderLiveCards(list);
          if (typeof renderCal === 'function') renderCal();

          if (typeof guildoraAlert === 'function') {
            guildoraAlert(goLive ? (type + ' is live.') : (type + ' scheduled.'), 'Session');
          }
          if (goLive && typeof openSession === 'function') openSession(sess.id);
        } catch (err) {
          if (typeof guildoraAlert === 'function') guildoraAlert(String(err.message || err), 'Sessions');
          else alert(String(err.message || err));
        }
      };
    }

    if (joinBtn) {
      joinBtn.onclick = async function () {
        try {
          var list = readLocal(id);
          var s = list.find(function (x) { return String(x.id) === String(window.activeSessionId || ''); }) || list.find(isLive);
          var servers = await fetchLiveServers(id);
          var jobId = (s && s.jobId) || (servers[0] && servers[0].jobId) || null;
          var placeId = (s && s.placeId) || (servers[0] && servers[0].placeId) || null;

          var userId = null;
          try {
            var u = JSON.parse(localStorage.getItem('guildora_user_profile') || '{}');
            userId = u.userId || u.id || null;
          } catch (e) {}

          await queueJoin(id, {
            username: userName(),
            userId: userId,
            jobId: jobId,
            anyServer: !jobId,
            reason: 'session join',
            placeId: placeId
          });

          if (typeof guildoraAlert === 'function') {
            guildoraAlert(
              jobId
                ? 'Join queued. Stay in a Guildora-connected server (or wait for teleport).'
                : 'Join queued for any live connector server. Make sure the game script is running.',
              'Join Session'
            );
          }
        } catch (err) {
          if (typeof guildoraAlert === 'function') guildoraAlert(String(err.message || err), 'Join Session');
          else alert(String(err.message || err));
        }
      };
    }

    if (endBtn) {
      endBtn.addEventListener('click', async function () {
        var sid = window.activeSessionId;
        if (!sid) return;
        var list = readLocal(id);
        var i = list.findIndex(function (x) { return String(x.id) === String(sid); });
        if (i >= 0) {
          list[i].status = 'ended';
          list[i].live = false;
          list[i].endedAt = Date.now();
          await pushSessions(id, list);
        }
        window.activeSessionId = null;
        if (typeof showCal === 'function') showCal();
        renderLiveCards(list);
      }, true);
    }

    (async function boot() {
      var list = await pullSessions(id);
      renderLiveCards(list);
      if (typeof renderCal === 'function') renderCal();
    })();

    setInterval(async function () {
      try {
        var list = await pullSessions(id);
        renderLiveCards(list);

        var sid = window.activeSessionId;
        if (!sid) return;
        var s = list.find(function (x) { return String(x.id) === String(sid); });
        if (!s || !isLive(s)) return;
        var servers = await fetchLiveServers(id);
        if (!servers.length) return;
        var pool = [];
        servers.forEach(function (srv) {
          (srv.playerList || []).forEach(function (p) {
            var name = p.username || p.name || p.Name;
            if (!name) return;
            if (!pool.some(function (x) { return String(x.username).toLowerCase() === String(name).toLowerCase(); })) {
              pool.push({ username: name, userId: p.userId || p.id || null });
            }
          });
          if (!s.jobId && srv.jobId) s.jobId = srv.jobId;
          if (!s.placeId && srv.placeId) s.placeId = srv.placeId;
          if (!s.placeName && srv.placeName) s.placeName = srv.placeName;
        });
        if (pool.length) {
          s.attendees = pool;
          var idx = list.findIndex(function (x) { return String(x.id) === String(sid); });
          if (idx >= 0) {
            list[idx] = s;
            writeLocal(id, list);
            var box = document.getElementById('attendee-list');
            if (box) {
              box.innerHTML = pool.map(function (p) {
                return '<div style="padding:0.35rem 0">@' + p.username + '</div>';
              }).join('');
            }
            var meta = document.getElementById('live-meta');
            if (meta) {
              meta.textContent = 'Live · @' + (s.host || '') + (s.placeName ? ' · ' + s.placeName : '') + (s.jobId ? ' · ' + String(s.jobId).slice(0, 10) + '…' : '');
            }
          }
        }
      } catch (e) {}
    }, 6000);
  });
})();
