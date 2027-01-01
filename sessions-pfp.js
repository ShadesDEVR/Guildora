/* sessions-pfp.js  -  upgrade checks to show grader Roblox PFP */
(function () {
  var cache = {};
  function resolve(name) {
    var key = String(name || '').toLowerCase();
    if (!key) return Promise.resolve(null);
    if (cache[key]) return Promise.resolve(cache[key]);
    if (typeof resolveAvatarUrl === 'function') {
      return resolveAvatarUrl(name).then(function (u) {
        if (u) cache[key] = u;
        return u;
      }).catch(function () { return null; });
    }
    return fetch('https://users.roproxy.com/v1/usernames/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [name], excludeBannedUsers: false })
    }).then(function (r) { return r.json(); }).then(function (j) {
      var id = j && j.data && j.data[0] && j.data[0].id;
      if (!id) return null;
      return fetch('https://thumbnails.roproxy.com/v1/users/avatar-headshot?userIds=' + id + '&size=150x150&format=Png&isCircular=true')
        .then(function (r) { return r.json(); })
        .then(function (t) {
          var url = t && t.data && t.data[0] && t.data[0].imageUrl;
          if (url) cache[key] = url;
          return url;
        });
    }).catch(function () { return null; });
  }

  function enhance() {
    var me = (typeof getUser === 'function' ? getUser() : null) || localStorage.getItem('guildora_user') || '';
    document.querySelectorAll('#attendee-list .att-name').forEach(function (row) {
      var strong = row.querySelector('strong') || row;
      var text = (strong.textContent || '').replace(/^@/, '').trim().split(/\s/)[0];
      var av = row.querySelector('.av');
      if (!av) return;
      if (av.tagName !== 'IMG') {
        var img = document.createElement('img');
        img.className = 'av';
        img.setAttribute('data-av', text);
        av.replaceWith(img);
        av = img;
      }
      if (!av.getAttribute('data-av')) av.setAttribute('data-av', text);
      if (!av.src || av.style.opacity === '0.35' || !av.complete) {
        resolve(av.getAttribute('data-av')).then(function (u) {
          if (u) { av.src = u; av.style.opacity = '1'; }
        });
      }
    });
    document.querySelectorAll('#admin-list .admin-person').forEach(function (row) {
      var name = ((row.querySelector('strong') || {}).textContent || '').replace(/^@/, '').trim();
      var av = row.querySelector('.av');
      if (!av || !name) return;
      if (av.tagName !== 'IMG') {
        var img = document.createElement('img');
        img.className = 'av';
        img.setAttribute('data-av', name);
        av.replaceWith(img);
        av = img;
      }
      resolve(name).then(function (u) { if (u) { av.src = u; av.style.opacity = '1'; } });
    });
    document.querySelectorAll('#attendee-list .check-btn').forEach(function (btn) {
      var on = btn.classList.contains('on');
      var by = btn.getAttribute('data-by') || (on ? me : '');
      if (!btn.querySelector('.check-av')) {
        var img = document.createElement('img');
        img.className = 'check-av';
        img.alt = '';
        btn.insertBefore(img, btn.firstChild);
      }
      if (!btn.querySelector('.check-mark')) {
        var sp = document.createElement('span');
        sp.className = 'check-mark';
        sp.textContent = '\u2713';
        btn.appendChild(sp);
      }
      if (on && by) {
        var av = btn.querySelector('.check-av');
        resolve(by).then(function (u) {
          if (u && av) { av.src = u; av.style.display = 'block'; }
        });
        btn.title = 'Checked by @' + by;
      }
    });
  }

  var obs = new MutationObserver(function () { enhance(); });
  function boot() {
    var root = document.getElementById('view-live') || document.body;
    obs.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    enhance();
    setInterval(enhance, 2000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else setTimeout(boot, 400);

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('.check-btn');
    if (!btn) return;
    var me = (typeof getUser === 'function' ? getUser() : null) || localStorage.getItem('guildora_user') || '';
    setTimeout(function () {
      if (btn.classList.contains('on')) {
        btn.setAttribute('data-by', me);
        btn.title = 'Checked by @' + me;
        resolve(me).then(function (u) {
          var av = btn.querySelector('.check-av');
          if (u && av) { av.src = u; av.style.display = 'block'; }
        });
      }
      enhance();
    }, 30);
  }, true);
})();
