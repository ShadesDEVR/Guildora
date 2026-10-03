/* avatars.js — force Roblox headshots on every avatar chip */
(function (w) {
  var cache = {};
  try { cache = JSON.parse(localStorage.getItem('guildora_avatar_cache_v1') || '{}'); } catch (e) { cache = {}; }
  function saveCache() {
    try {
      var keys = Object.keys(cache);
      if (keys.length > 200) {
        var slim = {};
        keys.slice(-150).forEach(function (k) { slim[k] = cache[k]; });
        cache = slim;
      }
      localStorage.setItem('guildora_avatar_cache_v1', JSON.stringify(cache));
    } catch (e) {}
  }
  async function resolveAvatarUrl(username) {
    var u = String(username || '').trim();
    if (!u) return null;
    var key = u.toLowerCase();
    if (cache[key] && cache[key].url) return cache[key].url;
    try {
      if (typeof getUser === 'function' && String(getUser()).toLowerCase() === key) {
        var p = typeof getUserProfile === 'function' ? getUserProfile() : null;
        if (p && p.avatarUrl) {
          cache[key] = { url: p.avatarUrl, at: Date.now() }; saveCache(); return p.avatarUrl;
        }
      }
    } catch (e) {}
    try {
      if (typeof apiEnabled === 'function' && apiEnabled() && typeof api === 'function') {
        var data = await api('/avatar/' + encodeURIComponent(u));
        if (data && data.avatarUrl) {
          cache[key] = { url: data.avatarUrl, at: Date.now() }; saveCache(); return data.avatarUrl;
        }
      }
    } catch (e) {}
    try {
      if (typeof fetchRobloxAvatar === 'function') {
        var url = await fetchRobloxAvatar(u);
        if (url) { cache[key] = { url: url, at: Date.now() }; saveCache(); return url; }
      }
    } catch (e) {}
    try {
      var idRes = await fetch('https://users.roproxy.com/v1/usernames/users', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usernames: [u], excludeBannedUsers: false })
      });
      var idJson = await idRes.json();
      var id = idJson && idJson.data && idJson.data[0] && idJson.data[0].id;
      if (id) {
        var t = await fetch('https://thumbnails.roproxy.com/v1/users/avatar-headshot?userIds=' + id + '&size=150x150&format=Png&isCircular=false');
        var tj = await t.json();
        var imageUrl = tj && tj.data && tj.data[0] && tj.data[0].imageUrl;
        if (imageUrl) { cache[key] = { url: imageUrl, at: Date.now() }; saveCache(); return imageUrl; }
      }
    } catch (e) {}
    return null;
  }
  function applyToEl(el, username, size) {
    if (!el) return;
    size = size || 36;
    var letter = (username || '?')[0].toUpperCase();
    el.style.width = size + 'px'; el.style.height = size + 'px';
    el.style.borderRadius = '50%'; el.style.backgroundSize = 'cover';
    el.style.backgroundPosition = 'center'; el.style.flexShrink = '0';
    el.setAttribute('data-avatar-user', username || '');
    resolveAvatarUrl(username).then(function (url) {
      if (url) { el.style.backgroundImage = 'url(' + url + ')'; el.textContent = ''; el.innerHTML = ''; }
      else { el.style.backgroundImage = ''; el.textContent = letter; }
    });
  }
  function paintAllAvatars() {
    var me = typeof getUser === 'function' ? getUser() : null;
    document.querySelectorAll('#user-avatar, .user-chip .avatar, [data-avatar-user], [data-username]').forEach(function (el) {
      var u = el.getAttribute('data-avatar-user') || el.getAttribute('data-username') || me;
      if (u) applyToEl(el, u, el.offsetWidth || 36);
    });
    document.querySelectorAll('#composer-avatar, #hub-av').forEach(function (el) {
      if (me) applyToEl(el, me, el.offsetWidth || 40);
    });
  }
  w.resolveAvatarUrl = resolveAvatarUrl;
  w.applyRobloxAvatar = applyToEl;
  w.paintAllAvatars = paintAllAvatars;
  var _paint = w.paintAllUserAvatars;
  w.paintAllUserAvatars = function () {
    if (typeof _paint === 'function') try { _paint(); } catch (e) {}
    paintAllAvatars();
  };
  function boot() {
    paintAllAvatars();
    if (typeof refreshUserAvatarFromServer === 'function') {
      refreshUserAvatarFromServer().then(paintAllAvatars).catch(function () {});
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 100); });
  else setTimeout(boot, 100);
  setTimeout(boot, 600); setTimeout(boot, 1500);
})(window);
