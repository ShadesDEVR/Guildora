/* Never show Ranking/Appeals on dashboard */
(function () {
  function page() {
    return ((location.pathname || '').split('/').pop() || '').split('?')[0];
  }
  function isOrg() {
    if (typeof guildoraIsOrgPage === 'function' && guildoraIsOrgPage()) return true;
    var p = page();
    return p.indexOf('org-') === 0 || p === 'staff-hub.html';
  }
  function strip() {
    if (isOrg()) return;
    var nav = document.getElementById('dash-side-nav') || document.querySelector('.side-nav');
    if (!nav) return;
    nav.querySelectorAll('a, .side-item').forEach(function (el) {
      if (el.id === 'nav-platform-admin') return;
      var cls = el.className || '';
      if (typeof cls === 'string' && cls.indexOf('active') >= 0 && (el.textContent || '').toLowerCase().indexOf('organization') >= 0) return;
      var t = (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      var href = (el.getAttribute && el.getAttribute('href')) || '';
      if (t === 'ranking' || t === 'appeals' || href.indexOf('org-') === 0 || href === 'staff-hub.html') {
        el.remove();
      }
    });
  }
  strip();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', strip);
})();
