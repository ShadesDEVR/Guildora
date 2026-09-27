/* Guildora: Orbit theme + org polish + hide org tabs on global pages */
(function () {
  function injectTheme() {
    if (!document.querySelector('link[href="orbit-theme.css"]')) {
      var l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = 'orbit-theme.css';
      document.head.appendChild(l);
    }
    if (!document.getElementById('orbit-org-css')) {
      var o = document.createElement('link');
      o.id = 'orbit-org-css';
      o.rel = 'stylesheet';
      o.href = 'orbit-org.css';
      document.head.appendChild(o);
    }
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
      return;
    }
    document.querySelectorAll('.side-nav a[href="org-ranks.html"], .side-nav a[href="org-appeals.html"]').forEach(function (a) {
      if (a.id === 'nav-org-appeals') return;
      a.remove();
    });
  }
  function loadSessionsOrbit() {
    if (pageName() !== 'org-sessions.html') return;
    if (document.getElementById('sessions-orbit-js')) return;
    var s = document.createElement('script');
    s.id = 'sessions-orbit-js';
    s.src = 'sessions-orbit.js';
    document.body.appendChild(s);
  }
  injectTheme();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      injectTheme();
      clean();
      loadSessionsOrbit();
    });
  } else {
    clean();
    loadSessionsOrbit();
  }
  setTimeout(clean, 50);
  setTimeout(clean, 300);
  setTimeout(loadSessionsOrbit, 400);
  setTimeout(clean, 1000);
})();
