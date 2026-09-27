/* Guildora: Orbit theme + full Orbit UI on every org page */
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
    document.body.appendChild(s);
  }
  function pageName() {
    return ((location.pathname || '').split('/').pop() || '').split('?')[0];
  }
  function isOrgPage() {
    return pageName().indexOf('org-') === 0;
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
      return;
    }
    document.querySelectorAll('.side-nav a[href="org-ranks.html"], .side-nav a[href="org-appeals.html"]').forEach(function (a) {
      if (a.id === 'nav-org-appeals') return;
      a.remove();
    });
  }
  function loadOrbitUI() {
    if (!isOrgPage()) return;
    injectScript('orbit-ui.js?v=6', 'orbit-ui-js');
    injectScript('progression.js', 'progression-js');
  }
  inject('orbit-theme.css?v=5');
  inject('orbit-org.css?v=6', 'orbit-org-css');
  clean();
  loadOrbitUI();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      clean();
      loadOrbitUI();
    });
  }
  setTimeout(clean, 50);
  setTimeout(loadOrbitUI, 100);
  setTimeout(clean, 400);
  setTimeout(loadOrbitUI, 500);
})();
