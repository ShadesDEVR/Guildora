(function () {
  requireAuth();
  var org = getCurrentOrg();
  if (!org) { location.href = '/orgs'; return; }
  if (typeof applySideNavPermissions === 'function') applySideNavPermissions(org);
  if (typeof fixActiveSideNav === 'function') fixActiveSideNav();
  if (typeof enforceOrgTabAccess === 'function') enforceOrgTabAccess(org, 'ranks');

  var profile = getUserProfile() || {};
  var nameEl = document.getElementById('user-name');
  if (nameEl) nameEl.textContent = profile.displayName || getUser() || 'User';
  var av = document.getElementById('user-avatar');
  if (av) {
    if (profile.avatarUrl) { av.style.backgroundImage = 'url(' + profile.avatarUrl + ')'; av.textContent = ''; }
    else av.textContent = (getUser() || '?').charAt(0).toUpperCase();
  }

  var canEdit = typeof hasPerm === 'function'
    ? (hasPerm(org, getUser(), 'action_manage_binds') || hasPerm(org, getUser(), 'action_rank'))
    : true;
  var canRank = typeof hasPerm === 'function' ? hasPerm(org, getUser(), 'action_rank') : canEdit;

  var roles = typeof loadOrgRoles === 'function' ? loadOrgRoles(org.id) : [];
  var selectedRoleId = (roles[0] && roles[0].id) || 'owner';
  var binds = typeof loadRankBinds === 'function' ? loadRankBinds(org.id) : [];
  var plan = typeof getEffectiveOrgPlan === 'function' ? getEffectiveOrgPlan(org) : (org.plan || 'Free');
  var bindLimit = plan === 'Ultimate' ? 500 : ((plan === 'Guild+' || plan === 'Plus') ? 244 : (plan === 'Pro' || plan === 'Premium' ? 40 : 15));
  var lim = document.getElementById('bind-limit');
  if (lim) lim.textContent = String(bindLimit);

  document.querySelectorAll('#main-tabs button').forEach(function (btn) {
    btn.onclick = function () {
      document.querySelectorAll('#main-tabs button').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      var t = btn.getAttribute('data-tab');
      document.getElementById('tab-roles').style.display = t === 'roles' ? '' : 'none';
      document.getElementById('tab-binds').style.display = t === 'binds' ? '' : 'none';
      document.getElementById('tab-rank').style.display = t === 'rank' ? '' : 'none';
    };
  });

  function paintRoleList() {
    var box = document.getElementById('role-list');
    if (!box) return;
    box.innerHTML = '';
    roles.forEach(function (r) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'rp-role' + (r.id === selectedRoleId ? ' active' : '');
      b.innerHTML = '<span class="rp-dot" style="background:' + (r.color || '#94a3b8') + '"></span><span>' + (r.name || r.id) + '</span>';
      b.onclick = function () { selectedRoleId = r.id; paintRoleList(); paintRoleEditor(); };
      box.appendChild(b);
    });
  }

  function paintRoleEditor() {
    var role = roles.find(function (r) { return r.id === selectedRoleId; }) || roles[0];
    if (!role) return;
    document.getElementById('role-title').textContent = role.name || role.id;
    document.getElementById('role-sub').textContent = role.locked
      ? 'Built-in role. Owner always has every permission.'
      : 'Toggle permissions, then Save.';
    var list = document.getElementById('perm-list');
    list.innerHTML = '';
    var keys = (typeof GUILDORA_PERM_KEYS !== 'undefined') ? GUILDORA_PERM_KEYS : [];
    var lastGroup = '';
    keys.forEach(function (p) {
      if (p.group !== lastGroup) {
        lastGroup = p.group;
        var h = document.createElement('div');
        h.className = 'perm-group-title';
        h.textContent = p.group;
        list.appendChild(h);
      }
      var row = document.createElement('div');
      row.className = 'perm-row';
      var on = (role.perms || []).indexOf(p.id) >= 0 || role.id === 'owner';
      var disabled = role.id === 'owner' || !canEdit;
      row.innerHTML = '<div><strong style="font-size:0.9rem">' + p.label + '</strong></div>' +
        '<label class="switch"><input type="checkbox" data-perm="' + p.id + '"' +
        (on ? ' checked' : '') + (disabled ? ' disabled' : '') + '><span class="slider"></span></label>';
      list.appendChild(row);
    });
    var del = document.getElementById('btn-delete-role');
    if (del) del.style.display = (!role.locked && canEdit) ? '' : 'none';
  }

  document.getElementById('btn-save-role').onclick = function () {
    if (!canEdit) return guildoraAlert('Need Edit rank binds & roles permission.', 'Permissions');
    var role = roles.find(function (r) { return r.id === selectedRoleId; });
    if (!role || role.id === 'owner') return guildoraAlert('Owner always has all permissions.', 'Roles');
    var perms = [];
    document.querySelectorAll('#perm-list input[data-perm]').forEach(function (inp) {
      if (inp.checked) perms.push(inp.getAttribute('data-perm'));
    });
    role.perms = perms;
    if (typeof saveOrgRoles === 'function') saveOrgRoles(org.id, roles);
    guildoraAlert('Saved ' + role.name, 'Roles');
  };

  document.getElementById('btn-add-role').onclick = function () {
    if (!canEdit) return guildoraAlert('No permission.', 'Roles');
    (async function () {
      var name = typeof guildoraPrompt === 'function'
        ? await guildoraPrompt('New role name (e.g. Senior Moderator)', 'Add role', '')
        : null;
      if (!name || !String(name).trim()) return;
      var id = 'custom_' + Date.now();
      roles.push({
        id: id, name: String(name).trim(), locked: false, color: '#38bdf8',
        perms: ['view_home', 'view_activity', 'view_sessions', 'view_history', 'view_rules', 'view_ranks']
      });
      selectedRoleId = id;
      if (typeof saveOrgRoles === 'function') saveOrgRoles(org.id, roles);
      paintRoleList();
      if (typeof paintRoleEditor === 'function') paintRoleEditor();
    })();
  };

  document.getElementById('btn-delete-role').onclick = function () {
    if (!canEdit) return;
    var role = roles.find(function (r) { return r.id === selectedRoleId; });
    if (!role || role.locked) return;
    (async function () {
      var ok = typeof guildoraConfirm === 'function'
        ? await guildoraConfirm('Delete role "' + role.name + '"?', 'Delete role')
        : true;
      if (!ok) return;
      roles = roles.filter(function (r) { return r.id !== role.id; });
      selectedRoleId = roles[0] ? roles[0].id : 'member';
      if (typeof saveOrgRoles === 'function') saveOrgRoles(org.id, roles);
      paintRoleList(); paintRoleEditor(); fillBindRoleSelect();
    })();
  };

  function fillBindRoleSelect() {
    var sel = document.getElementById('bind-role');
    if (!sel) return;
    sel.innerHTML = roles.map(function (r) {
      return '<option value="' + r.id + '">' + (r.name || r.id) + '</option>';
    }).join('');
  }

  function paintBinds() {
    var box = document.getElementById('bind-list');
    if (!box) return;
    if (!binds.length) {
      box.innerHTML = '<p class="text-muted" style="font-size:0.88rem">No binds yet. Add a Roblox rank # and map it to a role.</p>';
      return;
    }
    var sorted = binds.slice().sort(function (a, b) { return Number(b.rank) - Number(a.rank); });
    box.innerHTML = sorted.map(function (b) {
      var role = roles.find(function (r) { return r.id === b.role; });
      return '<div class="bind-row"><div style="font-weight:700">#' + b.rank + '</div><div>' + (b.name || ' - ') +
        '</div><div style="color:#94a3b8">' + ((role && role.name) || b.role) + '</div>' +
        (canEdit ? '<button type="button" class="btn btn-ghost bind-del" data-rank="' + b.rank +
          '" style="padding:0.25rem 0.4rem;color:#f87171">×</button>' : '<span></span>') + '</div>';
    }).join('');
    box.querySelectorAll('.bind-del').forEach(function (btn) {
      btn.onclick = function () {
        var rank = Number(btn.getAttribute('data-rank'));
        binds = binds.filter(function (b) { return Number(b.rank) !== rank; });
        paintBinds();
      };
    });
  }

  document.getElementById('bind-add').onclick = function () {
    if (!canEdit) return guildoraAlert('No permission.', 'Binds');
    if (binds.length >= bindLimit) return guildoraAlert('Limit ' + bindLimit + ' binds on your plan.', 'Binds');
    var rank = Number(document.getElementById('bind-rank').value);
    var name = (document.getElementById('bind-name').value || '').trim();
    var role = document.getElementById('bind-role').value;
    if (isNaN(rank) || rank < 0 || rank > 255) return guildoraAlert('Rank must be 0–255.', 'Binds');
    binds = binds.filter(function (b) { return Number(b.rank) !== rank; });
    binds.push({ rank: rank, name: name || ('Rank ' + rank), role: role });
    document.getElementById('bind-rank').value = '';
    document.getElementById('bind-name').value = '';
    paintBinds();
  };

  document.getElementById('bind-save').onclick = async function () {
    if (!canEdit) return guildoraAlert('No permission.', 'Binds');
    if (typeof saveRankBinds === 'function') await saveRankBinds(org.id, binds);
    guildoraAlert('Rank binds saved.', 'Binds');
  };

  var q = document.getElementById('rank-q');
  var rbox = document.getElementById('rank-box');

  async function lookup(name) {
    name = String(name || '').trim().replace(/^@/, '');
    if (!name) {
      rbox.innerHTML = 'Type a username to rank them';
      rbox.className = 'text-muted';
      rbox.style.textAlign = 'center';
      return;
    }
    rbox.style.textAlign = 'left';
    rbox.innerHTML = '<p class="text-muted">Looking up…</p>';
    var username = name, display = name, avatar = null;
    try {
      if (typeof api === 'function') {
        var data = await api('/profile/' + encodeURIComponent(name));
        if (data && data.profile) {
          username = data.profile.username || name;
          display = data.profile.displayName || username;
          avatar = data.profile.avatarUrl || null;
        }
      }
    } catch (e) {}
    var avStyle = avatar ? 'background-image:url(' + avatar + ')' : '';
    var actions = '';
    if (canRank) {
      var roleOpts = roles.filter(function (r) { return r.id !== 'owner'; }).map(function (r) {
        return '<option value="' + String(r.name || r.id).replace(/"/g, '') + '">' + (r.name || r.id) + '</option>';
      }).join('');
      actions = '<div style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-top:0.5rem">' +
        '<select id="rank-to-select" style="flex:1;min-width:140px"><option value="">Choose role…</option>' + roleOpts + '</select>' +
        '<input type="text" id="rank-to" placeholder="Exact Roblox role name" style="flex:1;min-width:140px">' +
        '</div><div style="margin-top:0.65rem"><button type="button" class="btn btn-primary" id="rank-go">Set rank</button></div>' +
        '<p class="text-muted" style="font-size:0.78rem;margin-top:0.5rem">Rank bot must be ON in Settings → Roblox Integration.</p>';
    } else {
      actions = '<p class="text-muted">You need the Rank members permission.</p>';
    }
    rbox.innerHTML = '<div class="rank-card"><div class="who"><div class="avatar" style="' + avStyle + '">' +
      (avatar ? '' : username.charAt(0).toUpperCase()) + '</div><div><div style="font-weight:700">' + display +
      '</div><div class="text-muted">@' + username + '</div></div></div>' + actions + '</div>';
    var go = document.getElementById('rank-go');
    if (go) {
      go.onclick = async function () {
        var role = (document.getElementById('rank-to') && document.getElementById('rank-to').value || '').trim();
        var sel = document.getElementById('rank-to-select');
        if (!role && sel && sel.value) role = sel.value.trim();
        if (!role) return guildoraAlert('Enter exact Roblox role name.', 'Ranking');
        try {
          if (typeof promoteInRoblox === 'function') {
            var res = await promoteInRoblox(org.id, username, role, 'Dashboard ranking');
            if (res && res.error) guildoraAlert('@' + username + ' → ' + role + ' queued. Note: ' + res.error, 'Ranking');
            else guildoraAlert('Rank request: @' + username + ' → ' + role, 'Ranking');
          } else guildoraAlert('promoteInRoblox missing', 'Ranking');
        } catch (e) {
          guildoraAlert('Failed: ' + (e.message || e), 'Ranking');
        }
      };
    }
  }

  var timer;
  if (q) {
    q.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { lookup(q.value); }, 400);
    });
    q.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); lookup(q.value); }
    });
  }

  paintRoleList();
  paintRoleEditor();
  fillBindRoleSelect();
  paintBinds();
})();
