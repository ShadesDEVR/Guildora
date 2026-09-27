/* Guildora: Orbit theme + boot on every org page */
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
  function clean() {
    if (isOrgPage()) {
      document.body.classList.add('org-workspace');
      var d = document.querySelector('.dashboard, .app-shell');
      if (d) {
        d.classList.add('dashboard');
        d.classList.add('org-workspace');
        d.classList.remove('app-shell');
      }
    }
  }
  function load() {
    if (!isOrgPage()) return;
    injectScript('orbit-ui.js?v=7', 'orbit-ui-js');
    injectScript('orbit-boot.js?v=7', 'orbit-boot-js');
    injectScript('progression.js', 'progression-js');
  }
  inject('orbit-theme.css?v=5');
  inject('orbit-org.css?v=7', 'orbit-org-css');
  clean();
  load();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { clean(); load(); });
  }
  setTimeout(clean, 50);
  setTimeout(load, 100);
  setTimeout(clean, 400);
  setTimeout(load, 500);
})();
