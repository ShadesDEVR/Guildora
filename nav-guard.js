/* Guildora: force ONE sidebar order + icons on every org page */
(function () {
  var ICONS = {
    'org-home.html': '<svg viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/></svg>',
    'org-wall.html': '<svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    'org-activity.html': '<svg viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 12h4M14 10v4M18 10v4"/></svg>',
    'org-quotas.html': '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>',
    'org-leaderboard.html': '<svg viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4z"/></svg>',
    'org-servers.html': '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="6" rx="1"/><rect x="2" y="15" width="20" height="6" rx="1"/></svg>',
    'org-sessions.html': '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    'org-modcalls.html': '<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    'org-notices.html': '<svg viewBox="0 0 24 24"><path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/></svg>',
    'org-lookup.html': '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>',
    'org-users.html': '<svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>',
    'org-profile.html': '<svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    'org-alliances.html': '<svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    'org-appeals.html': '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 15l2 2 4-4"/></svg>',
    'org-history.html': '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>',
    'org-logbook.html': '<svg viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    'org-rules.html': '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
    'org-ranks.html': '<svg viewBox="0 0 24 24"><path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4a3 3 0 0 0 3 4"/><path d="M17 6h3a3 3 0 0 1-3 4"/></svg>',
    'org-sports.html': '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 3c2 2.5 2 15.5 0 18M3 12h18"/></svg>',
    'org-badges.html': '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="5"/><path d="M3 21v-2a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v2"/></svg>',
    'org-plans.html': '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>',
    'org-easyhook.html': '<svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    'org-youtube.html': '<svg viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    'org-settings.html': '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2"/></svg>',
    'org-more.html': '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>'
  };
  var GROUPS = [
    ['Home', [
      ['org-home.html', 'Home'],
      ['org-wall.html', 'Wall']
    ]],
    ['Work', [
      ['org-sessions.html', 'Sessions'],
      ['org-servers.html', 'Servers'],
      ['org-modcalls.html', 'Mod Calls']
    ]],
    ['People', [
      ['org-users.html', 'Staff'],
      ['org-lookup.html', 'Lookup'],
      ['org-ranks.html', 'Ranking']
    ]],
    ['Group', [
      ['org-notices.html', 'Notices'],
      ['org-rules.html', 'Rules'],
      ['org-activity.html', 'Activity'],
      ['org-appeals.html', 'Appeals']
    ]],
    ['Account', [
      ['org-more.html', 'More'],
      ['org-settings.html', 'Settings']
    ]]
  ];
  function inject(href, id) {
    if (id && document.getElementById(id)) return;
    var l = document.createElement('link');
    if (id) l.id = id;
    l.rel = 'stylesheet'; l.href = href;
    document.head.appendChild(l);
  }
  function injectScript(src, id) {
    if (id && document.getElementById(id)) return;
    var s = document.createElement('script');
    if (id) s.id = id;
    s.src = src;
    (document.body || document.documentElement).appendChild(s);
  }
  function pageName() {
    if (typeof guildoraCurrentFile === 'function') return guildoraCurrentFile();
    var parts = (location.pathname || '').split('/').filter(Boolean);
    var last = ((parts[parts.length - 1] || '').split('?')[0]);
    var map = {
      home: 'org-home.html', wall: 'org-wall.html', activity: 'org-activity.html', quotas: 'org-quotas.html',
      leaderboard: 'org-leaderboard.html', servers: 'org-servers.html', sessions: 'org-sessions.html',
      modcalls: 'org-modcalls.html', notices: 'org-notices.html', staff: 'org-users.html', lookup: 'org-lookup.html',
      profile: 'org-profile.html', alliances: 'org-alliances.html', appeals: 'org-appeals.html', history: 'org-history.html',
      rules: 'org-rules.html', ranks: 'org-ranks.html', badges: 'org-badges.html', plans: 'org-plans.html',
      settings: 'org-settings.html', manage: 'org-admin.html', sports: 'org-sports.html',
      logbook: 'org-logbook.html', easyhook: 'org-easyhook.html', youtube: 'org-easyhook.html', social: 'org-youtube.html',
      more: 'org-more.html'
    };
    if (map[last]) return map[last];
    if (last.indexOf('org-') === 0) return last.indexOf('.html') > 0 ? last : last + '.html';
    return last;
  }
  function isOrgPage() {
    if (typeof guildoraIsOrgPage === 'function' && guildoraIsOrgPage()) return true;
    var p = pageName();
    return p.indexOf('org-') === 0 || p === 'staff-hub.html';
  }
  function stripOrgLinksFromGlobal() {
    if (isOrgPage()) return;
    var nav = document.querySelector('.side-nav');
    if (!nav) return;
    nav.querySelectorAll('a[href]').forEach(function (a) {
      var href = (a.getAttribute('href') || '').split('?')[0];
      if (href.indexOf('org-') === 0 || href === 'staff-hub.html') a.remove();
    });
    nav.querySelectorAll('a.side-item, .side-item').forEach(function (a) {
      var label = (a.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (label === 'ranking') a.remove();
      if (label === 'appeals' && a.id !== 'nav-org-appeals') a.remove();
    });
  }
  function rebuildSidebar() {
    var nav = document.querySelector('.side-nav');
    if (!nav) return;
    var page = pageName(), html = '';
    GROUPS.forEach(function (group) {
      var bits = '';
      group[1].forEach(function (row) {
        var href = row[0], label = row[1];
        if (typeof canViewOrgTab === 'function' && typeof getCurrentOrg === 'function' && typeof getUser === 'function') {
          var orgNow2 = getCurrentOrg();
          var tabName = {
            'org-home.html': 'home', 'org-wall.html': 'wall', 'org-activity.html': 'activity', 'org-quotas.html': 'quotas',
            'org-leaderboard.html': 'leaderboard', 'org-servers.html': 'servers', 'org-sessions.html': 'sessions',
            'org-modcalls.html': 'modcalls', 'org-notices.html': 'notices', 'org-users.html': 'users', 'org-lookup.html': 'lookup',
            'org-profile.html': 'profile', 'org-alliances.html': 'alliances', 'org-appeals.html': 'appeals', 'org-history.html': 'history',
            'org-logbook.html': 'logbook', 'org-rules.html': 'rules', 'org-ranks.html': 'ranks', 'org-badges.html': 'badges',
            'org-plans.html': 'plans', 'org-easyhook.html': 'easyhook', 'org-youtube.html': 'youtube', 'org-settings.html': 'settings',
            'org-sports.html': 'sports', 'org-more.html': 'more'
          }[href];
          if (orgNow2 && tabName && !canViewOrgTab(orgNow2, getUser(), tabName)) return;
        }
        var shown = (typeof guildoraPretty === 'function' && guildoraPretty(href)) || href;
        var active = page === href ? ' active' : '';
        bits += '<a class="side-item' + active + '" data-page="' + href + '" href="' + shown + '"><span class="nav-icon">' + (ICONS[href] || '') + '</span><span>' + label + '</span></a>';
      });
      if (bits) html += '<div class="nav-cat">' + group[0] + '</div>' + bits;
    });
    nav.innerHTML = html;
    nav.setAttribute('data-guildora-nav', 'stable-' + page);
  }
  function clean() {
    stripOrgLinksFromGlobal();
    if (!isOrgPage()) return;
    document.body.classList.add('org-workspace');
    var d = document.querySelector('.dashboard, .app-shell');
    if (d) { d.classList.add('dashboard', 'org-workspace'); d.classList.remove('app-shell'); }
    rebuildSidebar();
    paintProfileLink();
    paintRole();
    paintOrgMark();
    try {
      if (typeof getCurrentOrg === 'function' && typeof applySideNavPermissions === 'function') {
        var org = getCurrentOrg();
        if (org) applySideNavPermissions(org);
      }
    } catch (e) {}
    paintHubBar();
    paintRunStatus();
  }
  function paintOrgMark() {
    var title = document.querySelector('.org-page-title');
    if (!title || document.getElementById('org-mark') || !isOrgPage()) return;
    var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
    var img = document.createElement('img');
    img.id = 'org-mark';
    img.alt = '';
    img.src = (org && org.iconUrl) || 'logo.png';
    if (title.parentNode) title.parentNode.insertBefore(img, title);
  }
  function paintRole() {
    var name = document.getElementById('user-name');
    if (!name || !isOrgPage()) return;
    var sub = name.nextElementSibling;
    if (!sub) return;
    var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
    var user = typeof getUser === 'function' ? getUser() : '';
    var role = 'Member';
    if (org && user && String(org.ownerUsername || '').toLowerCase() === String(user).toLowerCase()) role = 'Owner';
    else if (org && typeof getOrgMemberRole === 'function') {
      var id = String(getOrgMemberRole(org, user) || 'member');
      role = id.charAt(0).toUpperCase() + id.slice(1);
    }
    sub.textContent = role;
  }
  function paintProfileLink() {
    var area = document.querySelector('.user-actions');
    if (!area || document.getElementById('nav-my-profile') || !isOrgPage()) return;
    var a = document.createElement('a');
    a.id = 'nav-my-profile';
    a.className = 'btn btn-ghost';
    a.style.cssText = 'text-decoration:none;text-align:center';
    a.href = (typeof guildoraPretty === 'function' && guildoraPretty('org-profile.html')) || 'org-profile.html';
    a.textContent = 'My profile';
    area.insertBefore(a, area.firstChild);
  }
  function paintHubBar() {
    if (!isOrgPage() || document.getElementById('hub-links')) return;
    var header = document.querySelector('.comm-header, .page-header');
    if (!header) return;
    var bar = document.createElement('div');
    bar.id = 'hub-links';
    bar.style.cssText = 'margin-left:auto;display:flex;gap:0.4rem;flex-wrap:wrap;align-items:center';
    bar.innerHTML = '<a class="btn btn-ghost" href="/pricing" style="text-decoration:none">Pricing</a><a class="btn btn-primary" href="/orgs" style="text-decoration:none">Dashboard</a>';
    header.appendChild(bar);
    header.style.display = 'flex';
    header.style.alignItems = 'center';
    header.style.gap = '0.65rem';
    header.style.flexWrap = 'wrap';
  }
  function paintRunStatus() {
    if (!isOrgPage() || typeof getCurrentOrg !== 'function') return;
    var org = getCurrentOrg();
    var name = document.getElementById('comm-name');
    if (!org || !name) return;
    var old = name.querySelector('.run-pill');
    if (old) old.remove();
    if (typeof orgRunBadge === 'function') name.insertAdjacentHTML('beforeend', ' ' + orgRunBadge(org));
    if (typeof orgIsRestrictedFor === 'function' && orgIsRestrictedFor(org) && !document.getElementById('run-lock')) {
      var main = document.querySelector('main');
      if (main) {
        var label = typeof orgRunLabel === 'function' ? orgRunLabel(org.runStatus) : 'Limited';
        main.innerHTML = '<div class="orbit-panel" id="run-lock" style="max-width:480px;margin:3rem auto;text-align:center;padding:2rem"><h2>Restricted</h2><p class="text-muted">The owner closed this organization. Status: ' + label + '.</p><a class="btn btn-primary" href="/orgs" style="text-decoration:none;display:inline-block;margin-top:0.8rem">Dashboard</a></div>';
      }
    }
  }
  function load() {
    injectScript('gear-fix.js?v=1', 'gear-fix-js');
    injectScript('role-owner-fix.js?v=6', 'role-owner-fix-js');
    injectScript('nav-icons-fix.js?v=2', 'nav-icons-fix-js');
    injectScript('dashboard-nav-fix.js?v=3', 'dashboard-nav-fix-js');
    injectScript('guildora-assistant.js?v=9', 'guildora-assistant-js');
    if (!isOrgPage()) return;
    injectScript('guildora-ui.js?v=2', 'guildora-ui-js');
    injectScript('mobile.js?v=1', 'guildora-mobile-js');
    injectScript('game-connector.js?v=4', 'game-connector-js');
    injectScript('ranks-sync.js?v=4', 'ranks-sync-js');
    injectScript('rankbot-fix.js?v=1', 'rankbot-fix-js');
    injectScript('settings-rankbot.js?v=1', 'settings-rankbot-js');
    injectScript('rank-execute-fix.js?v=1', 'rank-execute-fix-js');
    injectScript('rank-force-client.js?v=1', 'rank-force-client-js');
    injectScript('orbit-boot.js?v=12', 'orbit-boot-js');
    injectScript('progression.js', 'progression-js');
    injectScript('departments.js?v=2', 'departments-js');
    injectScript('settings-departments.js?v=1', 'settings-departments-js');
    injectScript('avatars.js?v=2', 'avatars-js');
    injectScript('sessions-fix.js?v=2', 'sessions-fix-js');
    injectScript('staff-hub-fix.js?v=1', 'staff-hub-fix-js');
  }
  inject('orbit-theme.css?v=5');
  inject('orbit-org.css?v=26', 'orbit-org-css');
  clean();
  load();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { clean(); });
  }
  setTimeout(function () { try { clean(); } catch (e) {} }, 400);
  setTimeout(function () { try { clean(); } catch (e) {} }, 1200);
  var allow = {};
  GROUPS.forEach(function (group) { group[1].forEach(function (row) { allow[row[0]] = 1; }); });
  var locking = false;
  function capNav() {
    if (locking || !isOrgPage()) return;
    var nav = document.querySelector('.side-nav');
    if (!nav) return;
    var links = nav.querySelectorAll('a.side-item');
    var bad = !links.length;
    for (var i = 0; i < links.length && !bad; i++) {
      var page = links[i].getAttribute('data-page') || '';
      if (page && !allow[page]) bad = true;
    }
    if (!bad && !nav.querySelector('.nav-cat')) bad = true;
    if (!bad) return;
    locking = true;
    try { rebuildSidebar(); } catch (e) {}
    locking = false;
  }
  if (window.MutationObserver && document.body) {
    new MutationObserver(function () { capNav(); }).observe(document.body, { childList: true, subtree: true });
  }
})();
