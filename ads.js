/* Small AdSense unit on every page except the dashboard and organizations. */
(function () {
  if (window.__guildoraAds) return;
  window.__guildoraAds = true;

  var path = String(location.pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  var parts = path.split('/').filter(Boolean);
  var last = parts[parts.length - 1] || '';
  var reserved = { login: 1, pricing: 1, creator: 1, terms: 1, privacy: 1, admin: 1, account: 1, join: 1, index: 1 };
  var orgTab = { home: 1, sessions: 1, settings: 1, modcalls: 1, ranks: 1, rules: 1, staff: 1, lookup: 1, wall: 1, activity: 1, leaderboard: 1, servers: 1, appeals: 1, history: 1, notices: 1, profile: 1, quotas: 1, badges: 1, plans: 1, alliances: 1, sports: 1, manage: 1, logbook: 1, easyhook: 1, social: 1, youtube: 1 };
  var blocked = last === 'orgs' || last === 'orgs.html' || last === 'dashboard' || last === 'dashboard.html' || last === 'menu'
    || last.indexOf('org-') === 0
    || last === 'staff-hub' || last === 'staff-hub.html'
    || parts[0] === 'staff'
    || (parts.length === 1 && last && last.indexOf('.') < 0 && !reserved[last])
    || (parts.length === 2 && orgTab[parts[1]]);
  if (blocked) return;
  if (document.querySelector('.org-workspace')) return;

  var css = document.createElement('style');
  css.textContent = [
    '.g-ad-bar{width:min(728px,calc(100% - 1.4rem));margin:0.7rem auto 0.2rem;}',
    '.g-ad-bar .g-ad-label{display:block;font:600 10px/1 Inter,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#71717a;margin:0 0 6px;}',
    '.g-ad-bar .g-ad-box{border-radius:12px;overflow:hidden;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);}',
    '.g-ad-bar ins{display:block;width:100%;min-height:90px;max-height:120px;}'
  ].join('');
  document.head.appendChild(css);

  var rail = document.createElement('aside');
  rail.className = 'g-ad-bar';
  rail.setAttribute('aria-label', 'Advertisement');
  rail.innerHTML = '<span class="g-ad-label">Ad</span><div class="g-ad-box"><ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-1338018424455362" data-ad-format="auto" data-full-width-responsive="true"></ins></div>';
  var nav = document.querySelector('nav.nav');
  if (nav && nav.parentNode) nav.parentNode.insertBefore(rail, nav.nextSibling);
  else document.body.insertBefore(rail, document.body.firstChild);

  function pushUnit() {
    if (pushUnit.done) return;
    pushUnit.done = true;
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
  }
  var tag = document.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]');
  if (!tag) {
    tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1338018424455362';
    tag.crossOrigin = 'anonymous';
    document.head.appendChild(tag);
  }
  if (window.adsbygoogle && window.adsbygoogle.loaded) pushUnit();
  else tag.addEventListener('load', pushUnit);
  var tries = 0;
  var wait = setInterval(function () {
    tries += 1;
    if (window.adsbygoogle && window.adsbygoogle.loaded) {
      clearInterval(wait);
      pushUnit();
    } else if (tries > 40) clearInterval(wait);
  }, 250);
  setTimeout(function () {
    var ins = rail.querySelector('ins');
    var status = ins && ins.getAttribute('data-ad-status');
    if (status === 'unfilled') rail.remove();
  }, 8000);
})();
