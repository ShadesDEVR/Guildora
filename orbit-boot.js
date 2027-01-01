/* Light Guildora polish  -  inspired by modern UIs, keep each page unique */
(function () {
  function page() {
    return ((location.pathname || '').split('/').pop() || '').split('?')[0].toLowerCase();
  }
  function css() {
    if (document.getElementById('orbit-org-css')) return;
    var l = document.createElement('link');
    l.id = 'orbit-org-css';
    l.rel = 'stylesheet';
    l.href = 'orbit-org.css?v=8';
    document.head.appendChild(l);
  }
  function ensureShell() {
    document.body.classList.add('org-workspace');
    var d = document.querySelector('.dashboard, .app-shell');
    if (d) {
      d.classList.add('dashboard', 'org-workspace');
      d.classList.remove('app-shell');
    }
  }
  function bootSettings() {
    if (page() !== 'org-settings.html') return;
    ensureShell();
    if (!document.getElementById('api-optional-banner')) {
      var roblox = document.getElementById('panel-roblox');
      if (roblox) {
        var ban = document.createElement('div');
        ban.id = 'api-optional-banner';
        ban.className = 'set-card';
        ban.style.borderColor = 'rgba(59,130,246,0.3)';
        ban.innerHTML =
          '<h3 style="margin:0 0 0.35rem;font-size:1rem;color:#93c5fd">Open Cloud API key is optional</h3>' +
          '<p class="sub" style="margin:0">You can run Guildora without a key. Add a User key later for auto-rank (Pro / Guild+).</p>';
        roblox.insertBefore(ban, roblox.firstChild);
      }
    }
  }
  function run() {
    css();
    ensureShell();
    bootSettings();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      run();
      setTimeout(run, 400);
    });
  } else {
    run();
    setTimeout(run, 400);
  }
})();
