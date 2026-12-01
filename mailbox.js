/* Guildora mailbox: inbox, unread, sent, compose, and reply. */
(function () {
  var filter = 'inbox';
  var query = '';
  var openId = null;
  var composing = false;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&')
      .replace(/</g, '<')
      .replace(/>/g, '>')
      .replace(/"/g, '"');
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
      support: 'Support', announce: 'Announcement', ban: 'Taken down', remove: 'Removed',
      restore: 'Restored', verify: 'Verified', business: 'Business', appeal_sent: 'Appeal',
      appeal_ok: 'Appeal', appeal_no: 'Appeal', quota: 'Quota', notice: 'Notice',
      direct: 'Message', sent: 'Sent', session: 'Session'
    };
    return map[type] || 'Message';
  }
  function list() {
    if (typeof loadMailbox !== 'function') return [];
    return loadMailbox(user()) || [];
  }
  function shown() {
    var q = query.trim().toLowerCase();
    return list().filter(function (m) {
      var sent = m.type === 'sent' || m.folder === 'sent';
      if (filter === 'sent' && !sent) return false;
      if (filter !== 'sent' && sent) return false;
      if (filter === 'unread' && m.read) return false;
      if (!q) return true;
      return (String(m.title || '') + ' ' + String(m.body || '') + ' ' + String(m.from || '') + ' ' + String(m.to || '') + ' ' + String(m.orgName || '')).toLowerCase().indexOf(q) >= 0;
    });
  }
  function paintDot() {
    var n = typeof unreadMailCount === 'function' ? unreadMailCount(user()) : list().filter(function (m) { return !m.read && m.type !== 'sent'; }).length;
    document.querySelectorAll('#mail-dot, #g-mail-dot').forEach(function (dot) {
      dot.style.display = n ? 'block' : 'none';
    });
    var c = document.getElementById('g-mail-count');
    if (c) {
      c.textContent = n ? String(n > 99 ? '99+' : n) : '';
      c.style.display = n ? 'flex' : 'none';
    }
  }
  function css() {
    if (document.getElementById('g-mail-css')) return;
    var s = document.createElement('style');
    s.id = 'g-mail-css';
    s.textContent = [
      '#g-mail-tools{display:flex;gap:.4rem;align-items:center;padding:.55rem .75rem;border-bottom:1px solid rgba(255,255,255,.08)}',
      '#g-mail-tools input{flex:1;min-width:0;background:#0c0e14;color:#fff;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:.45rem .65rem}',
      '.g-mail-tabs{display:flex;gap:.25rem}',
      '.g-mail-tabs button{background:transparent;color:#a1a1aa;border:0;border-radius:8px;padding:.35rem .5rem;cursor:pointer;font:inherit;font-size:.78rem}',
      '.g-mail-tabs button.on{background:rgba(59,130,246,.18);color:#fff}',
      '.g-mail-compose,.g-mail-reply{display:grid;gap:.4rem;margin-top:.8rem}',
      '.g-mail-compose input,.g-mail-compose textarea,.g-mail-reply textarea{width:100%;box-sizing:border-box;background:#0c0e14;color:#fff;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:.5rem .65rem;font:inherit}',
      '.g-mail-row .who{display:block;color:#a1a1aa;font-size:.75rem}',
      '#g-mail-panel{height:min(640px,calc(100vh - 24px));width:min(860px,calc(100vw - 24px))}'
    ].join('');
    document.head.appendChild(s);
  }
  function ensure() {
    if (!user() || document.getElementById('g-mail')) return;
    css();
    var root = document.createElement('div');
    root.id = 'g-mail';
    root.innerHTML =
      '<div id="g-mail-back"></div>' +
      '<button type="button" id="g-mail-btn" aria-label="Mailbox">' +
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h16v12H4z"/><path d="M4 7l8 6 8-6"/></svg>' +
        '<span id="g-mail-count"></span></button>' +
      '<div id="g-mail-panel">' +
        '<div class="g-mail-head"><div><strong>Mailbox</strong><span id="g-mail-sub"></span></div>' +
          '<div class="g-mail-actions"><button type="button" id="g-mail-read">Mark all read</button><button type="button" id="g-mail-x">Close</button></div></div>' +
        '<div id="g-mail-tools"><div class="g-mail-tabs" id="g-mail-tabs">' +
          '<button type="button" data-f="inbox" class="on">Inbox</button><button type="button" data-f="unread">Unread</button><button type="button" data-f="sent">Sent</button></div>' +
          '<input id="g-mail-q" placeholder="Search mail" autocomplete="off">' +
          '<button type="button" id="g-mail-new">New</button></div>' +
        '<div class="g-mail-body"><div id="g-mail-list"></div><div id="g-mail-view"></div></div>' +
      '</div>';
    document.body.appendChild(root);
    document.getElementById('g-mail-btn').onclick = function (e) { e.stopPropagation(); toggle(); };
    document.getElementById('g-mail-x').onclick = function (e) { e.stopPropagation(); close(); };
    document.getElementById('g-mail-back').onclick = close;
    document.getElementById('g-mail-read').onclick = function () {
      if (typeof markAllMailRead === 'function') markAllMailRead(user());
      render();
    };
    document.getElementById('g-mail-q').oninput = function (e) { query = e.target.value || ''; render(); };
    document.getElementById('g-mail-new').onclick = function () { composing = true; openId = null; render(); };
    document.getElementById('g-mail-tabs').onclick = function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      filter = b.getAttribute('data-f') || 'inbox';
      composing = false;
      openId = null;
      render();
    };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    wireOld();
    paintDot();
  }
  function wireOld() {
    var old = document.getElementById('btn-mailbox');
    if (old) {
      old.onclick = function (e) { e.preventDefault(); toggle(true); };
      var floating = document.getElementById('g-mail-btn');
      if (floating) floating.style.display = 'none';
    }
    var oldBox = document.getElementById('mail-overlay');
    if (oldBox) oldBox.classList.remove('active');
  }
  function setOpen(on) {
    var panel = document.getElementById('g-mail-panel');
    var back = document.getElementById('g-mail-back');
    if (panel) panel.classList.toggle('open', !!on);
    if (back) back.classList.toggle('open', !!on);
    var old = document.getElementById('mail-overlay');
    if (old) old.classList.remove('active');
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
  function sendTo(to, title, body, extra) {
    to = String(to || '').replace(/^@/, '').trim();
    title = String(title || '').trim();
    body = String(body || '').trim();
    if (!to || !title || !body) return 'Fill in who it is for, a subject, and a message.';
    if (to.toLowerCase() === user().toLowerCase()) return 'That is your own mailbox.';
    if (typeof pushMail !== 'function') return 'Mail is not ready.';
    var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
    pushMail(to, Object.assign({
      title: title, body: body, type: 'direct', from: user(),
      orgId: org && org.id, orgName: org && org.name
    }, extra || {}));
    pushMail(user(), {
      title: title, body: body, type: 'sent', folder: 'sent', read: true, to: to,
      orgName: org && org.name
    });
    return '';
  }
  function render() {
    wireOld();
    var rows = shown();
    var unread = list().filter(function (m) { return !m.read && m.type !== 'sent'; }).length;
    var sub = document.getElementById('g-mail-sub');
    if (sub) sub.textContent = unread ? unread + ' unread' : 'Up to date';
    document.querySelectorAll('#g-mail-tabs button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-f') === filter);
    });
    var box = document.getElementById('g-mail-list');
    var view = document.getElementById('g-mail-view');
    if (!box || !view) return;
    if (composing) {
      box.innerHTML = '<p class="g-mail-empty">New message</p>';
      view.innerHTML = '<h3>New message</h3><form class="g-mail-compose" id="g-mail-form">' +
        '<input id="g-mail-to" placeholder="Username" autocomplete="off">' +
        '<input id="g-mail-subject" placeholder="Subject" autocomplete="off">' +
        '<textarea id="g-mail-body" rows="6" placeholder="Write the message"></textarea>' +
        '<div class="g-mail-view-actions"><button type="submit" class="btn btn-primary">Send</button></div>' +
        '<p id="g-mail-err" class="g-mail-empty"></p></form>';
      document.getElementById('g-mail-form').onsubmit = function (e) {
        e.preventDefault();
        var err = sendTo(
          document.getElementById('g-mail-to').value,
          document.getElementById('g-mail-subject').value,
          document.getElementById('g-mail-body').value
        );
        var el = document.getElementById('g-mail-err');
        if (err) { if (el) el.textContent = err; return; }
        composing = false;
        filter = 'sent';
        render();
      };
      paintDot();
      return;
    }
    if (!rows.length) {
      box.innerHTML = '<p class="g-mail-empty">' + (query ? 'No messages match that.' : 'Nothing in ' + filter + '.') + '</p>';
      view.innerHTML = '<p class="g-mail-empty">Notices, appeals, support replies, and messages you send show up here.</p>';
      paintDot();
      return;
    }
    if (!openId || !rows.some(function (m) { return String(m.id) === String(openId); })) openId = rows[0].id;
    box.innerHTML = rows.map(function (m) {
      var on = String(m.id) === String(openId) ? ' on' : '';
      var who = m.type === 'sent' ? ('To @' + (m.to || '?')) : (m.from ? ('From @' + m.from) : (m.orgName || kind(m.type)));
      return '<button type="button" class="g-mail-row' + on + (m.read ? '' : ' unread') + '" data-id="' + esc(m.id) + '">' +
        '<span class="g-mail-kind">' + esc(kind(m.type)) + '</span><strong>' + esc(m.title || 'Message') + '</strong>' +
        '<span class="who">' + esc(who) + '</span><em>' + esc(when(m.at)) + '</em></button>';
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
    var who = cur.type === 'sent' ? ('To @' + (cur.to || '')) : (cur.from ? ('From @' + cur.from) : '');
    view.innerHTML =
      '<div class="g-mail-view-top"><span class="g-mail-kind">' + esc(kind(cur.type)) + (cur.orgName ? ' · ' + esc(cur.orgName) : '') + '</span><em>' + esc(when(cur.at)) + '</em></div>' +
      '<h3>' + esc(cur.title || 'Message') + '</h3>' +
      (who ? '<p class="who" style="margin-bottom:.6rem">' + esc(who) + '</p>' : '') +
      '<p>' + esc(cur.body || '').replace(/\n/g, '<br>') + '</p>' +
      (cur.type === 'sent' ? '' :
        '<form class="g-mail-reply" id="g-mail-reply"><textarea id="g-mail-reply-body" rows="4" placeholder="' + (cur.from ? 'Reply to @' + esc(cur.from) : 'Reply. Add their username if this was not from a person.') + '"></textarea>' +
        (cur.from ? '' : '<input id="g-mail-reply-to" placeholder="Their username">') +
        '<div class="g-mail-view-actions"><button type="submit">Send reply</button><button type="button" id="g-mail-del">Delete</button></div><p id="g-mail-err" class="g-mail-empty"></p></form>');
    var form = document.getElementById('g-mail-reply');
    if (form) form.onsubmit = function (e) {
      e.preventDefault();
      var to = cur.from || (document.getElementById('g-mail-reply-to') && document.getElementById('g-mail-reply-to').value);
      var err = sendTo(to, 'Re: ' + (cur.title || 'Message'), document.getElementById('g-mail-reply-body').value, { replyTo: cur.id });
      var el = document.getElementById('g-mail-err');
      if (err) { if (el) el.textContent = err; return; }
      filter = 'sent';
      composing = false;
      openId = null;
      render();
    };
    var del = document.getElementById('g-mail-del');
    if (del) del.onclick = function () {
      if (typeof deleteMail === 'function') deleteMail(user(), cur.id);
      openId = null;
      render();
    };
    if (cur.type === 'sent') {
      view.insertAdjacentHTML('beforeend', '<div class="g-mail-view-actions"><button type="button" id="g-mail-del">Delete</button></div>');
      var del2 = document.getElementById('g-mail-del');
      if (del2) del2.onclick = function () {
        if (typeof deleteMail === 'function') deleteMail(user(), cur.id);
        openId = null;
        render();
      };
    }
    paintDot();
  }

  window.openMailbox = function () { toggle(true); };
  window.GuildoraMail = { open: function () { toggle(true); }, close: close, refresh: function () { paintDot(); var p = document.getElementById('g-mail-panel'); if (p && p.classList.contains('open')) render(); } };
  function start() {
    if (!user()) return;
    ensure();
    paintDot();
    wireOld();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  setTimeout(start, 400);
  setTimeout(wireOld, 1200);
  setInterval(function () { if (user()) { ensure(); paintDot(); } }, 4000);
})();
