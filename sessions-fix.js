/* sessions-fix.js — reliable host + live sessions */
(function () {
  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }
  ready(function () {
    if (!/org-sessions\.html/i.test(location.pathname + location.href)) return;
    var hostBtn = document.getElementById('btn-host');
    var overlay = document.getElementById('host-overlay');
    var goBtn = document.getElementById('h-go');
    var cancelBtn = document.getElementById('h-cancel');
    if (hostBtn) {
      hostBtn.style.display = '';
      hostBtn.style.visibility = 'visible';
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
    if (cancelBtn && overlay) {
      cancelBtn.onclick = function () {
        overlay.classList.remove('active');
        overlay.style.display = 'none';
      };
    }
    if (goBtn) {
      var prev = goBtn.onclick;
      goBtn.onclick = function (e) {
        try {
          var typeEl = document.getElementById('h-type');
          var whenEl = document.getElementById('h-when');
          var type = (typeEl && typeEl.value) || 'Training';
          var when = whenEl && whenEl.value;
          var startsAt = when ? new Date(when).getTime() : Date.now();
          if (isNaN(startsAt)) startsAt = Date.now();
          var goLive = !when || startsAt <= Date.now() + 60000;
          var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
          var user = typeof getUser === 'function' ? getUser() : 'Host';
          if (!org) {
            if (typeof guildoraAlert === 'function') guildoraAlert('Open an organization first.', 'Sessions');
            return;
          }
          var key = 'guildora_sessions_' + org.id;
          var list = [];
          try { list = JSON.parse(localStorage.getItem(key) || '[]'); } catch (err) {}
          var sess = {
            id: String(Date.now()),
            type: type,
            title: type,
            host: user,
            status: goLive ? 'live' : 'scheduled',
            live: !!goLive,
            startsAt: startsAt,
            createdAt: Date.now(),
            placeId: null,
            jobId: null,
            attendees: []
          };
          list.unshift(sess);
          localStorage.setItem(key, JSON.stringify(list));
          try {
            if (typeof orgStorePut === 'function') orgStorePut(org.id, 'sessions', list);
          } catch (err2) {}
          if (overlay) {
            overlay.classList.remove('active');
            overlay.style.display = 'none';
          }
          if (typeof renderLive === 'function') renderLive();
          if (typeof renderCal === 'function') renderCal();
          if (typeof guildoraAlert === 'function') {
            guildoraAlert(goLive ? (type + ' is live.') : (type + ' scheduled.'), 'Session');
          }
          // open live panel if present
          if (goLive && sess.id) {
            try {
              if (typeof openSession === 'function') openSession(sess.id);
              else if (typeof openLive === 'function') openLive(sess.id);
            } catch (err3) {}
          }
        } catch (err) {
          console.error(err);
          if (typeof guildoraAlert === 'function') guildoraAlert(String(err.message || err), 'Sessions');
        }
      };
    }
    // ensure overlay CSS visible
    if (overlay) {
      var st = document.createElement('style');
      st.textContent = '#host-overlay.active,#host-overlay[style*="flex"]{display:flex!important;align-items:center;justify-content:center;position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:80}';
      document.head.appendChild(st);
    }
  });
})();
