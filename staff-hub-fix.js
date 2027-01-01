/* staff-hub-fix.js  -  fix broken arrow text + Roblox avatar on hub */
(function () {
  if (((location.pathname || '') + location.href).indexOf('staff-hub') < 0) return;
  function fix() {
    document.querySelectorAll('a,button,p,span,div').forEach(function (el) {
      if (!el.childElementCount && el.textContent && el.textContent.indexOf('\\u2192') >= 0) {
        el.textContent = el.textContent.replace(/\\u2192/g, '\u2192');
      }
      if (!el.childElementCount && el.textContent && el.textContent.indexOf('\\u2190') >= 0) {
        el.textContent = el.textContent.replace(/\\u2190/g, '\u2190');
      }
    });
    var user = typeof getUser === 'function' ? getUser() : null;
    var hav = document.getElementById('hub-av');
    if (hav && user && typeof applyRobloxAvatar === 'function') applyRobloxAvatar(hav, user, 36);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(fix, 300); });
  else setTimeout(fix, 300);
  setTimeout(fix, 1000);
})();
