/* Orbit-style sessions calendar overlay */
(function () {
  function boot() {
    if (typeof renderCal !== 'function' || typeof weekDays !== 'function') {
      setTimeout(boot, 200);
      return;
    }
    var selectedDayKey = null;
    var orig = renderCal;
    window.renderCal = function () {
      try {
        var days = weekDays(weekAnchor);
        var wl = document.getElementById('week-label');
        if (wl) {
          wl.textContent =
            days[0].toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) +
            ' \u2013 ' +
            days[6].toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
        }
        var todayK = dayKey(new Date());
        if (!selectedDayKey) selectedDayKey = todayK;
        var names = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
        var strip = document.getElementById('week-days');
        if (strip) {
          strip.innerHTML = days
            .map(function (d, i) {
              var k = dayKey(d);
              return (
                '<button type="button" class="week-day' +
                (k === selectedDayKey ? ' active' : '') +
                '" data-k="' +
                k +
                '"><span class="wd">' +
                names[i] +
                '</span><span class="dn">' +
                d.getDate() +
                '</span></button>'
              );
            })
            .join('');
          strip.querySelectorAll('[data-k]').forEach(function (btn) {
            btn.onclick = function () {
              selectedDayKey = btn.getAttribute('data-k');
              renderCal();
            };
          });
        }
        var sessions = loadOrgSessions(org.id);
        var daySess = sessions.filter(function (s) {
          return dayKey(new Date(s.startsAt || s.createdAt)) === selectedDayKey;
        });
        var emptyEl = document.getElementById('day-empty');
        var calEl = document.getElementById('bc-cal');
        if (!daySess.length) {
          if (emptyEl) emptyEl.style.display = 'block';
          if (calEl) calEl.innerHTML = '';
        } else {
          if (emptyEl) emptyEl.style.display = 'none';
          if (calEl) {
            calEl.innerHTML =
              '<div class="panel-card">' +
              daySess
                .map(function (s) {
                  var t = new Date(s.startsAt || s.createdAt).toLocaleTimeString([], {
                    hour: 'numeric',
                    minute: '2-digit'
                  });
                  var typ = s.type || s.title || 'Session';
                  var st =
                    s.status === 'ended'
                      ? 'Ended'
                      : s.status === 'active' || s.live
                      ? 'Live'
                      : 'Scheduled';
                  return (
                    '<button type="button" class="group-option" data-sid="' +
                    s.id +
                    '" style="margin-bottom:0.45rem;width:100%"><h3>' +
                    t +
                    ' \u00b7 ' +
                    typ +
                    '</h3><p>' +
                    st +
                    (s.host ? ' \u00b7 Host @' + s.host : '') +
                    '</p></button>'
                  );
                })
                .join('') +
              '</div>';
            calEl.querySelectorAll('[data-sid]').forEach(function (b) {
              b.onclick = function () {
                openSession(b.getAttribute('data-sid'));
              };
            });
          }
        }
        var he = document.getElementById('btn-host-empty');
        if (he && !he._bound) {
          he._bound = true;
          he.onclick = function () {
            var b = document.getElementById('btn-host');
            if (b) b.click();
          };
        }
        try {
          renderLiveSessionsList();
        } catch (e) {}
      } catch (e) {
        try {
          orig();
        } catch (e2) {}
      }
    };
    try {
      renderCal();
    } catch (e) {}
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', function () {
      setTimeout(boot, 300);
    });
  else setTimeout(boot, 300);
})();
