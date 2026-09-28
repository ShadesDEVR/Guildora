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
