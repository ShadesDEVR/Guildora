/* Force Orbit look on every Guildora org page */
(function () {
  function css() {
    if (document.getElementById('orbit-org-css')) return;
    var l = document.createElement('link');
    l.id = 'orbit-org-css';
    l.rel = 'stylesheet';
    l.href = 'orbit-org.css?v=5';
    document.head.appendChild(l);
  }
  function page() {
    return ((location.pathname || '').split('/').pop() || '').split('?')[0].toLowerCase();
  }
  function ensureWorkspace() {
    var dash = document.querySelector('.dashboard');
    if (dash) dash.classList.add('org-workspace');
    document.body.classList.add('org-workspace');
  }
  function titleBlock(mainTitle, sub) {
    var main = document.querySelector('main.main');
    if (!main) return null;
    if (main.querySelector('.org-page-head[data-orbit]')) return main.querySelector('.org-page-head');
    var head = document.createElement('div');
    head.className = 'org-page-head';
    head.setAttribute('data-orbit', '1');
    var left = document.createElement('div');
    left.innerHTML =
      '<p class="org-date-line">' +
      new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) +
      '</p><h1 class="org-page-title">' +
      mainTitle +
      '</h1><p class="org-page-sub">' +
      (sub || '') +
      '</p>';
    head.appendChild(left);
    var first = main.firstElementChild;
    if (first && first.classList && first.classList.contains('comm-header')) {
      main.insertBefore(head, first.nextSibling);
    } else {
      main.insertBefore(head, main.firstChild);
    }
    return head;
  }
  var CAL_SVG = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>';
  function enhanceSettings() {
    if (page() !== 'org-settings.html') return;
    if (document.getElementById('api-optional-banner')) return;
    var panel = document.getElementById('panel-roblox') || document.querySelector('#rb-apikey');
    var host = panel && panel.closest ? panel.closest('.set-panel') || panel.parentElement : null;
    if (!host) {
      var main = document.querySelector('main.main');
      if (!main) return;
      host = main;
    }
    var ban = document.createElement('div');
    ban.id = 'api-optional-banner';
    ban.className = 'panel-card';
    ban.style.marginBottom = '1rem';
    ban.style.borderColor = 'rgba(56,189,248,0.25)';
    ban.innerHTML =
      '<h3 style="margin:0 0 0.35rem;font-size:1rem;color:#7dd3fc">Open Cloud API key is optional</h3>' +
      '<p class="text-muted" style="margin:0;font-size:0.88rem;line-height:1.5">You can use Guildora without a key. Ranking still works as a log / manual promote. Paste a <strong style="color:#e4e4e7">User</strong> Open Cloud key below anytime to enable auto-rank (Pro / Guild+).</p>';
    if (host.firstChild) host.insertBefore(ban, host.firstChild);
    else host.appendChild(ban);
    var lab = document.querySelector('label[for="rb-apikey"], label');
    var keyInput = document.getElementById('rb-apikey');
    if (keyInput) {
      keyInput.placeholder = 'Optional — paste later to enable auto-rank';
      var prev = keyInput.previousElementSibling;
      if (prev && prev.tagName === 'LABEL' && prev.textContent.indexOf('optional') < 0) {
        prev.innerHTML = 'User Open Cloud API key <span style="color:#a1a1aa;font-weight:500">(optional)</span>';
      }
    }
  }
  function enhanceSessions() {
    if (page() !== 'org-sessions.html') return;
    var view = document.getElementById('view-cal');
    if (!view) return;
    var top = view.querySelector('.bc-top');
    if (top && !top.getAttribute('data-orbit')) {
      top.setAttribute('data-orbit', '1');
      top.style.display = 'flex';
      top.style.justifyContent = 'space-between';
      top.style.alignItems = 'flex-start';
      top.style.flexWrap = 'wrap';
      top.style.gap = '1rem';
      top.innerHTML =
        '<div><p class="org-date-line">' +
        new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) +
        '</p><h1 class="org-page-title">Sessions</h1>' +
        '<p class="org-page-sub">Plan, schedule, and manage sessions for your staff members</p></div>' +
        '<button type="button" class="btn btn-cyan" id="orbit-new-session">+ New session</button>';
      var ns = document.getElementById('orbit-new-session');
      if (ns) {
        ns.onclick = function () {
          var h = document.getElementById('btn-host');
          if (h) h.click();
          else {
            var ov = document.getElementById('host-overlay');
            if (ov) ov.classList.add('active');
          }
        };
      }
    }
    if (!document.getElementById('week-days')) {
      var board = view.querySelector('.board-nav');
      var strip = document.createElement('div');
      strip.className = 'week-strip';
      strip.innerHTML =
        '<div id="week-days" style="display:flex;gap:0.4rem;flex-wrap:wrap;justify-content:center"></div>';
      if (board) board.parentNode.insertBefore(strip, board);
      else view.insertBefore(strip, view.firstChild);
    }
    if (!document.getElementById('day-empty')) {
      var cal = document.getElementById('bc-cal');
      if (cal) {
        var empty = document.createElement('div');
        empty.id = 'day-empty';
        empty.className = 'org-empty';
        empty.style.display = 'none';
        empty.innerHTML =
          '<div class="empty-icon">' + CAL_SVG + '</div><h3>No sessions this day</h3>' +
          '<p>There are no sessions scheduled for this date.</p>' +
          '<button type="button" class="btn btn-cyan" id="btn-host-empty">+ New session</button>';
        cal.parentNode.insertBefore(empty, cal.nextSibling);
        var he = document.getElementById('btn-host-empty');
        if (he) {
          he.onclick = function () {
            var h = document.getElementById('btn-host') || document.getElementById('orbit-new-session');
            if (h) h.click();
          };
        }
      }
    }
    if (typeof window.renderCal === 'function' && !window.__orbitCal) {
      window.__orbitCal = true;
      var selectedDayKey = null;
      var orig = window.renderCal;
      window.renderCal = function () {
        try {
          if (typeof weekDays !== 'function' || typeof weekAnchor === 'undefined') return orig();
          var days = weekDays(weekAnchor);
          var names = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
          var todayK = dayKey(new Date());
          if (!selectedDayKey) selectedDayKey = todayK;
          var wl = document.getElementById('week-label');
          if (wl) {
            wl.textContent =
              days[0].toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) +
              ' \u2013 ' +
              days[6].toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
          }
          var stripEl = document.getElementById('week-days');
          if (stripEl) {
            stripEl.innerHTML = days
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
            stripEl.querySelectorAll('[data-k]').forEach(function (btn) {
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
              calEl.innerHTML = daySess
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
                    '<button type="button" class="sess-row" data-sid="' +
                    s.id +
                    '"><h3>' +
                    t +
                    ' \u00b7 ' +
                    typ +
                    '</h3><p>' +
                    st +
                    (s.host ? ' \u00b7 Host @' + s.host : '') +
                    '</p></button>'
                  );
                })
                .join('');
              calEl.querySelectorAll('[data-sid]').forEach(function (b) {
                b.onclick = function () {
                  openSession(b.getAttribute('data-sid'));
                };
              });
            }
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
  }
  function enhanceActivity() {
    if (page() !== 'org-activity.html') return;
    titleBlock('Activity Dashboard', 'Welcome back');
  }
  function enhanceEmptyPages() {
    var p = page();
    var map = {
      'org-home.html': ['Home', 'Your community dashboard'],
      'org-users.html': ['Staff', 'View and manage your staff members'],
      'org-leaderboard.html': ['Leaderboard', 'Top performers this period'],
      'org-appeals.html': ['Appeals', 'Review and respond to appeals'],
      'org-rules.html': ['Rules', 'Community rules and guidelines'],
      'org-history.html': ['History', 'Actions and account history'],
      'org-servers.html': ['Servers', 'Registered game servers'],
      'org-modcalls.html': ['Mod Calls', 'Incoming moderation calls'],
      'org-ranks.html': ['Ranking', 'Promote and manage ranks'],
      'org-admin.html': ['Ranks', 'Rank configuration'],
      'org-settings.html': ['Settings', 'Manage your workspace preferences']
    };
    if (!map[p]) return;
    titleBlock(map[p][0], map[p][1]);
  }
  function run() {
    css();
    ensureWorkspace();
    enhanceSessions();
    enhanceActivity();
    enhanceEmptyPages();
    enhanceSettings();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      run();
      setTimeout(run, 400);
      setTimeout(enhanceSessions, 900);
      setTimeout(enhanceSettings, 500);
    });
  } else {
    run();
    setTimeout(run, 400);
    setTimeout(enhanceSessions, 900);
    setTimeout(enhanceSettings, 500);
  }
})();
