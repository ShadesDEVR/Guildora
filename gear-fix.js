/* gear-fix.js  -  never show a giant settings gear */
(function () {
  function fix() {
    var path = ((location.pathname || '') + (location.href || '')).toLowerCase();
    var isHub = path.indexOf('staff-hub') >= 0;
    document.querySelectorAll('#fixed-settings-btn, .fixed-settings-btn').forEach(function (el) {
      if (isHub) {
        el.remove();
        return;
      }
      el.style.width = '38px';
      el.style.height = '38px';
      el.style.maxWidth = '38px';
      el.style.maxHeight = '38px';
      el.style.display = 'inline-flex';
      el.style.alignItems = 'center';
      el.style.justifyContent = 'center';
      el.style.boxSizing = 'border-box';
      el.querySelectorAll('svg').forEach(function (s) {
        s.setAttribute('width', '18');
        s.setAttribute('height', '18');
        s.style.width = '18px';
        s.style.height = '18px';
        s.style.display = 'block';
      });
    });
  }
  fix();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fix);
  setTimeout(fix, 100);
  setTimeout(fix, 500);
  setTimeout(fix, 1500);
})();
