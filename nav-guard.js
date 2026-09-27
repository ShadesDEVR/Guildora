/* Guildora: Orbit theme + hide org tabs on global pages */
(function () {
  function injectTheme() {
    if (document.querySelector('link[href="orbit-theme.css"]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'orbit-theme.css';
    document.head.appendChild(l);
  }
  function pageName() {
    return ((location.pathname || '').split('/').pop() || '').split('?')[0];
  }
  function isOrgPage() {
    return pageName().indexOf('org-') === 0;
  }
  function clean() {
    if (isOrgPage()) return;
    document.querySelectorAll('.side-nav a[href="org-ranks.html"], .side-nav a[href="org-appeals.html"]').forEach(function (a) {
      if (a.id === 'nav-org-appeals') return;
      a.remove();
    });
  }
  injectTheme();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { injectTheme(); clean(); });
  } else {
    clean();
  }
  setTimeout(clean, 50);
  setTimeout(clean, 300);
  setTimeout(clean, 1000);
})();
