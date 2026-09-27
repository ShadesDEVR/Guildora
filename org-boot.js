/* Loads Orbit org polish on any org page */
(function () {
  try {
    if (!document.getElementById('orbit-org-css')) {
      var l = document.createElement('link');
      l.id = 'orbit-org-css';
      l.rel = 'stylesheet';
      l.href = 'orbit-org.css';
      document.head.appendChild(l);
    }
    document.body.classList.add('org-workspace');
    var path = (location.pathname || '').toLowerCase();
    if (path.indexOf('org-sessions') >= 0) {
      var s = document.createElement('script');
      s.src = 'sessions-orbit.js';
      document.body.appendChild(s);
    }
  } catch (e) {}
})();
