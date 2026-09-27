/* Orbit-style sessions calendar */
(function () {
  function injectCss() {
    if (document.getElementById('orbit-org-link')) return;
    var l = document.createElement('link');
    l.id = 'orbit-org-link';
    l.rel = 'stylesheet';
    l.href = 'orbit-org.css';
    document.head.appendChild(l);
    document.body.classList.add('org-workspace');
  }

  function injectLayout() {
    var view = document.getElementById('view-cal');
    if (!view || document.getElementById('week-days')) return;

    // Restyle header
    var top = view.querySelector('.bc-top');
    if (top) {
      top.innerHTML =
        '<div><p class="text-muted" id="sessions-date-line" style="font-size:0.82rem;margin:0 0 0.2rem"></p>' +
        '<h1 class="org-page-title">Sessions</h1>' +
        '<p class="org-page-sub" style="margin-bottom:0">Plan, schedule, and manage sessions for your staff</p></div>' +
        '<button class="btn btn-cyan" type="button" id="btn-host-orbit">+ New session</button>';
      var host = document.getElementById('btn-host');
      var hostOrbit = document.getElementById('btn-host-orbit');
      if (hostOrbit) {
        hostOrbit.onclick = function () {
          if (host) host.click();
          else {
            var ov = document.getElementById('host-overlay');
            if (ov) ov.classList.add('active');
          }
        };
      }
    }

    // Week strip before calendar
    var board = view.querySelector('.board-nav');
    var strip = document.createElement('div');
    strip.className = 'week-strip';
    strip.innerHTML =
      '<div id="week-days" style="display:flex;gap:0.4rem;flex-wrap:wrap;justify-content:center"></div>';
    if (board && board.parentNode) board.parentNode.insertBefore(strip, board);

    // Empty state after bc-cal
    var cal = document.getElementById('bc-cal');
    if (cal && !document.getElementById('day-empty')) {
      var empty = document.createElement('div');
      empty.id = 'day-empty';
      empty.className = 'org-empty';
      empty.style.display = 'none';
      empty.innerHTML =
        '<div class="empty-icon">\uD83D\uDCC5</div>' +
        '<h3>No sessions this day</h3>' +
        '<p>There are no sessions scheduled for this date.</p>' +
        '<button class="btn btn-cyan" type="button" id="btn-host-empty">+ New session</button>';
      cal.parentNode.insertBefore(empty, cal.nextSibling);
    }
  }

  function boot() {
    injectCss();
    injectLayout();
    if (typeof renderCal !== 'function' || typeof weekDays !== 'function') {
      setTimeout(boot, 250);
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
        var dl = document.getElementById('sessions-date-line');
        if (dl) {
          dl.textContent = new Date().toLocaleDateString(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric'
          });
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
            var b = document.getElementById('btn-host') || document.getElementById('btn-host-orbit');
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

  function start() {
    injectCss();
    injectLayout();
    setTimeout(boot, 200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
