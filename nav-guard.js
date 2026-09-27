/* Guildora polish + ensure new org tabs exist in sidebar */
(function () {
  function inject(href, id) {
    if (id && document.getElementById(id)) return;
    var l = document.createElement('link');
    if (id) l.id = id;
    l.rel = 'stylesheet';
    l.href = href;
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
    return ((location.pathname || '').split('/').pop() || '').split('?')[0];
  }
  function isOrgPage() {
    return pageName().indexOf('org-') === 0;
  }
  function ensureTabs() {
    var nav = document.querySelector('.side-nav');
    if (!nav) return;
    var needed = [
      { href: 'org-wall.html', label: 'Wall', after: 'org-home.html' },
      { href: 'org-quotas.html', label: 'Quotas', after: 'org-activity.html' },
      { href: 'org-notices.html', label: 'Notices', after: 'org-modcalls.html' },
      { href: 'org-profile.html', label: 'My Profile', after: 'org-users.html' },
      { href: 'org-alliances.html', label: 'Alliances', after: 'org-profile.html' },
      { href: 'org-badges.html', label: 'Badges', after: 'org-ranks.html' }
    ];
    needed.forEach(function (item) {
      if (nav.querySelector('a[href="' + item.href + '"]')) return;
      var a = document.createElement('a');
      a.className = 'side-item';
      a.href = item.href;
      a.innerHTML = '<span>' + item.label + '</span>';
      if (pageName() === item.href) a.classList.add('active');
      var after = nav.querySelector('a[href="' + item.after + '"]');
      if (after && after.nextSibling) nav.insertBefore(a, after.nextSibling);
      else nav.appendChild(a);
    });
  }
  function clean() {
    if (isOrgPage()) {
      document.body.classList.add('org-workspace');
      var d = document.querySelector('.dashboard, .app-shell');
      if (d) {
        d.classList.add('dashboard');
        d.classList.add('org-workspace');
        d.classList.remove('app-shell');
      }
      ensureTabs();
    }
  }
  function load() {
    if (!isOrgPage()) return;
    injectScript('orbit-boot.js?v=10', 'orbit-boot-js');
    injectScript('progression.js', 'progression-js');
  }
  inject('orbit-theme.css?v=5');
  inject('orbit-org.css?v=10', 'orbit-org-css');
  clean();
  load();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { clean(); load(); });
  }
  setTimeout(clean, 50);
  setTimeout(load, 100);
  setTimeout(clean, 400);
})();
