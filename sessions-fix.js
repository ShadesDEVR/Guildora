/* sessions-fix.js — ensure Host creates sessions + go live when near now */
(function () {
  if (((location.pathname || '') + location.href).indexOf('org-sessions') < 0) return;
  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }
  ready(function () {
    setTimeout(function () {
      var go = document.getElementById('h-go');
      var hostBtn = document.getElementById('btn-host');
      if (hostBtn) {
        hostBtn.style.display = '';
        hostBtn.disabled = false;
      }
      if (!go) return;
      go.onclick = function (e) {
        e.preventDefault();
        try {
          var user = typeof getUser === 'function' ? getUser() : 'user';
          var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
          if (!org) return;
          var type = (document.getElementById('h-type') || {}).value || 'Training';
          var when = (document.getElementById('h-when') || {}).value;
          var placeEl = document.getElementById('h-place');
          var place = placeEl ? placeEl.value.trim() : '';
          var startsAt = when ? new Date(when).getTime() : Date.now();
          if (!Number.isFinite(startsAt)) startsAt = Date.now();
          var goLive = !when || startsAt <= Date.now() + 60000;
          var list = [];
          try { list = JSON.parse(localStorage.getItem('guildora_sessions_' + org.id) || '[]'); } catch (err) {}
          if (!Array.isArray(list)) list = [];
          var sess = {
            id: String(Date.now()),
            type: type, title: type, host: user,
            status: goLive ? 'live' : 'scheduled',
            live: !!goLive,
            startsAt: startsAt, createdAt: Date.now(),
            placeId: place || null, attendees: []
          };
          list.unshift(sess);
          localStorage.setItem('guildora_sessions_' + org.id, JSON.stringify(list));
          try { if (typeof orgStorePut === 'function') orgStorePut(org.id, 'sessions', list); } catch (err) {}
          var ov = document.getElementById('host-overlay');
          if (ov) ov.classList.remove('active');
          if (typeof renderCal === 'function') renderCal();
          if (typeof renderLive === 'function') renderLive();
          if (typeof guildoraAlert === 'function') {
            guildoraAlert(goLive ? (type + ' is live now.') : (type + ' was scheduled.'), 'Session');
          } else alert('Session created');
          try { location.reload(); } catch (err) {}
        } catch (err) {
          alert('Could not create session: ' + (err.message || err));
        }
      };
    }, 400);
  });
})();
