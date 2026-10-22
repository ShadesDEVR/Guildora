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
      nav.querySelectorAll('a.side-item, .side-item').forEach(function (el) {
        var t = (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
        if (t === 'ranking' || (t === 'appeals' && el.id !== 'nav-org-appeals')) el.remove();
      });
      return;
    }
    var rank = nav.querySelector('a[data-page="org-ranks.html"], a[href="org-ranks.html"]');
    if (rank) rank.innerHTML = '<span class="nav-icon"><svg viewBox="0 0 24 24"><path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z"/></svg></span><span>Ranking</span>';
    var appeals = nav.querySelector('a[data-page="org-appeals.html"], a[href="org-appeals.html"]');
    if (appeals) appeals.innerHTML = '<span class="nav-icon"><svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 15l2 2 4-4"/></svg></span><span>Appeals</span>';
  }
  fix();
  setTimeout(fix, 100);
  setTimeout(fix, 500);
})();
