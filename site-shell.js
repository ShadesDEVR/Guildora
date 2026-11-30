/* Cookies, pretty URLs, solid background, domain guildora.online */
(function () {
  window.GUILDORA_ORIGIN = 'https://guildora.online';

  var SIMPLE = {
    'index.html': '/',
    'login.html': '/login',
    'dashboard.html': '/orgs',
    'pricing.html': '/pricing',
    'terms.html': '/terms',
    'privacy.html': '/privacy',
    'platform-admin.html': '/admin',
    'user-settings.html': '/account',
    'creator.html': '/creator',
    'join.html': '/join'
  };
  var ORG_PAGES = {
    'org-home.html': 'home',
    'org-sessions.html': 'sessions',
    'org-settings.html': 'settings',
    'org-modcalls.html': 'modcalls',
    'org-ranks.html': 'ranks',
    'org-rules.html': 'rules',
    'org-users.html': 'staff',
    'org-lookup.html': 'lookup',
    'org-wall.html': 'wall',
    'org-activity.html': 'activity',
    'org-leaderboard.html': 'leaderboard',
    'org-servers.html': 'servers',
    'org-appeals.html': 'appeals',
    'org-history.html': 'history',
    'org-notices.html': 'notices',
    'org-profile.html': 'profile',
    'org-quotas.html': 'quotas',
    'org-badges.html': 'badges',
    'org-plans.html': 'plans',
    'org-alliances.html': 'alliances',
    'org-sports.html': 'sports',
    'org-admin.html': 'manage',
    'org-logbook.html': 'logbook',
    'org-easyhook.html': 'easyhook',
    'org-youtube.html': 'social'
  };
  var RESERVED = { login: 1, menu: 1, orgs: 1, dashboard: 1, pricing: 1, creator: 1, terms: 1, privacy: 1, admin: 1, account: 1, staff: 1, home: 1, index: 1, join: 1, 'platform-admin': 1, 'user-settings': 1 };

  function slugify(name) {
    var s = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
    return s.slice(0, 40);
  }
  window.guildoraSlug = function (org) {
    if (!org) return '';
    var fromName = slugify(org.name) || 'org';
    var s = org.slug ? String(org.slug).toLowerCase() : '';
    if (!s || s.indexOf('org-') === 0 || s === 'home' || s === 'index') return fromName;
    return s;
  };

  window.guildoraCurrentFile = function () {
    var parts = (location.pathname || '').split('/').filter(Boolean);
    var last = (parts[parts.length - 1] || '').split('?')[0];
    if (last === 'orgs' || last === 'orgs.html' || last === 'dashboard' || last === 'dashboard.html') return 'dashboard.html';
    if (last === 'admin' || last === 'admin.html' || last === 'platform-admin' || last === 'platform-admin.html') return 'platform-admin.html';
    if (last === 'account' || last === 'account.html' || last === 'user-settings' || last === 'user-settings.html') return 'user-settings.html';
    if (last === 'creator' || last === 'creator.html') return 'creator.html';
    if (SIMPLE[last]) return last;
    if (last.indexOf('org-') === 0) return last.indexOf('.html') > 0 ? last : last + '.html';
    if (last === 'staff-hub' || last === 'staff-hub.html') return 'staff-hub.html';
    if (parts[0] === 'staff' && parts[1]) return 'staff-hub.html';
    if (location.hostname.indexOf('staff.') === 0 && parts.length === 1 && !RESERVED[parts[0]]) return 'staff-hub.html';
    if (!parts.length || RESERVED[parts[0]]) return last;
    var sub = parts.length === 1 ? 'home' : (parts[1] || 'home');
    if (sub === 'youtube') return 'org-easyhook.html';
    var file = 'org-home.html';
    Object.keys(ORG_PAGES).forEach(function (name) {
      if (ORG_PAGES[name] === sub) file = name;
    });
    return file;
  };

  window.guildoraIsOrgPage = function () {
    var file = window.guildoraCurrentFile();
    if (file && (file.indexOf('org-') === 0 || file === 'staff-hub.html')) return true;
    if (document.querySelector && document.querySelector('.org-workspace')) return true;
    return false;
  };

  function fileOf(href) {
    var clean = String(href || '').split('#')[0].split('?')[0];
    return clean.split('/').pop() || '';
  }

  window.guildoraPretty = function (href) {
    if (!href || href.indexOf('://') >= 0 || href.charAt(0) === '#') return null;
    var file = fileOf(href);
    var extra = '';
    var q = href.indexOf('?');
    var h = href.indexOf('#');
    if (q >= 0) extra += href.slice(q, h >= 0 && h > q ? h : undefined);
    if (h >= 0) extra += href.slice(h);
    if (SIMPLE[file]) return SIMPLE[file] + extra;
    if (file === 'staff-hub.html') {
      var orgS = (typeof getCurrentOrg === 'function' && getCurrentOrg()) || null;
      var slugS = window.guildoraSlug(orgS) || 'org';
      if (location.hostname.indexOf('staff.') === 0) return '/' + slugS + extra;
      return '/staff/' + slugS + extra;
    }
    if (ORG_PAGES[file] === undefined) return null;
    var org = (typeof getCurrentOrg === 'function' && getCurrentOrg()) || null;
    var slug = window.guildoraSlug(org);
    if (!slug) return null;
    var sub = ORG_PAGES[file];
    return '/' + slug + (sub ? '/' + sub : '') + extra;
  };

  function paintAnchors(root) {
    var scope = root && root.querySelectorAll ? root : document;
    if (!scope.querySelectorAll) return;
    scope.querySelectorAll('a[href]').forEach(function (a) {
      var href = a.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#' || href.indexOf('://') >= 0) return;
      var pretty = window.guildoraPretty(href);
      if (!pretty || pretty === href) return;
      if (!a.getAttribute('data-page')) a.setAttribute('data-page', fileOf(href));
      a.setAttribute('href', pretty);
    });
  }
  window.guildoraPaintLinks = paintAnchors;

  function bindClicks() {
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
      var href = a.getAttribute('href');
      var file = a.getAttribute('data-page') || href;
      var pretty = window.guildoraPretty(file) || window.guildoraPretty(href);
      if (!pretty || pretty === href) return;
      e.preventDefault();
      location.href = pretty;
    });
  }

  function applySlug() {
    var parts = location.pathname.split('/').filter(Boolean);
    if (!parts.length || typeof loadPlatformOrgs !== 'function' || typeof setCurrentOrgId !== 'function') return;
    var staffHost = location.hostname.indexOf('staff.') === 0;
    var slug = staffHost ? parts[0] : (parts[0] === 'staff' ? parts[1] : parts[0]);
    if (!slug || slug.indexOf('.') >= 0) return;
    if (!staffHost && parts[0] !== 'staff' && RESERVED[slug]) return;
    var all = loadPlatformOrgs() || [];
    var org = null;
    for (var i = 0; i < all.length; i++) {
      if (window.guildoraSlug(all[i]) === String(slug).toLowerCase()) { org = all[i]; break; }
    }
    if (org) setCurrentOrgId(org.id);
  }

  function solidBg() {
    var bg = '#0c0e14';
    document.documentElement.style.background = bg;
    if (document.body) document.body.style.background = bg;
    var glow = document.getElementById('cursor-glow');
    if (glow) glow.style.display = 'none';
  }

  function cookies() {
    try { if (localStorage.getItem('guildora_cookie_ok') === '1') return; } catch (e) { return; }
    if (document.getElementById('g-cookies')) return;
    var bar = document.createElement('div');
    bar.id = 'g-cookies';
    bar.style.cssText = 'position:fixed;left:16px;right:84px;bottom:16px;z-index:2147483000;display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px 16px;background:#12141c;color:#e4e4e7;border:1px solid rgba(255,255,255,0.08);border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,0.45);font:500 14px/1.4 Inter,system-ui,sans-serif';
    bar.innerHTML = '<span style="flex:1;min-width:200px">Guildora uses cookies on <strong>guildora.online</strong> to keep you signed in and remember this browser. <a href="/privacy" style="color:#93c5fd">Privacy</a></span><button type="button" id="g-cookie-ok" style="border:0;background:#2563eb;color:#fff;border-radius:999px;padding:8px 16px;font-weight:700;cursor:pointer">Accept</button>';
    document.body.appendChild(bar);
    document.getElementById('g-cookie-ok').onclick = function () {
      try { localStorage.setItem('guildora_cookie_ok', '1'); } catch (e) {}
      bar.remove();
    };
  }

  function staffSwap() {
    if (location.hostname.indexOf('staff.') !== 0) return;
    if (document.body && document.body.id === 'page-staff-hub') return;
    var parts = location.pathname.split('/').filter(Boolean);
    if (parts.length !== 1 || parts[0].indexOf('.') >= 0 || RESERVED[parts[0]]) return;
    if (sessionStorage.getItem('guildora_staff_swap') === '1') return;
    sessionStorage.setItem('guildora_staff_swap', '1');
    fetch('/staff-hub.html', { credentials: 'same-origin' }).then(function (r) { return r.text(); }).then(function (html) {
      document.open();
      document.write(html);
      document.close();
    }).catch(function () {});
  }

  function showPrettyUrl() {
    var file = window.guildoraCurrentFile();
    if (!file) return;
    var pretty = window.guildoraPretty(file);
    if (!pretty) return;
    var path = pretty.split('?')[0].split('#')[0];
    if (location.pathname === path) return;
    history.replaceState({}, '', pretty + location.search + location.hash);
  }

  function ensureLock() {
    if (document.querySelector('script[src*="platform-lock"]')) return;
    var s = document.createElement('script');
    s.src = '/platform-lock.js?v=2';
    document.body.appendChild(s);
  }

  function ensureAssistant() {
    if (document.querySelector('script[src*="guildora-assistant"]')) {
      if (window.GuildoraSupport && window.GuildoraSupport.mount) window.GuildoraSupport.mount();
      return;
    }
    var s = document.createElement('script');
    s.id = 'guildora-assistant-js';
    s.src = '/guildora-assistant.js?v=8';
    s.onload = function () {
      if (window.GuildoraSupport && window.GuildoraSupport.mount) window.GuildoraSupport.mount();
    };
    document.body.appendChild(s);
  }

  function ensureAds() {
    if (document.querySelector('script[src*="/ads.js"]')) return;
    var s = document.createElement('script');
    s.src = '/ads.js?v=3';
    document.body.appendChild(s);
  }

  function ensureMail() {
    if (document.querySelector('script[src*="mailbox.js"]')) return;
    var s = document.createElement('script');
    s.src = '/mailbox.js?v=2';
    document.body.appendChild(s);
  }

  function confirmPaid() {
    var params;
    try { params = new URLSearchParams(location.search); } catch (e) { return; }
    if (params.get('canceled') === '1') {
      if (typeof guildoraAlert === 'function') guildoraAlert('Checkout canceled. No charge.', 'Billing');
      history.replaceState({}, '', location.pathname);
      return;
    }
    if (params.get('paid') !== '1' || !params.get('session_id')) return;
    if (typeof getUser !== 'function' || !getUser() || typeof confirmCheckoutSession !== 'function') return;
    confirmCheckoutSession(params.get('session_id')).then(function (res) {
      var wanted = '';
      try { wanted = sessionStorage.getItem('guildora_checkout_plan') || ''; } catch (e2) {}
      if (typeof applyPurchasedPlan === 'function') applyPurchasedPlan(getUser(), wanted, res && res.plan);
      if (typeof syncAccountPlanFromServer === 'function') syncAccountPlanFromServer(getUser());
      if (typeof guildoraAlert === 'function') guildoraAlert('Payment received. Your plan is active.', 'Billing');
      history.replaceState({}, '', location.pathname);
    }).catch(function (e) {
      if (typeof guildoraAlert === 'function') guildoraAlert('Could not confirm the payment: ' + (e && e.message ? e.message : e), 'Billing');
    });
  }

  function paintWordmark() {
    document.querySelectorAll('.logo').forEach(function (logo) {
      var g = logo.querySelector(':scope > .g');
      var o = logo.querySelector(':scope > .o');
      if (!g || !o) return;
      var word = document.createElement('span');
      word.className = 'word';
      logo.insertBefore(word, g);
      word.appendChild(g);
      word.appendChild(o);
      var dot = logo.querySelector(':scope > .logo-dot');
      if (dot) word.appendChild(dot);
    });
  }

  function clickPop() {
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('button, .btn, a.btn, a.side-item') : null;
      if (!t) return;
      try {
        var ctx = window.__gAudio || new (window.AudioContext || window.webkitAudioContext)();
        window.__gAudio = ctx;
        if (ctx.state === 'suspended') ctx.resume();
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(640, ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.07);
        g.gain.setValueAtTime(0.0001, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.09);
        o.connect(g);
        g.connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + 0.1);
      } catch (err) {}
    }, true);
  }

  function boot() {
    var polish = document.createElement('link');
    polish.rel = 'stylesheet';
    polish.href = '/polish.css?v=2';
    document.head.appendChild(polish);
    clickPop();
    paintWordmark();
    solidBg();
    applySlug();
    showPrettyUrl();
    paintAnchors(document);
    bindClicks();
    cookies();
    ensureAssistant();
    ensureLock();
    ensureMail();
    ensureAds();
    confirmPaid();
    staffSwap();
    try {
      var here = window.guildoraCurrentFile ? window.guildoraCurrentFile() : '';
      if (!here || (here.indexOf('org-') !== 0 && here !== 'staff-hub.html')) sessionStorage.removeItem('guildora_anon_owner');
    } catch (eAnon) {}
    var copy = document.querySelector('.footer-copy');
    if (copy && copy.textContent.indexOf('guildora.online') < 0) {
      copy.insertAdjacentHTML('beforeend', ' · guildora.online');
    }
  }
  setTimeout(function () { paintAnchors(document); }, 50);
  setTimeout(function () { paintAnchors(document); }, 300);
  setTimeout(function () { paintAnchors(document); }, 900);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

(function () {
  var COLORS = {
    blue: '#3b82f6',
    yellow: '#fbbf24',
    white: '#f8fafc'
  };
  function cursorKey() {
    var u = '';
    try { u = (typeof getUser === 'function' && getUser()) || localStorage.getItem('guildora_user') || ''; } catch (e) {}
    return 'guildora_cursor_' + String(u || 'guest').toLowerCase();
  }
  function isPro() {
    try {
      var u = (typeof getUser === 'function' && getUser()) || '';
      if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(u)) return true;
      var perk = typeof getUserPerk === 'function' ? getUserPerk(u) : null;
      if (perk && perk.active && (perk.plan === 'Pro' || perk.plan === 'Guild+')) return true;
      var acct = typeof getAccountPlan === 'function' ? getAccountPlan(u) : null;
      var p = acct && acct.plan;
      return p === 'Pro' || p === 'Guild+' || p === 'Ultimate' || p === 'Premium';
    } catch (e) { return false; }
  }
  window.guildoraCursorChoice = function () {
    var c = 'blue';
    try { c = localStorage.getItem(cursorKey()) || 'blue'; } catch (e) {}
    if (c === 'gradient' && !isPro()) c = 'blue';
    if (c !== 'gradient' && !COLORS[c]) c = 'blue';
    return c;
  };
  window.guildoraSetCursor = function (choice) {
    if (choice === 'gradient' && !isPro()) choice = 'blue';
    if (choice !== 'gradient' && !COLORS[choice]) choice = 'blue';
    try { localStorage.setItem(cursorKey(), choice); } catch (e) {}
    apply();
  };
  function apply() {
    var choice = window.guildoraCursorChoice();
    var dot = document.getElementById('g-pointer');
    if (!dot) {
      dot = document.createElement('div');
      dot.id = 'g-pointer';
      document.body.appendChild(dot);
      document.addEventListener('mousemove', function (ev) {
        if (dot.parentNode !== document.body) document.body.appendChild(dot);
        dot.style.left = ev.clientX + 'px';
        dot.style.top = ev.clientY + 'px';
      });
    }
    document.documentElement.classList.add('g-cursor');
    dot.className = choice === 'gradient' ? 'gradient' : '';
    if (choice !== 'gradient') {
      dot.style.background = COLORS[choice];
      dot.style.boxShadow = '0 0 0 6px ' + (choice === 'white' ? 'rgba(248,250,252,0.25)' : choice === 'yellow' ? 'rgba(251,191,36,0.28)' : 'rgba(59,130,246,0.28)');
    } else {
      dot.style.background = '';
      dot.style.boxShadow = '';
    }
  }
  if (!document.getElementById('g-cursor-style')) {
    var css = document.createElement('style');
    css.id = 'g-cursor-style';
    css.textContent = 'html.g-cursor,html.g-cursor body,html.g-cursor a,html.g-cursor button{cursor:none!important}html.g-cursor input,html.g-cursor textarea,html.g-cursor select{cursor:text!important}#g-pointer{position:fixed;z-index:2147483647;width:14px;height:14px;border-radius:50%;pointer-events:none;transform:translate(-50%,-50%);left:-40px;top:-40px}#g-pointer.gradient{width:18px;height:18px;background:conic-gradient(#3b82f6,#fbbf24,#ffffff,#a78bfa,#3b82f6)!important;box-shadow:0 0 0 5px rgba(255,255,255,0.15)}.logo-dot{font-size:0.62em;font-weight:600;color:#94a3b8;margin-left:1px;align-self:flex-end;letter-spacing:0}';
    document.head.appendChild(css);
  }
  if (document.body) apply();
  else document.addEventListener('DOMContentLoaded', apply);
})();
