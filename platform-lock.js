/* Global shutdown + announcement. State lives on the Guildora API. */
(function () {
  var CACHE = 'guildora_platform_state_cache';
  var BYPASS = 'guildora_lock_bypass';
  var CODE = '0929';

  function cacheGet() {
    try { return JSON.parse(sessionStorage.getItem(CACHE) || 'null'); } catch (e) { return null; }
  }
  function cacheSet(v) {
    try { sessionStorage.setItem(CACHE, JSON.stringify(v || {})); } catch (e) {}
  }
  function adminHere() {
    try {
      var u = (typeof getUser === 'function' && getUser()) || localStorage.getItem('guildora_user') || '';
      return typeof isPlatformAdmin === 'function' && isPlatformAdmin(u);
    } catch (e) { return false; }
  }
  function bypassed() {
    try { return sessionStorage.getItem(BYPASS) === '1'; } catch (e) { return false; }
  }

  function banner(state) {
    var el = document.getElementById('g-platform-banner');
    var a = state && state.announcement;
    if (!a || !a.active || !(a.text || a.title)) {
      if (el) el.remove();
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.id = 'g-platform-banner';
      document.body.appendChild(el);
    }
    el.textContent = (a.title ? a.title + '  -  ' : 'Guildora  -  ') + (a.text || '');
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return '&#' + c.charCodeAt(0) + ';';
    });
  }

  function lock(state) {
    if (document.getElementById('g-lock-screen')) return;
    var reason = (state && state.lockdownMessage) || 'No reason was given.';
    var wrap = document.createElement('div');
    wrap.id = 'g-lock-screen';
    wrap.innerHTML =
      '<div class="g-404">' +
        '<p class="g-404-brand">Guildora</p>' +
        '<div class="g-404-num">404</div>' +
        '<p class="g-9060">Error 9060</p>' +
        '<h1>Servers are down</h1>' +
        '<p class="g-lock-label">Admin reason</p>' +
        '<p class="g-lock-reason">' + esc(reason) + '</p>' +
        '<p class="g-lock-sub">You stay on this page until a platform admin brings the servers back.</p>' +
        '<form id="g-lock-form">' +
          '<input id="g-lock-input" type="password" autocomplete="off" placeholder="Access code" maxlength="12">' +
          '<button type="submit">Enter</button>' +
        '</form>' +
        '<p id="g-lock-err" class="g-lock-err"></p>' +
      '</div>';
    document.body.appendChild(wrap);
    document.getElementById('g-lock-form').onsubmit = function (e) {
      e.preventDefault();
      var v = (document.getElementById('g-lock-input').value || '').trim();
      if (v === CODE) {
        try { sessionStorage.setItem(BYPASS, '1'); } catch (err) {}
        wrap.remove();
        return;
      }
      document.getElementById('g-lock-err').textContent = 'That code is not valid.';
    };
  }

  function apply(state) {
    state = state || {};
    cacheSet(state);
    if (!document.body) return;
    banner(state);
    if (typeof applySharedAccount === 'function') applySharedAccount(state);
    if (!state.lockdown) {
      var gone = document.getElementById('g-lock-screen');
      if (gone) gone.remove();
      return;
    }
    if (adminHere() || bypassed()) return;
    lock(state);
  }

  function pull() {
    var base = (typeof GUILDORA_API === 'string' && GUILDORA_API) || 'https://guildora-api.adamjcocolin.workers.dev';
    fetch(String(base).replace(/\/$/, '') + '/orgs/platform/store/guildora_platform_state')
      .then(function (r) { return r.json(); })
      .then(function (d) { apply((d && d.value) || {}); })
      .catch(function () {
        var c = cacheGet();
        if (c) apply(c);
      });
  }

  window.guildoraApplyPlatformState = apply;
  window.guildoraRefreshPlatformState = pull;
  var cached = cacheGet();
  function start() {
    if (cached) apply(cached);
    pull();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  setInterval(pull, 20000);
})();
