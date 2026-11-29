/* Small AdSense units. Home, sign-in, Creator Hub, and the platform admin panel. Never orgs. */
(function () {
  var path = String(location.pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  var last = path.split('/').filter(Boolean).pop() || '';
  var home = path === '/' || last === 'index.html' || last === 'index';
  var signin = path === '/login' || last === 'login' || last === 'login.html';
  var creator = path === '/creator' || last === 'creator' || last === 'creator.html';
  var admin = path === '/admin' || last === 'admin' || last === 'platform-admin.html' || last === 'admin.html';
  if (path === '/orgs' || last === 'orgs.html' || last.indexOf('org-') === 0 || path.indexOf('/org') === 0) return;
  if (!home && !signin && !creator && !admin) return;

  function name() {
    try { return String(localStorage.getItem('guildora_user') || '').trim().toLowerCase(); }
    catch (e) { return ''; }
  }
  function isStaff() {
    var u = name();
    return u === 'gsdobie' || u === 'bixqen';
  }
  function isPro() {
    var u = name();
    if (!u) return false;
    try {
      var perk = JSON.parse(localStorage.getItem('guildora_user_perk_' + u) || '{}');
      if (perk && perk.active !== false && String(perk.plan || '') === 'Pro') return true;
    } catch (e) {}
    try {
      var acct = JSON.parse(localStorage.getItem('guildora_account_plan_' + u) || '{}');
      var plan = String((acct && acct.plan) || 'Free');
      if (acct && acct.active !== false && plan && plan !== 'Free') return true;
    } catch (e2) {}
    return false;
  }

  var phone = window.matchMedia('(max-width: 980px)').matches;
  var units = [];

  function unit(cls) {
    var el = document.createElement('aside');
    el.className = cls;
    el.setAttribute('aria-label', 'Advertisement');
    el.innerHTML = '<span class="g-ad-label">Ad</span><div class="g-ad-box"><ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-1338018424455362" data-ad-format="auto" data-full-width-responsive="true"></ins></div>';
    units.push(el);
    return el;
  }

  var css = document.createElement('style');
  css.textContent = [
    '.g-ad-label{display:block;font:600 10px/1 Inter,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#71717a;margin:0 0 6px;}',
    '.g-ad-box{border-radius:12px;overflow:hidden;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);}',
    '@media (min-width:981px){',
    'body.g-with-ad{padding-left:188px;}',
    '.g-ad-rail{position:fixed;left:14px;top:84px;width:160px;z-index:8;}',
    '.g-ad-rail .g-ad-box,.g-ad-rail ins{width:160px;min-height:240px;}',
    '}',
    '.g-ad-phone{width:min(336px,calc(100% - 1.4rem));margin:0.65rem auto 0;}',
    '.g-ad-phone .g-ad-box,.g-ad-phone ins{min-height:70px;max-height:100px;}',
    '@media (min-width:981px){.g-ad-phone{display:none!important;}}',
    '.g-ad-slot{margin:0 0 0.9rem;}',
    '.g-ad-slot .g-ad-box,.g-ad-slot ins{min-height:90px;max-height:120px;}',
    '.g-ad-side{margin:0.2rem 0.15rem 0.4rem;}',
    '.g-ad-side .g-ad-box,.g-ad-side ins{min-height:90px;max-height:140px;}'
  ].join('');
  document.head.appendChild(css);

  if (home || signin) {
    if (!(isPro() || isStaff())) {
      if (phone) {
        var nav = document.querySelector('nav.nav');
        var banner = unit('g-ad-phone');
        if (nav && nav.parentNode) nav.parentNode.insertBefore(banner, nav.nextSibling);
        else document.body.insertBefore(banner, document.body.firstChild);
      } else {
        document.body.classList.add('g-with-ad');
        document.body.appendChild(unit('g-ad-rail'));
      }
    }
  }

  if (creator && (isStaff() || !isPro())) {
    var tabs = document.getElementById('tabs');
    var slot = unit('g-ad-slot');
    if (tabs && tabs.parentNode) tabs.parentNode.insertBefore(slot, tabs.nextSibling);
  }

  if (admin && isStaff()) {
    var userArea = document.querySelector('.sidebar .user-area');
    var side = unit('g-ad-slot g-ad-side');
    if (userArea && userArea.parentNode) userArea.parentNode.insertBefore(side, userArea);
    else {
      var main = document.querySelector('main.main');
      if (main) main.insertBefore(side, main.firstChild);
    }
  }

  if (!units.length) {
    css.remove();
    return;
  }

  function pushUnits() {
    if (pushUnits.done) return;
    pushUnits.done = true;
    units.forEach(function () {
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
    });
  }

  var existing = document.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]');
  if (!existing) {
    existing = document.createElement('script');
    existing.async = true;
    existing.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1338018424455362';
    existing.crossOrigin = 'anonymous';
    document.head.appendChild(existing);
  }
  if (window.adsbygoogle && window.adsbygoogle.loaded) pushUnits();
  else existing.addEventListener('load', pushUnits);
  var tries = 0;
  var wait = setInterval(function () {
    tries += 1;
    if (window.adsbygoogle && window.adsbygoogle.loaded) {
      clearInterval(wait);
      pushUnits();
    } else if (tries > 40) clearInterval(wait);
  }, 250);

  setTimeout(function () {
    units.forEach(function (el) {
      var ins = el.querySelector('ins');
      var status = ins && ins.getAttribute('data-ad-status');
      var filled = status === 'filled' || (ins && ins.querySelector('iframe'));
      if (!filled) el.remove();
    });
    if (!document.querySelector('.g-ad-rail')) document.body.classList.remove('g-with-ad');
  }, 6000);
})();
