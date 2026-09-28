/* Guildora UI helpers: custom dialogs + wall permissions */
(function (w) {
  function ensureOverlayStyles() {
    if (document.getElementById('guildora-ui-styles')) return;
    var s = document.createElement('style');
    s.id = 'guildora-ui-styles';
    s.textContent = '.overlay{position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:200;display:none;align-items:center;justify-content:center;padding:1rem}'
      + '.overlay.active{display:flex}'
      + '.overlay .modal{background:#12141c;border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:1.25rem;width:100%;max-width:400px;color:#eef0f6}'
      + '.overlay .modal h2{margin:0 0 .35rem;font-size:1.15rem}'
      + '.modal-actions{display:flex;gap:.5rem;justify-content:flex-end;margin-top:.5rem}';
    document.head.appendChild(s);
  }

  w.guildoraAlert = w.guildoraAlert || function (message, title) {
    ensureOverlayStyles();
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.className = 'overlay active';
      ov.innerHTML = '<div class="modal"><h2>' + (title || 'Guildora') + '</h2><p style="margin:.75rem 0 1.1rem;color:#9aa3b5">' + (message || '') + '</p><div class="modal-actions"><button class="btn btn-primary" type="button">OK</button></div></div>';
      document.body.appendChild(ov);
      ov.querySelector('button').onclick = function () { ov.remove(); resolve(); };
      ov.addEventListener('click', function (e) { if (e.target === ov) { ov.remove(); resolve(); } });
    });
  };

  w.guildoraConfirm = w.guildoraConfirm || function (message, title) {
    ensureOverlayStyles();
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.className = 'overlay active';
      ov.innerHTML = '<div class="modal"><h2>' + (title || 'Confirm') + '</h2><p style="margin:.75rem 0 1.1rem;color:#9aa3b5">' + (message || '') + '</p><div class="modal-actions"><button class="btn btn-ghost" type="button" data-no>Cancel</button><button class="btn btn-primary" type="button" data-yes>Confirm</button></div></div>';
      document.body.appendChild(ov);
      ov.querySelector('[data-no]').onclick = function () { ov.remove(); resolve(false); };
      ov.querySelector('[data-yes]').onclick = function () { ov.remove(); resolve(true); };
    });
  };

  w.guildoraPrompt = function (message, title, defaultValue) {
    ensureOverlayStyles();
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.className = 'overlay active';
      ov.innerHTML = '<div class="modal"><h2>' + (title || 'Guildora') + '</h2>'
        + '<p style="margin:.5rem 0 .65rem;color:#9aa3b5">' + (message || '') + '</p>'
        + '<input type="text" id="guildora-prompt-input" style="width:100%;box-sizing:border-box;padding:.65rem .85rem;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:#0c0e16;color:#eef0f6;font-family:inherit;margin-bottom:1rem">'
        + '<div class="modal-actions"><button class="btn btn-ghost" type="button" data-no>Cancel</button><button class="btn btn-primary" type="button" data-yes>OK</button></div></div>';
      document.body.appendChild(ov);
      var inp = ov.querySelector('#guildora-prompt-input');
      inp.value = defaultValue != null ? String(defaultValue) : '';
      setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) {} }, 40);
      function done(v) { ov.remove(); resolve(v); }
      ov.querySelector('[data-no]').onclick = function () { done(null); };
      ov.querySelector('[data-yes]').onclick = function () { done(inp.value); };
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') done(inp.value);
        if (e.key === 'Escape') done(null);
      });
    });
  };

  if (!w.__guildoraDialogHook) {
    w.__guildoraDialogHook = true;
    var _alert = w.alert;
    w.alert = function (msg) {
      if (typeof w.guildoraAlert === 'function') {
        w.guildoraAlert(String(msg == null ? '' : msg), 'Guildora');
        return;
      }
      return _alert(msg);
    };
  }

  w.getWallPerms = function (org) {
    var p = (org && org.wallPerms) || {};
    return {
      post: p.post !== false,
      reply: p.reply !== false,
      editOwn: p.editOwn !== false,
      deleteOwn: p.deleteOwn !== false,
      ranksDeleteAny: Array.isArray(p.ranksDeleteAny) ? p.ranksDeleteAny : ['Owner', 'Admin'],
      ranksAnnounce: Array.isArray(p.ranksAnnounce) ? p.ranksAnnounce : ['Owner', 'Admin'],
      ranksCreateThread: Array.isArray(p.ranksCreateThread) ? p.ranksCreateThread : ['Owner', 'Admin', 'Moderator']
    };
  };

  w.wallRoleCan = function (org, username, action) {
    var role = 'Member';
    try {
      if (typeof getOrgMemberRole === 'function') role = getOrgMemberRole(org, username) || 'Member';
      if (org && (org.ownerUsername || org.owner) && String(org.ownerUsername || org.owner).toLowerCase() === String(username).toLowerCase()) role = 'Owner';
    } catch (e) {}
    var perms = w.getWallPerms(org);
    var r = String(role || '').toLowerCase();
    function inList(list) {
      return (list || []).some(function (x) { return String(x).toLowerCase() === r || String(x).toLowerCase() === 'owner'; });
    }
    if (r === 'owner') return true;
    if (action === 'deleteAny') return inList(perms.ranksDeleteAny);
    if (action === 'announce') return inList(perms.ranksAnnounce);
    if (action === 'createThread') return inList(perms.ranksCreateThread);
    if (action === 'post') return perms.post !== false;
    if (action === 'reply') return perms.reply !== false;
    if (action === 'editOwn') return perms.editOwn !== false;
    if (action === 'deleteOwn') return perms.deleteOwn !== false;
    return false;
  };
})(window);

/* Inject Wall permissions panel on Settings page */
(function initWallSettingsPanel() {
  function run() {
    if (!/org-settings\.html$/i.test(location.pathname.split('/').pop() || '')) return;
    if (document.getElementById('wall-perms')) return;
    var panel = document.getElementById('panel-permissions') || document.querySelector('.set-panel') || document.querySelector('.main');
    if (!panel) return;
    var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
    if (!org) return;
    var box = document.createElement('div');
    box.id = 'wall-perms';
    box.className = 'set-card panel-card';
    box.style.marginBottom = '1rem';
    box.innerHTML = '<h2 style="margin:0 0 0.35rem;font-size:1.05rem">Wall permissions</h2>'
      + '<p style="margin:0 0 0.85rem;color:#9aa3b5;font-size:0.88rem">Control who can post, reply, announce, and delete on the Group Wall.</p>'
      + '<div style="display:grid;gap:0.5rem;margin-bottom:0.75rem">'
      + '<label style="display:flex;gap:0.4rem;align-items:center"><input type="checkbox" id="wp-post" checked> Members can post</label>'
      + '<label style="display:flex;gap:0.4rem;align-items:center"><input type="checkbox" id="wp-reply" checked> Members can reply</label>'
      + '<label style="display:flex;gap:0.4rem;align-items:center"><input type="checkbox" id="wp-edit" checked> Edit own posts</label>'
      + '<label style="display:flex;gap:0.4rem;align-items:center"><input type="checkbox" id="wp-delown" checked> Delete own posts</label></div>'
      + '<label style="font-size:0.8rem;color:#9aa3b5">Ranks that can delete any post</label>'
      + '<input id="wp-ranks-del" style="width:100%;margin:0.25rem 0 0.55rem;padding:0.5rem 0.75rem;box-sizing:border-box" value="Owner, Admin">'
      + '<label style="font-size:0.8rem;color:#9aa3b5">Ranks that can send announcements</label>'
      + '<input id="wp-ranks-ann" style="width:100%;margin:0.25rem 0 0.55rem;padding:0.5rem 0.75rem;box-sizing:border-box" value="Owner, Admin">'
      + '<label style="font-size:0.8rem;color:#9aa3b5">Ranks that can create threads</label>'
      + '<input id="wp-ranks-thread" style="width:100%;margin:0.25rem 0 0.75rem;padding:0.5rem 0.75rem;box-sizing:border-box" value="Owner, Admin, Moderator">'
      + '<button type="button" class="btn btn-primary" id="wp-save">Save wall permissions</button>';
    panel.insertBefore(box, panel.firstChild);
    var wp = org.wallPerms || {};
    function setC(id, key, def) {
      var el = document.getElementById(id);
      if (el) el.checked = wp[key] !== false && (wp[key] !== undefined ? !!wp[key] : def);
    }
    setC('wp-post', 'post', true);
    setC('wp-reply', 'reply', true);
    setC('wp-edit', 'editOwn', true);
    setC('wp-delown', 'deleteOwn', true);
    function setL(id, key, fb) {
      var el = document.getElementById(id);
      if (!el) return;
      var arr = wp[key] || fb;
      el.value = Array.isArray(arr) ? arr.join(', ') : String(arr || '');
    }
    setL('wp-ranks-del', 'ranksDeleteAny', ['Owner', 'Admin']);
    setL('wp-ranks-ann', 'ranksAnnounce', ['Owner', 'Admin']);
    setL('wp-ranks-thread', 'ranksCreateThread', ['Owner', 'Admin', 'Moderator']);
    document.getElementById('wp-save').onclick = async function () {
      function ranks(id) {
        return (document.getElementById(id).value || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      }
      var wallPerms = {
        post: document.getElementById('wp-post').checked,
        reply: document.getElementById('wp-reply').checked,
        editOwn: document.getElementById('wp-edit').checked,
        deleteOwn: document.getElementById('wp-delown').checked,
        ranksDeleteAny: ranks('wp-ranks-del'),
        ranksAnnounce: ranks('wp-ranks-ann'),
        ranksCreateThread: ranks('wp-ranks-thread')
      };
      org.wallPerms = wallPerms;
      if (typeof updateOrg === 'function') await updateOrg(org.id, { wallPerms: wallPerms });
      if (typeof setCurrentOrg === 'function') setCurrentOrg(org);
      if (typeof guildoraAlert === 'function') guildoraAlert('Wall permissions saved.', 'Settings');
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(run, 200); });
  else setTimeout(run, 200);
  setTimeout(run, 600);
})();
