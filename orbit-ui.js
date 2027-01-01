/* Force Orbit look on every Guildora org page */
(function () {
  function css() {
    if (document.getElementById('orbit-org-css')) return;
    var l = document.createElement('link');
    l.id = 'orbit-org-css';
    l.rel = 'stylesheet';
    l.href = 'orbit-org.css?v=6';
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
  function layoutSessions() {
    if (page() !== 'org-sessions.html') return;
    if (document.getElementById('sessions-layout-root')) return;
    var view = document.getElementById('view-cal');
    var live = document.getElementById('live-sessions-panel');
    if (!view || !live) return;
    var layout = document.createElement('div');
    layout.id = 'sessions-layout-root';
    layout.className = 'sessions-layout';
    var left = document.createElement('div');
    left.className = 'sessions-main-col';
    var right = document.createElement('aside');
    right.className = 'sessions-side';
    // Move all view-cal children except live panel into left
    var kids = Array.prototype.slice.call(view.children);
    kids.forEach(function (ch) {
      if (ch === live || ch.id === 'live-sessions-panel') return;
      left.appendChild(ch);
    });
    right.appendChild(live);
    live.style.marginTop = '0';
    layout.appendChild(left);
    layout.appendChild(right);
    view.appendChild(layout);
  }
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
      '<p class="text-muted" style="margin:0;font-size:0.88rem;line-height:1.5">You can use Guildora without a key. Ranking still works as a log / manual promote. Paste a <strong style="color:#e4e4e7">User</strong> Open Cloud key below anytime to enable auto-rank (Pro / Guild+). One account key can cover all your groups.</p>';
    if (host.firstChild) host.insertBefore(ban, host.firstChild);
    else host.appendChild(ban);
    var keyInput = document.getElementById('rb-apikey');
    if (keyInput) {
      keyInput.placeholder = 'Optional  -  paste later to enable auto-rank';
      var prev = keyInput.previousElementSibling;
      if (prev && prev.tagName === 'LABEL' && prev.textContent.indexOf('optional') < 0) {
        prev.innerHTML = 'User Open Cloud API key <span style="color:#a1a1aa;font-weight:500">(optional)</span>';
      }
    }
  }
  function enhanceSessions() {
    if (page() !== 'org-sessions.html') return;
    layoutSessions();
    var view = document.getElementById('view-cal');
    if (!view) return;
    // Ensure cyan host button exists
    var hostBtn = document.getElementById('btn-host');
    if (hostBtn) {
      hostBtn.classList.add('btn-cyan');
    }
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
