(function () {
  function page() {
    return ((location.pathname || '').split('/').pop() || '').split('?')[0];
  }
  function isOrg() {
    if (typeof guildoraIsOrgPage === 'function' && guildoraIsOrgPage()) return true;
    var p = page();
    if (p.indexOf('org-') === 0 || p === 'staff-hub.html') return true;
    return !!(document.querySelector && document.querySelector('.org-workspace'));
  }
  function fix() {
    var nav = document.querySelector('.side-nav');
    if (!nav) return;
    if (!isOrg()) {
      nav.querySelectorAll('a[href^="org-"], a[href="staff-hub.html"]').forEach(function (a) { a.remove(); });
      return;
    }
  }
  fix();
  setTimeout(fix, 100);
  setTimeout(fix, 500);
})();
