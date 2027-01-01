/* ranks-sync.js  -  live Roblox ranks into promotable list; prune deleted */
(function (w) {
  function isPlaceholderRank(name) {
    var n = String(name || '').toLowerCase().trim();
    return n === 'guest';
  }
  function loadGroupRolesCache(orgId) {
    try {
      var raw = localStorage.getItem('guildora_group_roles_' + orgId);
      if (raw) return JSON.parse(raw) || [];
    } catch (e) {}
    return [];
  }
  function saveGroupRolesCache(orgId, roles) {
    roles = Array.isArray(roles) ? roles : [];
    localStorage.setItem('guildora_group_roles_' + orgId, JSON.stringify(roles));
    try {
      if (typeof orgStorePut === 'function') orgStorePut(orgId, 'group_roles', roles);
    } catch (e) {}
    return roles;
  }
  async function syncGroupRolesToPromotable(orgId) {
    if (!orgId) return { roles: [], added: [], binds: [] };
    var roles = [];
    try {
      if (typeof fetchGroupRoles === 'function') roles = await fetchGroupRoles(orgId) || [];
    } catch (e) {
      console.warn('syncGroupRoles', e);
      throw e;
    }
    roles = (roles || []).map(function (r) {
      return {
        id: String(r.id || r.roleId || ''),
        name: String(r.name || r.displayName || r.roleName || '').trim(),
        rank: r.rank != null ? Number(r.rank) : (r.rankNumber != null ? Number(r.rankNumber) : null),
        permissions: r.permissions || null
      };
    }).filter(function (r) { return r.name; });
    if (!roles.length) {
      throw new Error('Roblox did not return any ranks. Check the group ID, then try again.');
    }
    roles.sort(function (a, b) {
      var ra = a.rank != null && !isNaN(a.rank) ? a.rank : 999;
      var rb = b.rank != null && !isNaN(b.rank) ? b.rank : 999;
      return ra - rb;
    });
    saveGroupRolesCache(orgId, roles);
    var promotableRoles = roles.filter(function (r) { return !isPlaceholderRank(r.name); });
    if (!promotableRoles.length) promotableRoles = roles.slice();

    var binds = typeof loadRankBinds === 'function' ? (loadRankBinds(orgId) || []) : [];
    binds = binds.map(function (b) {
      if (typeof b === 'string') return { name: b, id: '', rank: null };
      return {
        id: String(b.id || ''),
        name: String(b.name || b.role || b.toRank || '').trim(),
        rank: b.rank != null ? Number(b.rank) : null,
        role: b.role || null,
        canRank: b.canRank
      };
    }).filter(function (b) { return b.name && !isPlaceholderRank(b.name); });

    var byName = {};
    binds.forEach(function (b) { byName[b.name.toLowerCase()] = b; });
    var added = [];
    promotableRoles.forEach(function (r) {
      var key = r.name.toLowerCase();
      if (!byName[key]) {
        var guess = typeof suggestGuildRoleFromRoblox === 'function' ? suggestGuildRoleFromRoblox(r) : { role: 'member', reason: '' };
        binds.push({ id: r.id, name: r.name, rank: r.rank, role: guess.role || 'member', roleSource: 'roblox', roleReason: guess.reason || '', permissions: r.permissions || null });
        byName[key] = binds[binds.length - 1];
        added.push(r.name);
      } else {
        if (r.id) byName[key].id = r.id;
        if (r.rank != null) byName[key].rank = r.rank;
        if (r.permissions) byName[key].permissions = r.permissions;
        if (!byName[key].roleLocked && byName[key].roleSource !== 'manual') {
          var again = typeof suggestGuildRoleFromRoblox === 'function' ? suggestGuildRoleFromRoblox(r) : null;
          if (again && again.role) {
            byName[key].role = again.role;
            byName[key].roleSource = 'roblox';
            byName[key].roleReason = again.reason || '';
          }
        }
      }
    });
    var liveKeys = {};
    promotableRoles.forEach(function (r) { liveKeys[r.name.toLowerCase()] = true; });
    binds = binds.filter(function (b) {
      return liveKeys[String(b.name || '').toLowerCase()];
    });
    binds.sort(function (a, b) {
      var ra = a.rank != null && !isNaN(a.rank) ? a.rank : 999;
      var rb = b.rank != null && !isNaN(b.rank) ? b.rank : 999;
      return ra - rb;
    });
    if (typeof saveRankBinds === 'function') await saveRankBinds(orgId, binds);
    else localStorage.setItem('guildora_rank_binds_' + orgId, JSON.stringify(binds));
    return { roles: roles, added: added, binds: binds };
  }
  function getPromotableRanks(orgId) {
    var binds = [];
    try {
      if (typeof loadRankBinds === 'function') binds = loadRankBinds(orgId) || [];
    } catch (e) {}
    if (binds && binds.length) {
      return binds.map(function (b) {
        if (typeof b === 'string') return b;
        return b.name || b.role || '';
      }).filter(function (n) { return n && !isPlaceholderRank(n); });
    }
    return loadGroupRolesCache(orgId).map(function (r) { return r.name; }).filter(function (n) { return n && !isPlaceholderRank(n); });
  }
  function fillRankSelect(selectEl, orgId, selected) {
    if (!selectEl) return;
    var ranks = getPromotableRanks(orgId);
    var cur = selected || selectEl.value || '';
    selectEl.innerHTML = '';
    var opt0 = document.createElement('option');
    opt0.value = '';
    opt0.textContent = ranks.length ? 'Select rank\u2026' : 'Sync ranks from Roblox first';
    selectEl.appendChild(opt0);
    ranks.forEach(function (name) {
      var o = document.createElement('option');
      o.value = name;
      o.textContent = name;
      if (cur && cur.toLowerCase() === name.toLowerCase()) o.selected = true;
      selectEl.appendChild(o);
    });
  }
  w.loadGroupRolesCache = loadGroupRolesCache;
  w.saveGroupRolesCache = saveGroupRolesCache;
  w.syncGroupRolesToPromotable = syncGroupRolesToPromotable;
  w.getPromotableRanks = getPromotableRanks;
  w.fillRankSelect = fillRankSelect;
})(window);
