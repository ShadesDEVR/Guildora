/* Roblox headshots on every name chip. Batches through /api/faces. */
(function (w) {
  var cache = {};
  try { cache = JSON.parse(localStorage.getItem('guildora_avatar_cache_v2') || '{}'); } catch (e) { cache = {}; }
  var mem = {};
  var queue = [];
  var flushTimer = null;
  var paintTimer = null;
  function remember(key, url) {
    if (!url) return;
    mem[key] = url;
    if (url.indexOf('data:') === 0) return;
    cache[key] = { url: url, at: Date.now() };
    try {
      var keys = Object.keys(cache);
      if (keys.length > 180) {
        var slim = {};
        keys.slice(-120).forEach(function (k) { slim[k] = cache[k]; });
        cache = slim;
      }
      localStorage.setItem('guildora_avatar_cache_v2', JSON.stringify(cache));
    } catch (e) {}
  }
  function known(key) {
    if (mem[key]) return mem[key];
    if (cache[key] && cache[key].url) return cache[key].url;
    return '';
  }
  function flush() {
    var batch = queue.splice(0, 28);
    if (!batch.length) return;
    var names = [];
    batch.forEach(function (b) {
      if (names.indexOf(b.name) < 0) names.push(b.name);
    });
    fetch('/api/faces?names=' + encodeURIComponent(names.join(',')))
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var shots = (data && data.shots) || {};
        batch.forEach(function (b) {
          var url = shots[b.key] || shots[b.name.toLowerCase()] || '';
          if (url) remember(b.key, url);
          b.resolve(url || null);
        });
      })
      .catch(function () {
        batch.forEach(function (b) { b.resolve(null); });
      });
    if (queue.length) flushTimer = setTimeout(flush, 60);
  }
  function resolveAvatarUrl(username) {
    var u = String(username || '').replace(/^@/, '').trim();
    if (!u) return Promise.resolve(null);
    var key = u.toLowerCase();
    var hit = known(key);
    if (hit) return Promise.resolve(hit);
    try {
      if (typeof getUser === 'function' && String(getUser()).toLowerCase() === key) {
        var p = typeof getUserProfile === 'function' ? getUserProfile() : null;
        if (p && p.avatarUrl) { remember(key, p.avatarUrl); return Promise.resolve(p.avatarUrl); }
      }
    } catch (e) {}
    return new Promise(function (resolve) {
      queue.push({ key: key, name: u, resolve: resolve });
      clearTimeout(flushTimer);
      flushTimer = setTimeout(flush, 30);
    });
  }
  function applyToEl(el, username) {
    if (!el) return;
    var u = String(username || '').replace(/^@/, '').trim();
    if (!u) return;
    var key = u.toLowerCase();
    if (el.getAttribute('data-av-done') === key && el.style.backgroundImage) return;
    el.setAttribute('data-avatar-user', u);
    el.classList.add('g-face');
    var letter = u.charAt(0).toUpperCase();
    if (!el.textContent || el.textContent.length > 2) el.textContent = letter;
    resolveAvatarUrl(u).then(function (url) {
      if (!url || !el.isConnected) return;
      if (el.getAttribute('data-avatar-user') !== u) return;
      el.style.backgroundImage = 'url("' + String(url).replace(/"/g, '') + '")';
      el.textContent = '';
      el.setAttribute('data-av-done', key);
    });
  }
  function paintAllAvatars() {
    var me = typeof getUser === 'function' ? getUser() : '';
    document.querySelectorAll('#user-avatar, .user-chip .avatar, #composer-avatar, #hub-av, [data-avatar-user], [data-username], .av').forEach(function (el) {
      var u = el.getAttribute('data-username') || el.getAttribute('data-avatar-user') || '';
      if (!u && (el.id === 'user-avatar' || el.id === 'composer-avatar' || el.id === 'hub-av' || el.classList.contains('avatar'))) u = me;
      if (u) applyToEl(el, u);
    });
  }
  w.resolveAvatarUrl = resolveAvatarUrl;
  w.applyRobloxAvatar = applyToEl;
  w.paintAllAvatars = paintAllAvatars;
  var prev = w.paintAllUserAvatars;
  w.paintAllUserAvatars = function () {
    if (typeof prev === 'function') { try { prev(); } catch (e) {} }
    paintAllAvatars();
  };
  function boot() {
    paintAllAvatars();
    if (typeof refreshUserAvatarFromServer === 'function') {
      refreshUserAvatarFromServer().then(paintAllAvatars).catch(function () {});
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 80); });
  else setTimeout(boot, 80);
  setTimeout(boot, 700);
  try {
    var obs = new MutationObserver(function () {
      clearTimeout(paintTimer);
      paintTimer = setTimeout(paintAllAvatars, 80);
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
})(window);
