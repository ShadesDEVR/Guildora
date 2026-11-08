/* Guildora mailbox. Works on every page once you are signed in. */
(function () {
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '\u0026amp;')
      .replace(/</g, '\u0026lt;')
      .replace(/>/g, '\u0026gt;')
      .replace(/"/g, '\u0026quot;')
      .replace(/'/g, '\u0026#39;');
  }
  function user() {
    try { return (typeof getUser === 'function' && getUser()) || ''; } catch (e) { return ''; }
  }
  function when(ts) {
    var n = Number(ts) || 0;
    if (!n) return '';
    var d = Date.now() - n;
    if (d < 60000) return 'Just now';
    if (d < 3600000) return Math.floor(d / 60000) + 'm ago';
    if (d < 86400000) return Math.floor(d / 3600000) + 'h ago';
    try { return new Date(n).toLocaleString(); } catch (e) { return ''; }
  }
  function kind(type) {
    var map = {
      support: 'Support',
      announce: 'Announcement',
      ban: 'Taken down',
      remove: 'Removed',
      restore: 'Restored',
      verify: 'Verified',
      business: 'Business',
      appeal_sent: 'Appeal',
      appeal_ok: 'Appeal',
      appeal_no: 'Appeal',
      quota: 'Quota',
      notice: 'Notice'
    };
    return map[type] || 'Message';
  }

  var openId = null;

  function list() {
    if (typeof loadMailbox !== 'function') return [];
    return loadMailbox(user()) || [];
  }
  function paintDot() {
    var n = typeof unreadMailCount === 'function' ? unreadMailCount(user()) : list().filter(function (m) { return !m.read; }).length;
    document.querySelectorAll('#mail-dot, #g-mail-dot').forEach(function (dot) {
      dot.style.display = n ? 'block' : 'none';
      if (dot.id === 'g-mail-count') return;
    });
    var c = document.getElementById('g-mail-count');
    if (c) {
      c.textContent = n ? String(n) : '';
      c.style.display = n ? 'flex' : 'none';
    }
  }

  function ensure() {
    if (!user() || document.getElementById('g-mail')) return;
    var root = document.createElement('div');
    root.id = 'g-mail';
    root.innerHTML =
      '<div id="g-mail-back"></div>' +
      '<button type="button" id="g-mail-btn" aria-label="Mailbox">' +
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16v12H4z"/><path d="M4 7l8 6 8-6"/></svg>' +
        '<span id="g-mail-count"></span>' +
      '</button>' +
      '<div id="g-mail-panel">' +
        '<div class="g-mail-head">' +
          '<div><strong>Mailbox</strong><span id="g-mail-sub"></span></div>' +
          '<div class="g-mail-actions">' +
            '<button type="button" id="g-mail-read">Mark all read</button>' +
            '<button type="button" id="g-mail-clear">Clear read</button>' +
            '<button type="button" id="g-mail-x" aria-label="Close">Close</button>' +
          '</div>' +
        '</div>' +
        '<div class="g-mail-body">' +
          '<div id="g-mail-list"></div>' +
          '<div id="g-mail-view"><p class="g-mail-empty">Pick a message.</p></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(root);
    document.getElementById('g-mail-btn').onclick = function (e) { e.stopPropagation(); toggle(); };
    document.getElementById('g-mail-x').onclick = function (e) { e.stopPropagation(); close(); };
    document.getElementById('g-mail-back').onclick = close;
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });
    document.getElementById('g-mail-read').onclick = function () {
      if (typeof markAllMailRead === 'function') markAllMailRead(user());
      else if (typeof saveMailbox === 'function') saveMailbox(user(), list().map(function (m) { m.read = true; return m; }));
      render();
    };
    document.getElementById('g-mail-clear').onclick = function () {
      var keep = list().filter(function (m) { return !m.read; });
      if (typeof saveMailbox === 'function') saveMailbox(user(), keep);
      openId = null;
      render();
    };
    var old = document.getElementById('btn-mailbox');
    if (old) {
      old.onclick = function (e) { e.preventDefault(); toggle(true); };
      var floating = document.getElementById('g-mail-btn');
      if (floating) floating.style.display = 'none';
    }
    var oldBox = document.getElementById('mail-overlay');
    if (oldBox && !oldBox.dataset.bound) {
      oldBox.dataset.bound = '1';
      oldBox.addEventListener('click', function (e) { if (e.target === oldBox) close(); });
      var oldX = document.getElementById('mail-close');
      if (oldX) oldX.onclick = function (e) { e.preventDefault(); close(); };
    }
    paintDot();
  }

  function setOpen(on) {
    var panel = document.getElementById('g-mail-panel');
    var back = document.getElementById('g-mail-back');
    if (panel) panel.classList.toggle('open', !!on);
    if (back) back.classList.toggle('open', !!on);
    var old = document.getElementById('mail-overlay');
    if (old && !on) old.classList.remove('active');
  }
  function toggle(force) {
    ensure();
    var panel = document.getElementById('g-mail-panel');
    if (!panel) return;
    var show = force === true ? true : !panel.classList.contains('open');
    setOpen(show);
    if (show) render();
  }
  function close() { setOpen(false); }

  function render() {
    var rows = list();
    var unread = rows.filter(function (m) { return !m.read; }).length;
    var sub = document.getElementById('g-mail-sub');
    if (sub) sub.textContent = unread ? unread + ' unread' : rows.length ? rows.length + ' messages' : 'Empty';
    var box = document.getElementById('g-mail-list');
    var view = document.getElementById('g-mail-view');
    if (!box || !view) return;
    if (!rows.length) {
      box.innerHTML = '<p class="g-mail-empty">Nothing here yet.</p>';
      view.innerHTML = '<p class="g-mail-empty">When someone replies, or an organization is verified, banned, or appealed, it shows up here.</p>';
      paintDot();
      return;
    }
    if (!openId || !rows.some(function (m) { return String(m.id) === String(openId); })) openId = rows[0].id;
    box.innerHTML = rows.map(function (m) {
      var on = String(m.id) === String(openId) ? ' on' : '';
      var unreadCls = m.read ? '' : ' unread';
      return '<button type="button" class="g-mail-row' + on + unreadCls + '" data-id="' + esc(m.id) + '">' +
        '<span class="g-mail-kind">' + esc(kind(m.type)) + '</span>' +
        '<strong>' + esc(m.title || 'Message') + '</strong>' +
        '<em>' + esc(when(m.at)) + '</em>' +
      '</button>';
    }).join('');
    box.querySelectorAll('[data-id]').forEach(function (btn) {
      btn.onclick = function () {
        openId = btn.getAttribute('data-id');
        if (typeof markMailRead === 'function') markMailRead(user(), openId);
        render();
      };
    });
    var cur = rows.filter(function (m) { return String(m.id) === String(openId); })[0];
    if (!cur) return;
    view.innerHTML =
      '<div class="g-mail-view-top"><span class="g-mail-kind">' + esc(kind(cur.type)) + '</span><em>' + esc(when(cur.at)) + '</em></div>' +
      '<h3>' + esc(cur.title || 'Message') + '</h3>' +
      '<p>' + esc(cur.body || '').replace(/\n/g, '<br>') + '</p>' +
      '<div class="g-mail-view-actions">' +
        '<button type="button" id="g-mail-del">Delete</button>' +
      '</div>';
    var del = document.getElementById('g-mail-del');
    if (del) del.onclick = function () {
      if (typeof deleteMail === 'function') deleteMail(user(), cur.id);
      else if (typeof saveMailbox === 'function') saveMailbox(user(), list().filter(function (m) { return String(m.id) !== String(cur.id); }));
      openId = null;
      render();
    };
    paintDot();
  }

  window.GuildoraMail = { open: function () { toggle(true); }, close: close, refresh: paintDot };
  function start() {
    if (!user()) return;
    ensure();
    paintDot();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  setInterval(function () { if (user()) { ensure(); paintDot(); } }, 4000);
})();
