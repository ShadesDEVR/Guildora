/* role-owner-fix.js — Owner is the org creator. Members stay members. */
(function () {
  function sanitizeRole(role, rankName) {
    var r = String(role || 'member').toLowerCase();
    var n = String(rankName || '').toLowerCase();
    if (r === 'owner') r = 'admin';
    if (/co[\s_-]?owner|coowner|vice.?owner|deputy.?owner/.test(n)) r = 'admin';
    if (/chair|board of|commissioner/.test(n) && r === 'owner') r = 'admin';
    if (r !== 'owner' && r !== 'admin' && r !== 'moderator' && r !== 'staff' && r !== 'member') r = 'member';
    return r;
  }

  window.resolveMemberRoleId = function (org, username) {
    var u = String(username || (typeof getUser === 'function' ? getUser() : '') || '').toLowerCase();
    if (!org || !u) return 'member';
    var trueOwner = String(org.ownerUsername || org.owner || '').toLowerCase();
    if (trueOwner && trueOwner === u) return 'owner';
    try {
      if (sessionStorage.getItem('guildora_anon_owner') === String(org.id) && typeof isPlatformAdmin === 'function' && isPlatformAdmin(u)) return 'owner';
    } catch (eAnon) {}

    var staff = org.staff || org.admins || [];
    if (Array.isArray(staff)) {
      for (var i = 0; i < staff.length; i++) {
        var s = staff[i];
        var n = typeof s === 'string' ? s : (s && (s.username || s.name));
        if (String(n || '').toLowerCase() === u) {
          if (typeof s === 'object' && s.role) return sanitizeRole(s.role, s.rankName || s.title);
          return 'admin';
        }
      }
    }
    try {
      var binds = typeof loadRankBinds === 'function' ? loadRankBinds(org.id) : [];
      var myRank = null;
      var myRankName = '';
      try {
        var rk = JSON.parse(localStorage.getItem('guildora_my_group_rank_' + org.id) || 'null');
        if (rk != null && rk !== '') myRank = Number(rk);
      } catch (e2) {}
      try { myRankName = localStorage.getItem('guildora_my_group_rank_name_' + org.id) || ''; } catch (e3) {}
      if (Array.isArray(binds) && binds.length && (myRank != null || myRankName)) {
        var best = null;
        var exact = null;
        binds.forEach(function (b) {
          if (myRankName && String(b.name || '').toLowerCase() === String(myRankName).toLowerCase()) exact = b;
          var br = Number(b.rank);
          if (myRank == null || isNaN(br) || br <= 0) return;
          if (myRank >= br && (!best || br > Number(best.rank))) best = b;
        });
        var pick = exact || best;
        if (pick && pick.role) {
          var nm = String(pick.name || myRankName || '').toLowerCase();
          if (nm === 'guest' || nm === 'member' || nm === 'fan') return 'member';
          return sanitizeRole(pick.role, pick.name || myRankName);
        }
      }
    } catch (e) {}
    try {
      var map = JSON.parse(localStorage.getItem('guildora_org_roles_' + org.id) || '{}');
      if (map[u]) return sanitizeRole(map[u]);
    } catch (e4) {}
    return 'member';
  };

  window.getOrgMemberRole = function (org, username) {
    return window.resolveMemberRoleId(org, username);
  };
})();
