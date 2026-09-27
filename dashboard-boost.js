/* Extra dashboard helpers: Roblox groups strip */
(function () {
  function whenReady(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }
  whenReady(function () {
    if (typeof getUser !== 'function' || !getUser()) return;
    var user = getUser();

    function ensureGroupsSection() {
      if (document.getElementById('groups-section')) return;
      var main = document.querySelector('main.main');
      if (!main) return;
      var wrap = document.createElement('div');
      wrap.id = 'groups-section';
      wrap.style.cssText = 'display:none;margin-top:1.75rem';
      wrap.innerHTML =
        '<h2 style="font-size:1.05rem;font-weight:650;margin-bottom:0.35rem">Your Roblox groups</h2>' +
        '<p class="text-muted" style="font-size:0.82rem;margin-bottom:0.85rem">From your Roblox account. Own a group? Create a Guildora org for it.</p>' +
        '<div id="groups-list"></div>';
      main.appendChild(wrap);
      if (!document.getElementById('sync-status')) {
        var st = document.createElement('p');
        st.id = 'sync-status';
        st.className = 'text-muted';
        st.style.cssText = 'font-size:0.85rem;margin-bottom:0.75rem';
        st.textContent = 'Loading your communities\u2026';
        var list = document.getElementById('orgs-list');
        if (list && list.parentNode) list.parentNode.insertBefore(st, list);
      }
    }

    window.renderRobloxGroups = function renderRobloxGroups() {
      ensureGroupsSection();
      var section = document.getElementById('groups-section');
      var box = document.getElementById('groups-list');
      if (!section || !box) return;
      var ids = [];
      try { ids = (getMyGroupIds() || []).map(String).filter(Boolean); } catch (e) {}
      if (!ids.length) { section.style.display = 'none'; return; }
      section.style.display = 'block';
      var orgGids = {};
      try {
        orgsForUser(user).forEach(function (o) {
          var g = String(o.groupId || '').replace(/\D/g, '');
          if (g) orgGids[g] = o;
        });
      } catch (e) {}
      box.innerHTML = ids.slice(0, 40).map(function (gid) {
        var linked = orgGids[gid];
        var right = linked
          ? '<button type="button" class="btn btn-ghost" style="padding:0.35rem 0.75rem;font-size:0.8rem" data-open="' + linked.id + '">Open</button>'
          : '<button type="button" class="btn btn-primary" style="padding:0.35rem 0.75rem;font-size:0.8rem" data-create-gid="' + gid + '">Create org</button>';
        return (
          '<div class="org-card" style="cursor:default;justify-content:space-between">' +
          '<div style="min-width:0"><div style="font-weight:650">Group ' + gid +
          (linked ? ' \u00b7 linked' : '') + '</div>' +
          '<div class="text-muted" style="font-size:0.78rem;margin-top:0.2rem">' +
          (linked ? (linked.name || 'Organization') : 'No Guildora org yet') +
          '</div></div>' + right + '</div>'
        );
      }).join('');
      box.querySelectorAll('[data-open]').forEach(function (btn) {
        btn.onclick = function () {
          if (typeof openOrg === 'function') openOrg(btn.getAttribute('data-open'));
          else {
            setCurrentOrgId(btn.getAttribute('data-open'));
            location.href = 'org-home.html';
          }
        };
      });
      box.querySelectorAll('[data-create-gid]').forEach(function (btn) {
        btn.onclick = function () {
          var gid = btn.getAttribute('data-create-gid');
          if (typeof openCreate === 'function') {
            openCreate();
            setTimeout(function () {
              var gi = document.getElementById('group-id');
              if (gi) gi.value = gid;
            }, 50);
          }
        };
      });
      var st = document.getElementById('sync-status');
      var orgs = [];
      try { orgs = orgsForUser(user) || []; } catch (e) {}
      if (st && !orgs.length) {
        st.textContent = ids.length + ' Roblox group' + (ids.length === 1 ? '' : 's') + ' found \u00b7 no Guildora orgs yet';
      }
    };

    ensureGroupsSection();
    if (typeof apiSyncOrgsFromServer === 'function') {
      apiSyncOrgsFromServer(user).then(function () {
        try { if (typeof renderOrgs === 'function') renderOrgs(); } catch (e) {}
        try { renderRobloxGroups(); } catch (e) {}
      }).catch(function () {
        try { renderRobloxGroups(); } catch (e) {}
      });
    } else {
      setTimeout(function () { try { renderRobloxGroups(); } catch (e) {} }, 400);
    }
    setTimeout(function () { try { renderRobloxGroups(); } catch (e) {} }, 800);
    setTimeout(function () { try { renderRobloxGroups(); } catch (e) {} }, 2000);
  });
})();
