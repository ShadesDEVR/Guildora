/* Guildora: hide org-only nav links on global pages */
(function () {
  function pageName() {
    return ((location.pathname || '').split('/').pop() || '').split('?')[0];
  }
  function isOrgPage() {
    return pageName().indexOf('org-') === 0;
  }
  function clean() {
    if (isOrgPage()) return;
    document.querySelectorAll('.side-nav a[href="org-ranks.html"], .side-nav a[href="org-appeals.html"]').forEach(function (a) {
      a.remove();
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', clean);
  } else {
    clean();
  }
  setTimeout(clean, 50);
  setTimeout(clean, 300);
  setTimeout(clean, 1000);
})();
