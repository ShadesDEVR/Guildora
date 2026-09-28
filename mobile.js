/* Guildora mobile: hamburger drawer for org sidebar */
(function () {
  function isOrgPage() {
    var p = (location.pathname || '').split('/').pop() || '';
    return p.indexOf('org-') === 0;
  }
  function isNarrow() {
    return window.matchMedia && window.matchMedia('(max-width: 900px)').matches;
  }

  function ensureStyles() {
    if (document.getElementById('guildora-mobile-css')) return;
    var s = document.createElement('style');
    s.id = 'guildora-mobile-css';
    s.textContent = [
      '.g-mobile-bar{display:none;position:sticky;top:0;z-index:40;align-items:center;gap:0.65rem;',
      'padding:0.65rem 0.85rem;background:rgba(8,10,16,0.96);border-bottom:1px solid rgba(255,255,255,0.08);',
      'backdrop-filter:blur(10px)}',
      '.g-mobile-bar .g-burger{width:40px;height:40px;border-radius:10px;border:1px solid rgba(255,255,255,0.12);',
      'background:#12141c;color:#eef0f6;display:flex;align-items:center;justify-content:center;cursor:pointer}',
      '.g-mobile-bar .g-title{font-weight:700;font-size:0.95rem;color:#eef0f6;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.g-scrim{display:none;position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:45}',
      'body.g-nav-open .g-scrim{display:block}',
      '@media (max-width:900px){',
      '  .g-mobile-bar{display:flex}',
      '  .dashboard.org-workspace,.dashboard,.app-shell{grid-template-columns:1fr!important}',
      '  .org-workspace .sidebar,.dashboard .sidebar,.sidebar{',
      '    position:fixed!important;left:0;top:0;bottom:0;width:min(280px,86vw);z-index:50;',
      '    transform:translateX(-105%);transition:transform .2s ease;box-shadow:none;overflow-y:auto}',
      '  body.g-nav-open .sidebar{transform:translateX(0);box-shadow:8px 0 32px rgba(0,0,0,0.45)}',
      '  .main{padding:0.85rem!important;min-width:0}',
      '  .org-page-head{flex-direction:column;align-items:flex-start!important;gap:0.65rem}',
      '  .bc-cal,.week-strip{grid-template-columns:1fr 1fr!important}',
      '  .set-layout{grid-template-columns:1fr!important}',
      '  .panel-card,.wall-composer{overflow:hidden}',
      '}',
      '@media (min-width:901px){body.g-nav-open .sidebar{transform:none}'
      + ' body.g-nav-open .g-scrim{display:none}}'
    ].join('');
    document.head.appendChild(s);
  }

  function buildChrome() {
    if (!isOrgPage()) return;
    ensureStyles();
    if (!document.querySelector('.g-mobile-bar')) {
      var bar = document.createElement('div');
      bar.className = 'g-mobile-bar';
      bar.innerHTML = '<button type="button" class="g-burger" aria-label="Menu">'
        + '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">'
        + '<path d="M4 6h16M4 12h16M4 18h16"/></svg></button>'
        + '<div class="g-title" id="g-mobile-title">Guildora</div>';
      var main = document.querySelector('.main');
      var dash = document.querySelector('.dashboard, .org-workspace, .app-shell');
      if (main && main.parentNode) {
        main.parentNode.insertBefore(bar, main);
      } else if (dash) {
        dash.insertBefore(bar, dash.firstChild);
      } else {
        document.body.insertBefore(bar, document.body.firstChild);
      }
      bar.querySelector('.g-burger').onclick = function () {
        document.body.classList.toggle('g-nav-open');
      };
    }
    if (!document.querySelector('.g-scrim')) {
      var scrim = document.createElement('div');
      scrim.className = 'g-scrim';
      scrim.onclick = function () { document.body.classList.remove('g-nav-open'); };
      document.body.appendChild(scrim);
    }
    try {
      var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
      var t = document.getElementById('g-mobile-title');
      if (t && org && org.name) t.textContent = org.name;
    } catch (e) {}
    document.querySelectorAll('.side-nav a').forEach(function (a) {
      a.addEventListener('click', function () {
        document.body.classList.remove('g-nav-open');
      });
    });
  }

  function run() { buildChrome(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  setTimeout(run, 200);
  setTimeout(run, 600);
  window.addEventListener('resize', function () {
    if (!isNarrow()) document.body.classList.remove('g-nav-open');
  });
})();
