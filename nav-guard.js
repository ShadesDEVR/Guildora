/* Guildora: Orbit theme + full Orbit UI on every org page */
(function () {
  function inject(href, id) {
    if (id && document.getElementById(id)) return;
    if (!id && document.querySelector('link[href="' + href + '"]')) return;
    var l = document.createElement('link');
    if (id) l.id = id;
    l.rel = 'stylesheet';
    l.href = href;
    document.head.appendChild(l);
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
      var d = document.querySelector('.dashboard');
      if (d) d.classList.add('org-workspace');
      return;
    }
    document.querySelectorAll('.side-nav a[href="org-ranks.html"], .side-nav a[href="org-appeals.html"]').forEach(function (a) {
      if (a.id === 'nav-org-appeals') return;
      a.remove();
    });
  }
  function loadOrbitUI() {
    if (!isOrgPage()) return;
    if (document.getElementById('orbit-ui-js')) return;
    var s = document.createElement('script');
    s.id = 'orbit-ui-js';
    s.src = 'orbit-ui.js?v=3';
    document.body.appendChild(s);
  }
  inject('orbit-theme.css');
  inject('orbit-org.css?v=3', 'orbit-org-css');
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
