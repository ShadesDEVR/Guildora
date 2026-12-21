/* ===== Guildora API (Cloudflare Worker) =====
 * Set your deployed worker URL here after `npx wrangler deploy`.
 * Leave empty to use localStorage only (offline demo).
 */
const GUILDORA_API = "https://guildora-api.adamjcocolin.workers.dev"; // Cloudflare Worker API

function apiEnabled() {
  return !!(GUILDORA_API && String(GUILDORA_API).trim());
}
function apiHeaders() {
  const h = { "Content-Type": "application/json" };
  const u = (typeof getUser === "function" ? getUser() : null) || localStorage.getItem("guildora_user");
  if (u) h["X-Guildora-User"] = u;
  return h;
}
async function api(path, opts) {


  if (!apiEnabled()) throw new Error("API disabled");
  const res = await fetch(String(GUILDORA_API).replace(/\/$/, "") + path, Object.assign({
    headers: apiHeaders(),
  }, opts || {}));
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error(data.error || ("HTTP " + res.status));
  return data;
}
async function apiSyncOrgsFromServer(username) {
  if (!apiEnabled()) return null;
  try {
    const data = await api("/orgs?user=" + encodeURIComponent(username || ""));
    if (Array.isArray(data.groupIds)) {
      setMyGroupIds(data.groupIds);
    }
    if (Array.isArray(data.orgs)) {
      const all = JSON.parse(localStorage.getItem("guildora_all_orgs") || "[]");
      const byId = {};
      all.forEach(function (o) { byId[String(o.id)] = o; });
      data.orgs.forEach(function (o) {
        var prev = byId[String(o.id)] || {};
        var mergedOrg = Object.assign({}, prev, o);
        if (typeof planRank === 'function' && planRank(prev.plan) > planRank(mergedOrg.plan) && (prev.planSource === 'gifted' || prev.planBilling === 'gifted')) {
          mergedOrg.plan = prev.plan;
          mergedOrg.planSource = 'gifted';
          mergedOrg.planBilling = prev.planBilling || 'gifted';
        }
        byId[String(o.id)] = mergedOrg;
        const gid = String(o.groupId || "").replace(/\D/g, "");
        if (gid) {
          const cur = getMyGroupIds();
          if (cur.indexOf(gid) < 0) {
            cur.push(gid);
            setMyGroupIds(cur);
          }
        }
      });
      const merged = Object.values(byId);
      try {
        const extra = await api('/orgs/platform/store/extra_orgs');
        const more = (extra && extra.value) || [];
        if (Array.isArray(more)) {
          more.forEach(function (o) {
            if (o && o.id) byId[String(o.id)] = Object.assign({}, byId[String(o.id)] || {}, o);
          });
        }
      } catch (e3) {}
      const merged2 = Object.values(byId);
      localStorage.setItem("guildora_all_orgs", JSON.stringify(merged2));
      return data.orgs;
    }
  } catch (e) {
    console.warn("Guildora API orgs sync failed", e);
  }
  return null;
}
async function apiCreateOrg(org) {
  if (!apiEnabled()) {
    throw new Error("API is not connected. Set GUILDORA_API in app.js.");
  }
  try {
    const data = await api("/orgs", { method: "POST", body: JSON.stringify(org) });
    if (!data || data.ok === false) {
      throw new Error((data && data.error) || "Create failed");
    }
    if (!data.org || !data.org.id) throw new Error("Create failed — no org returned");
    return data.org;
  } catch (e) {
    var msg = String((e && e.message) || e || '');
    var admin = typeof isPlatformAdmin === 'function' && isPlatformAdmin(getUser());
    if (admin && /owner|highest rank/i.test(msg)) {
      org = Object.assign({}, org, { id: 'p' + Date.now(), platformMade: true, createdAt: Date.now() });
      var existing = [];
      try {
        var cur = await api('/orgs/platform/store/extra_orgs');
        existing = (cur && cur.value) || [];
      } catch (e2) {}
      if (!Array.isArray(existing)) existing = [];
      existing = existing.filter(function (o) { return String(o.groupId) !== String(org.groupId); });
      existing.unshift(org);
      await api('/orgs/platform/store/extra_orgs', { method: 'PUT', body: JSON.stringify({ value: existing.slice(0, 200) }) });
      return org;
    }
    throw e;
  }
}
async function apiSaveOrgs(all) {
  localStorage.setItem("guildora_all_orgs", JSON.stringify(all));
  // full list push not exposed; patches happen per-org
}
async function apiPatchOrg(id, fields) {
  if (!apiEnabled()) return null;
  try {
    return await api("/orgs/" + encodeURIComponent(id), { method: "PATCH", body: JSON.stringify(fields) });
  } catch (e) {
    console.warn("apiPatchOrg", e);
    return null;
  }
}

async function orgStorePut(orgId, key, value) {
  if (!apiEnabled()) return false;
  try {
    await api('/orgs/' + encodeURIComponent(orgId) + '/store/' + encodeURIComponent(key), {
      method: 'PUT',
      body: JSON.stringify({ value: value }),
    });
    return true;
  } catch (e) {
    console.warn('orgStorePut', key, e);
    return false;
  }
}
async function orgStoreGet(orgId, key) {
  if (!apiEnabled()) return null;
  try {
    const data = await api('/orgs/' + encodeURIComponent(orgId) + '/store/' + encodeURIComponent(key));
    return data ? data.value : null;
  } catch (e) {
    return null;
  }
}
async function syncOrgBundle(orgId) {
  if (!apiEnabled() || !orgId) return null;
  try {
    const data = await api('/orgs/' + encodeURIComponent(orgId) + '/bundle');
    const b = (data && data.bundle) || {};
    if (Array.isArray(b.sessions)) {
      localStorage.setItem('guildora_sessions_' + orgId, JSON.stringify(b.sessions));
    }
    if (Array.isArray(b.modcalls)) {
      localStorage.setItem('guildora_modcalls_' + orgId, JSON.stringify(b.modcalls));
    }
    if (Array.isArray(b.servers)) {
      localStorage.setItem('guildora_servers_' + orgId, JSON.stringify(b.servers));
    }
    if (b.settings != null) {
      localStorage.setItem('guildora_org_settings_' + orgId, JSON.stringify(b.settings));
    }
    if (b.rankbinds != null) {
      localStorage.setItem('guildora_rank_binds_' + orgId, JSON.stringify(b.rankbinds));
    }
    if (b.rankbot != null) {
      localStorage.setItem('guildora_rankbot_' + orgId, JSON.stringify(b.rankbot));
      try {
        const st = JSON.parse(localStorage.getItem('guildora_org_settings_' + orgId) || '{}');
        st.rankBot = b.rankbot;
        localStorage.setItem('guildora_org_settings_' + orgId, JSON.stringify(st));
      } catch (e) {}
    }
    if (b.ranks != null) {
      localStorage.setItem('guildora_ranks_' + orgId, JSON.stringify(b.ranks));
    }
    if (b.rules != null) {
      localStorage.setItem('guildora_rules_' + orgId, JSON.stringify(b.rules));
    }
    if (b.activity != null) {
      localStorage.setItem('guildora_activity_' + orgId, JSON.stringify(b.activity));
    }
    if (b.history != null) {
      localStorage.setItem('guildora_history_' + orgId, JSON.stringify(b.history));
    }
    if (b.standing != null) {
      localStorage.setItem('guildora_standing_' + orgId, JSON.stringify(b.standing));
  orgStorePut(orgId, 'standing', JSON.parse(localStorage.getItem('guildora_standing_' + orgId) || '{}'));
    }
    if (b.cooldowns != null) {
      localStorage.setItem('guildora_cooldowns_' + orgId, JSON.stringify(b.cooldowns));
    }
    if (b.cd_settings != null) {
      localStorage.setItem('guildora_cd_settings_' + orgId, JSON.stringify(b.cd_settings));
    }
    return b;
  } catch (e) {
    console.warn('syncOrgBundle', e);
    return null;
  }
}

async function apiDeleteOrg(id) {
  if (!apiEnabled()) return false;
  try {
    await api("/orgs/" + encodeURIComponent(id), { method: "DELETE" });
    return true;
  } catch (e) {
    return false;
  }
}

/* Guildora core — static frontend, backend later */
const ADMINS = ['GSDobie', 'bixqen', 'gsdobie', 'Bixqen'];
const CREATE_LIMITS = { Free: 3, Pro: 5, Premium: 5, 'Guild+': 15, Plus: 15, Ultimate: 30 };
function normalizeOrgPlan(p) {
  if (!p || p === 'Free') return 'Free';
  if (p === 'Ultimate' || p === 'Guild Ultimate') return 'Ultimate';
  if (p === 'Plus' || p === 'Guild Plus' || p === 'Guild+') return 'Guild+';
  if (p === 'Pro' || p === 'Premium') return 'Premium';
  return String(p);
}
function getEffectiveOrgPlan(org, username) {
  if (!org) return 'Free';
  // Prefer account-level subscription for the owner
  if (typeof effectiveOrgPlan === 'function') {
    try {
      const p = effectiveOrgPlan(org, username || (typeof getUser === 'function' ? getUser() : null) || org.ownerUsername);
      if (p) return normalizeOrgPlan(p);
    } catch (e) {}
  }
  const p = org.plan || 'Free';
  return normalizeOrgPlan(p);
}
function orgHasPro(org, username) {
  const p = getEffectiveOrgPlan(org, username);
  return p === 'Premium' || p === 'Pro' || p === 'Guild+' || p === 'Plus' || p === 'Ultimate';
}
function orgHasGuildPlus(org, username) {
  const p = getEffectiveOrgPlan(org, username);
  return p === 'Guild+' || p === 'Plus' || p === 'Ultimate';
}
function orgHasUltimate(org, username) {
  return getEffectiveOrgPlan(org, username) === 'Ultimate';
}

const EMOJI_POOL = ['🌟','🔥','💎','🚀'];

function getUser() { return localStorage.getItem('guildora_user'); }

/* ── Org roles & tab permissions (defaults) ──
   owner  → everything
   admin  → everything except Settings
   member → view most tabs; no Modcalls, Settings, Ranking manage
*/

/* ===== Guildora Roles & Permissions (Hyra-style toggles + Bloxcord rank binds) ===== */
var GUILDORA_PERM_KEYS = [
  { id: 'view_wall', label: 'Wall', group: 'Channels' },
  { id: 'view_quotas', label: 'Quotas', group: 'Channels' },
  { id: 'view_notices', label: 'Notices', group: 'Channels' },
  { id: 'view_lookup', label: 'Lookup', group: 'Channels' },
  { id: 'view_profile', label: 'Profile', group: 'Channels' },
  { id: 'view_alliances', label: 'Alliances', group: 'Channels' },
  { id: 'view_badges', label: 'Badges', group: 'Channels' },
  { id: 'view_plans', label: 'Plans', group: 'Channels' },
  { id: 'view_staffhub', label: 'Staff Hub', group: 'Channels' },
  { id: 'view_home', label: 'Home', group: 'Channels' },
  { id: 'view_activity', label: 'Activity', group: 'Channels' },
  { id: 'view_leaderboard', label: 'Leaderboard', group: 'Channels' },
  { id: 'view_servers', label: 'Servers', group: 'Channels' },
  { id: 'view_sessions', label: 'Sessions', group: 'Channels' },
  { id: 'view_modcalls', label: 'Mod Calls', group: 'Channels' },
  { id: 'view_users', label: 'Staff', group: 'Channels' },
  { id: 'view_appeals', label: 'Appeals', group: 'Channels' },
  { id: 'view_history', label: 'History', group: 'Channels' },
  { id: 'view_rules', label: 'Rules', group: 'Channels' },
  { id: 'view_ranks', label: 'Ranking', group: 'Channels' },
  { id: 'view_settings', label: 'Settings', group: 'Channels' },
  { id: 'view_logbook', label: 'Logbook', group: 'Channels' },
  { id: 'view_easyhook', label: 'Hooks', group: 'Channels' },
  { id: 'view_youtube', label: 'Social', group: 'Channels' },
  { id: 'action_rank', label: 'Rank members', group: 'Permissions' },
  { id: 'action_ban', label: 'Ban / unban', group: 'Permissions' },
  { id: 'action_warn', label: 'Warn members', group: 'Permissions' },
  { id: 'action_host_session', label: 'Host sessions', group: 'Permissions' },
  { id: 'action_claim_modcall', label: 'Claim mod calls', group: 'Permissions' },
  { id: 'action_manage_appeals', label: 'Decide appeals', group: 'Permissions' },
  { id: 'action_manage_binds', label: 'Edit roles and channels', group: 'Permissions' },
  { id: 'action_manage_settings', label: 'Edit settings', group: 'Permissions' },
  { id: 'action_manage_rules', label: 'Edit rules', group: 'Permissions' },
  { id: 'action_logbook', label: 'Write in the logbook', group: 'Permissions' },
  { id: 'action_easy_hook', label: 'Send Easy Hook alerts', group: 'Permissions' },
  { id: 'action_youtube', label: 'Run Social tools', group: 'Permissions' }
];

function defaultRolePresets() {
  var all = GUILDORA_PERM_KEYS.map(function (p) { return p.id; });
  var member = [
    'view_home', 'view_wall', 'view_sessions', 'view_profile', 'view_notices'
  ];
  var admin = member.concat([
    'view_modcalls','view_users','view_appeals','view_ranks','view_badges','view_alliances','view_staffhub','view_easyhook','view_youtube',
    'action_rank','action_ban','action_warn','action_host_session','action_claim_modcall','action_manage_appeals','action_manage_rules','action_manage_binds','action_logbook','action_easy_hook','action_youtube'
  ]);
  return [
    { id: 'owner', name: 'Owner', locked: true, color: '#fbbf24', perms: all.slice() },
    { id: 'admin', name: 'Admin', locked: false, color: '#60a5fa', perms: admin },
    { id: 'moderator', name: 'Moderator', locked: false, color: '#a78bfa', perms: [
      'view_home','view_wall','view_activity','view_leaderboard','view_servers','view_sessions','view_modcalls','view_users','view_appeals','view_history','view_rules','view_ranks','view_notices','view_lookup','view_profile','view_logbook',
      'action_rank','action_warn','action_host_session','action_claim_modcall','action_manage_appeals','action_logbook'
    ]},
    { id: 'staff', name: 'Staff', locked: false, color: '#34d399', perms: [
      'view_home','view_wall','view_activity','view_leaderboard','view_servers','view_sessions','view_modcalls','view_notices','view_lookup','view_profile','view_history','view_rules','view_logbook',
      'action_claim_modcall','action_host_session','action_logbook'
    ] },
    { id: 'member', name: 'Member', locked: true, color: '#94a3b8', perms: member }
  ];
}

function loadOrgRoles(orgId) {
  try {
    var raw = localStorage.getItem('guildora_org_roles_def_' + orgId);
    if (raw) {
      var parsed = JSON.parse(raw);
      var roles = null;
      if (parsed && parsed.v && Array.isArray(parsed.roles)) roles = parsed.roles;
      else if (Array.isArray(parsed) && parsed.length) roles = parsed;
      if (roles) {
        var allIds = GUILDORA_PERM_KEYS.map(function (p) { return p.id; });
        var changed = false;
        var ver = (parsed && parsed.v) || 1;
        var fresh = ['view_logbook', 'view_easyhook', 'action_logbook', 'action_easy_hook', 'view_youtube', 'action_youtube'];
        var oldMember = ['view_activity','view_history','view_home','view_leaderboard','view_logbook','view_lookup','view_notices','view_profile','view_quotas','view_rules','view_servers','view_sessions','view_wall'].join(',');
        var presets = defaultRolePresets();
        roles.forEach(function (r) {
          if (!r || !r.perms) return;
          if (r.id === 'owner') {
            allIds.forEach(function (id) {
              if (r.perms.indexOf(id) < 0) { r.perms.push(id); changed = true; }
            });
          } else if (ver < 5) {
            var preset = null;
            for (var pi = 0; pi < presets.length; pi++) if (presets[pi].id === r.id) preset = presets[pi];
            if (!preset) return;
            fresh.forEach(function (id) {
              if (preset.perms.indexOf(id) >= 0 && r.perms.indexOf(id) < 0) { r.perms.push(id); changed = true; }
            });
          }
          if (r.id === 'member' && ver < 7) {
            r.perms = ['view_home', 'view_wall', 'view_sessions', 'view_profile', 'view_notices'];
            r.memberCustom = false;
            changed = true;
          }
        });
        if (ver < 7) changed = true;
        if (changed) saveOrgRoles(orgId, roles);
        return roles;
      }
    }
  } catch (e) {}
  return defaultRolePresets();
}

function saveOrgRoles(orgId, roles) {
  roles = Array.isArray(roles) ? roles : defaultRolePresets();
  localStorage.setItem('guildora_org_roles_def_' + orgId, JSON.stringify({ v: 7, roles: roles }));
  if (typeof orgStorePut === 'function') {
    try { orgStorePut(orgId, 'roles_def', roles); } catch (e) {}
  }
  return roles;
}

function roleById(orgId, roleId) {
  var roles = loadOrgRoles(orgId);
  for (var i = 0; i < roles.length; i++) {
    if (String(roles[i].id) === String(roleId)) return roles[i];
  }
  return roles[roles.length - 1] || defaultRolePresets()[4];
}

function resolveMemberRoleId(org, username) {
  var u = String(username || (typeof getUser === 'function' ? getUser() : '') || '').toLowerCase();
  if (!org || !u) return 'member';
  if ((org.ownerUsername || '').toLowerCase() === u) return 'owner';
  // manual staff list
  var staff = org.staff || org.admins || [];
  if (Array.isArray(staff)) {
    for (var i = 0; i < staff.length; i++) {
      var s = staff[i];
      var n = typeof s === 'string' ? s : (s && (s.username || s.name));
      if (String(n || '').toLowerCase() === u) {
        if (typeof s === 'object' && s.role) return s.role;
        return 'admin';
      }
    }
  }
  // rank binds: highest matching roblox rank wins
  try {
    var binds = typeof loadRankBinds === 'function' ? loadRankBinds(org.id) : [];
    var myRank = null;
    try {
      var rk = JSON.parse(localStorage.getItem('guildora_my_group_rank_' + org.id) || 'null');
      if (rk != null) myRank = Number(rk);
    } catch (e2) {}
    if (Array.isArray(binds) && binds.length) {
      var best = null;
      var exact = null;
      var myRankName = '';
      try { myRankName = localStorage.getItem('guildora_my_group_rank_name_' + org.id) || ''; } catch (eName) {}
      binds.forEach(function (b) {
        if (myRankName && String(b.name || '').toLowerCase() === String(myRankName).toLowerCase()) exact = b;
        var br = Number(b.rank);
        if (myRank == null || isNaN(br) || br <= 0) return;
        if (myRank >= br && (!best || br > Number(best.rank))) best = b;
      });
      var pick = exact || best;
      if (pick && pick.role) return pick.role;
    }
  } catch (e3) {}
  try {
    var map = JSON.parse(localStorage.getItem('guildora_org_roles_' + org.id) || '{}');
    if (map[u]) return map[u];
  } catch (e4) {}
  return 'member';
}

function hasPerm(org, username, permId) {
  if (!org) return false;
  var roleId = resolveMemberRoleId(org, username);
  if (roleId === 'owner') return true;
  if (roleId === 'viewer') return String(permId || '').indexOf('view_') === 0;
  var found = roleById(org.id, roleId);
  if (!found || !Array.isArray(found.perms)) {
    return roleId === 'member' && memberSafePerms().indexOf(permId) >= 0;
  }
  return found.perms.indexOf(permId) >= 0;
}

function getOrgMemberRole(org, username) {
  return resolveMemberRoleId(org, username);
}
function suggestGuildRoleFromRoblox(role) {
  var name = String((role && (role.name || role.displayName)) || '').toLowerCase();
  var rank = Number(role && role.rank);
  var p = (role && role.permissions) || {};
  var posts = p.groupPostsPermissions || {};
  var mem = p.groupMembershipPermissions || {};
  var mgmt = p.groupManagementPermissions || {};
  var econ = p.groupEconomyPermissions || {};
  if ((!isNaN(rank) && rank >= 255) || name === 'owner') {
    return { role: 'owner', reason: 'Roblox treats this as the owner rank, so Guildora gives it full access.' };
  }
  if (mem.changeRank && (mem.removeMembers || mem.banMembers || (!isNaN(rank) && rank >= 200))) {
    return { role: 'admin', reason: 'This rank can change ranks and remove or ban people on Roblox, so it gets Admin. Settings stay with the owner.' };
  }
  if (mem.changeRank || mem.removeMembers || mem.banMembers || posts.deleteFromWall) {
    return { role: 'moderator', reason: 'Roblox lets this rank moderate (change ranks, kick, ban, or delete wall posts), so it maps to Moderator.' };
  }
  if (posts.postToStatus || mgmt.viewAuditLogs || econ.manageGroupGames || mem.inviteMembers || /admin|mod|staff|officer|hr|supervisor|host|manager/.test(name)) {
    return { role: 'staff', reason: 'This rank can invite, post a group status, read logs, or manage games, so it maps to Staff. It still cannot send announcements unless you allow that rank.' };
  }
  return { role: 'member', reason: 'No staff powers on Roblox. Members can view Home, the wall, Sessions, Profile, and Notices. They cannot announce, host, or open settings.' };
}
function memberSafePerms() {
  return ['view_home', 'view_wall', 'view_sessions', 'view_profile', 'view_notices'];
}

function defaultTabAccess(role) {
  // legacy helper — prefer hasPerm
  var map = {
    home: 'view_home', activity: 'view_activity', leaderboard: 'view_leaderboard',
    servers: 'view_servers', sessions: 'view_sessions', users: 'view_users',
    history: 'view_history', rules: 'view_rules', appeals: 'view_appeals',
    modcalls: 'view_modcalls', ranks: 'view_ranks', settings: 'view_settings'
  };
  var tabs = [];
  Object.keys(map).forEach(function (t) {
    // without org context, fall back to old behavior
    if (role === 'owner') tabs.push(t);
    else if (role === 'admin' && t !== 'settings') tabs.push(t);
    else if (role !== 'owner' && role !== 'admin' && ['home','activity','leaderboard','servers','sessions','users','history','rules','appeals','ranks'].indexOf(t) >= 0) tabs.push(t);
  });
  return tabs;
}

function tabPermMap() {
  return {
    home: 'view_home', wall: 'view_wall', activity: 'view_activity', quotas: 'view_quotas',
    leaderboard: 'view_leaderboard', servers: 'view_servers', sessions: 'view_sessions',
    notices: 'view_notices', lookup: 'view_lookup', profile: 'view_profile',
    users: 'view_users', history: 'view_history', rules: 'view_rules', appeals: 'view_appeals',
    alliances: 'view_alliances', badges: 'view_badges', plans: 'view_plans', sports: 'view_activity',
    modcalls: 'view_modcalls', ranks: 'view_ranks', settings: 'view_settings', staffhub: 'view_staffhub',
    logbook: 'view_logbook', easyhook: 'view_easyhook', youtube: 'view_youtube', social: 'view_youtube'
  };
}
function canViewOrgTab(org, username, tab) {
  var perm = tabPermMap()[String(tab || '').toLowerCase()];
  if (!perm) return true;
  return hasPerm(org, username, perm);
}

function canManageRanks(org, username) {
  return hasPerm(org, username, 'action_rank') || hasPerm(org, username, 'action_manage_binds');
}


function enforceOrgTabAccess(org, tab) {
  const u = getUser();
  if (!org || !u) return;
  if (!canViewOrgTab(org, u, tab)) {
    if (typeof guildoraAlert === 'function') {
      guildoraAlert('You do not have permission to view this tab. (Your role: ' + getOrgMemberRole(org, u) + ')', 'Access');
    }
    location.href = (typeof guildoraPretty === 'function' && guildoraPretty('org-home.html')) || 'org-home.html';
  }
}
function applySideNavPermissions(org) {
  const u = getUser();
  if (!org || !u) return;
  const nav = document.querySelector('.side-nav');
  const map = {
    'org-home.html': 'home',
    'org-wall.html': 'wall',
    'org-activity.html': 'activity',
    'org-quotas.html': 'quotas',
    'org-leaderboard.html': 'leaderboard',
    'org-servers.html': 'servers',
    'org-sessions.html': 'sessions',
    'org-notices.html': 'notices',
    'org-lookup.html': 'lookup',
    'org-profile.html': 'profile',
    'org-users.html': 'users',
    'org-history.html': 'history',
    'org-rules.html': 'rules',
    'org-appeals.html': 'appeals',
    'org-alliances.html': 'alliances',
    'org-badges.html': 'badges',
    'org-plans.html': 'plans',
    'org-modcalls.html': 'modcalls',
    'org-ranks.html': 'ranks',
    'org-admin.html': 'settings',
    'org-settings.html': 'settings',
    'org-logbook.html': 'logbook',
    'org-easyhook.html': 'easyhook',
    'org-youtube.html': 'youtube',
    'org-sports.html': 'sports',
    'org-more.html': 'more',
    'staff-hub.html': 'staffhub'
  };
  var pageNow = (typeof guildoraCurrentFile === 'function')
    ? guildoraCurrentFile()
    : ((location.pathname || '').split('/').pop() || '');
  var planName = normalizeOrgPlan(org.plan || '');
  var guildPlus = planName === 'Guild+' || planName === 'Ultimate' || (typeof orgHasGuildPlus === 'function' && orgHasGuildPlus(org, u));
  var staffOk = guildPlus || (typeof isPlatformAdmin === 'function' && isPlatformAdmin(u));
  document.querySelectorAll('.side-nav a.side-item').forEach(function (a) {
    const href = (a.getAttribute('data-page') || a.getAttribute('href') || '').split('?')[0].split('/').pop();
    const file = href.indexOf('org-') === 0 || href === 'staff-hub.html' ? href : '';
    const tab = map[file || href];
    var hide = false;
    if (file === 'org-youtube.html') {
      var ult = (typeof orgHasUltimate === 'function' && orgHasUltimate(org, u)) || (typeof isPlatformAdmin === 'function' && isPlatformAdmin(u));
      if (!ult) hide = true;
    }
    if (file === 'staff-hub.html' && !staffOk) hide = true;
    if (org.features && map[file] && org.features[map[file]] === false && !(typeof isPlatformAdmin === 'function' && isPlatformAdmin(u))) hide = true;
    if (tab && !canViewOrgTab(org, u, tab)) hide = true;
    if (!tab && file.indexOf('org-') === 0) hide = true;
    if (hide) a.remove();
    else a.style.display = '';
  });
  var nameEl = document.getElementById('user-name');
  if (nameEl && nameEl.nextElementSibling && typeof getOrgMemberRole === 'function') {
    var roleName = String(getOrgMemberRole(org, u) || 'member');
    nameEl.nextElementSibling.textContent = roleName.charAt(0).toUpperCase() + roleName.slice(1);
  }
  var here = map[pageNow];
  if (here && pageNow !== 'org-home.html') {
    var blocked = !canViewOrgTab(org, u, here);
    if (pageNow === 'staff-hub.html' && !staffOk) blocked = true;
    if (org.features && org.features[here] === false && !(typeof isPlatformAdmin === 'function' && isPlatformAdmin(u))) blocked = true;
    if (blocked) {
      location.href = (typeof guildoraPretty === 'function' && guildoraPretty('org-home.html')) || 'org-home.html';
    }
  }
}

// Auto-run on every org page
document.addEventListener('DOMContentLoaded', function () {
  try {
    if (typeof getCurrentOrg === 'function') {
      const org = getCurrentOrg();
      if (org) {
        if (typeof applyOrgTheme === 'function') applyOrgTheme(org);
        if (typeof applySideNavPermissions === 'function') applySideNavPermissions(org);
        if (typeof maybeAutoSyncRoles === 'function') maybeAutoSyncRoles(org);
        if (typeof fixActiveSideNav === 'function') fixActiveSideNav();
      }
    }
    if (typeof applyUserTheme === 'function') {
      try { applyUserTheme(); } catch (e2) {}
    }
  } catch (e) {}
});

function maybeAutoSyncRoles(org) {
  if (!org || !org.id || typeof loadOrgSettings !== 'function') return;
  var settings = loadOrgSettings(org.id) || {};
  if (!settings.autoSyncRoles) return;
  var key = 'guildora_autosync_' + org.id;
  try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch (e) {}
  function run() {
    if (typeof syncGroupRolesToPromotable !== 'function') return;
    syncGroupRolesToPromotable(org.id).catch(function () {});
  }
  if (typeof syncGroupRolesToPromotable === 'function') { run(); return; }
  var sc = document.createElement('script');
  sc.src = '/ranks-sync.js?v=3';
  sc.onload = run;
  document.body.appendChild(sc);
}
function fixActiveSideNav() {
  const page = (typeof guildoraCurrentFile === 'function')
    ? guildoraCurrentFile()
    : ((location.pathname || '').split('/').pop() || '').split('?')[0];
  document.querySelectorAll('.side-nav a.side-item').forEach(function (a) {
    const href = (a.getAttribute('data-page') || a.getAttribute('href') || '').split('?')[0].split('/').pop();
    a.classList.toggle('active', href === page);
  });
}

function saveOrgTheme(orgId, theme, extra) {
  const s = typeof loadOrgSettings === 'function' ? loadOrgSettings(orgId) : {};
  s.theme = theme || 'default';
  if (extra) {
    if (extra.customFrom) s.customFrom = extra.customFrom;
    if (extra.customTo) s.customTo = extra.customTo;
    if (extra.customImage) s.customImage = extra.customImage;
  }
  localStorage.setItem('guildora_org_settings_' + orgId, JSON.stringify(s));
  if (typeof orgStorePut === 'function') {
    return orgStorePut(orgId, 'settings', s);
  }
  return Promise.resolve(true);
}

function buildRankBotGameScript(orgId, groupId, apiKey) {
  orgId = String(orgId || '').replace(/"/g, '');
  groupId = String(groupId || '').replace(/\D/g, '');
  apiKey = String(apiKey || 'PASTE_API_KEY').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return [
    'local HttpService = game:GetService("HttpService")',
    'local ORG_ID = "' + orgId + '"',
    'local GROUP_ID = "' + groupId + '"',
    'local API_KEY = "' + apiKey + '"',
    'local BASE = "https://guildora-api.adamjcocolin.workers.dev"',
    'print("[Guildora RankBot] online")',
  ].join('\n');
}


function buildGameConnectorScript(orgId) {
  orgId = String(orgId || '').replace(/"/g, '');
  return [
    'local HttpService = game:GetService("HttpService")',
    'local Players = game:GetService("Players")',
    'local TeleportService = game:GetService("TeleportService")',
    'local ORG_ID = "' + orgId + '"',
    'local BASE = "https://guildora-api.adamjcocolin.workers.dev"',
    'local PLACE_ID = game.PlaceId',
    '',
    'local function http(method, path, body)',
    '	local req = { Url = BASE .. path, Method = method, Headers = { ["Content-Type"] = "application/json" } }',
    '	if body ~= nil then req.Body = HttpService:JSONEncode(body) end',
    '	local ok, res = pcall(function() return HttpService:RequestAsync(req) end)',
    '	if not ok then return nil, tostring(res) end',
    '	local data = nil',
    '	pcall(function() data = HttpService:JSONDecode(res.Body or "") end)',
    '	return res, data',
    'end',
    '',
    'local function playerPayload()',
    '	local list = {}',
    '	for _, p in ipairs(Players:GetPlayers()) do',
    '		table.insert(list, { userId = p.UserId, username = p.Name, displayName = p.DisplayName })',
    '	end',
    '	return list',
    'end',
    '',
    'local function heartbeat()',
    '	http("POST", "/heartbeat", {',
    '		jobId = game.JobId,',
    '		orgId = ORG_ID,',
    '		placeId = PLACE_ID,',
    '		players = #Players:GetPlayers(),',
    '		playerList = playerPayload()',
    '	})',
    'end',
    '',
    'local function banCheck(player)',
    '	local res, data = http("GET", "/orgs/" .. ORG_ID .. "/ban-check?userId=" .. tostring(player.UserId) .. "&username=" .. HttpService:UrlEncode(player.Name))',
    '	if data and data.banned then',
    '		local msg = data.message or ("You are banned from this game by Guildora! Lasting ban: " .. tostring(data.duration or "Permanent") .. ". Appeal on Guildora History.")',
    '		player:Kick(msg)',
    '	end',
    'end',
    '',
    'local function postModcall(player, reason)',
    '	http("POST", "/orgs/" .. ORG_ID .. "/modcalls", {',
    '		username = player.Name,',
    '		userId = player.UserId,',
    '		displayName = player.DisplayName,',
    '		reason = reason,',
    '		jobId = game.JobId,',
    '		placeId = PLACE_ID,',
    '		status = "open"',
    '	})',
    'end',
    '',
    'local function handleChat(player, message)',
    '	local text = tostring(message or "")',
    '	local lower = string.lower(text)',
    '	if string.sub(lower, 1, 8) == "!modcall" then',
    '		local reason = string.gsub(text, "^%s*!modcall%s*", "")',
    '		if reason == "" then reason = "No reason given" end',
    '		postModcall(player, reason)',
    '	end',
    'end',
    '',
    'local function pollJoins()',
    '	local res, data = http("GET", "/orgs/" .. ORG_ID .. "/store/join-commands")',
    '	local list = (data and data.value) or (data and data.commands) or {}',
    '	if type(list) ~= "table" then return end',
    '	for _, cmd in ipairs(list) do',
    '		if cmd and cmd.status == "pending" then',
    '			local targetName = tostring(cmd.username or "")',
    '			local plr = Players:FindFirstChild(targetName)',
    '			if plr then',
    '				if cmd.action == "teleport" and cmd.placeId then',
    '					pcall(function() TeleportService:Teleport(tonumber(cmd.placeId), plr) end)',
    '				else',
    '					pcall(function()',
    '						plr:Kick("Guildora: rejoin to enter the session/modcall server. Job: " .. tostring(cmd.jobId or game.JobId))',
    '					end)',
    '				end',
    '				cmd.status = "done"',
    '			end',
    '		end',
    '	end',
    '	if type(list) == "table" and #list > 0 then',
    '		http("PUT", "/orgs/" .. ORG_ID .. "/store/join-commands", { value = list })',
    '	end',
    'end',
    '',
    'local function pollRankQueue()',
    '	local res, data = http("GET", "/rankbot/" .. ORG_ID .. "/pending")',
    '	local pending = (data and data.pending) or {}',
    '	for _, job in ipairs(pending) do',
    '		http("POST", "/rankbot/" .. ORG_ID .. "/complete", { id = job.id, status = "seen_by_game" })',
    '	end',
    'end',
    '',
    'Players.PlayerAdded:Connect(function(player)',
    '	task.spawn(function()',
    '		task.wait(1)',
    '		banCheck(player)',
    '	end)',
    '	player.Chatted:Connect(function(msg)',
    '		handleChat(player, msg)',
    '	end)',
    'end)',
    '',
    'for _, p in ipairs(Players:GetPlayers()) do',
    '	p.Chatted:Connect(function(msg) handleChat(p, msg) end)',
    '	task.spawn(function() banCheck(p) end)',
    'end',
    '',
    'task.spawn(function()',
    '	while true do',
    '		pcall(heartbeat)',
    '		pcall(pollJoins)',
    '		pcall(pollRankQueue)',
    '		task.wait(12)',
    '	end',
    'end)',
    '',
    'print("[Guildora] connector online for org " .. ORG_ID)',
  ].join('\\n');
}
window.buildGameConnectorScript = buildGameConnectorScript;

function rememberGuildoraJoined(username) {
  var key = String(username || '').toLowerCase();
  if (!key) return null;
  var map = {};
  try { map = JSON.parse(localStorage.getItem('guildora_account_joined') || '{}'); } catch (e) {}
  if (!map[key]) {
    map[key] = Date.now();
    localStorage.setItem('guildora_account_joined', JSON.stringify(map));
  }
  return map[key];
}
function setUser(name) {
  localStorage.setItem('guildora_user', name);
  rememberGuildoraJoined(name);
}
function setUserProfile(profile) {
  localStorage.setItem('guildora_profile', JSON.stringify(profile || {}));
  if (profile && profile.username) localStorage.setItem('guildora_user', profile.username);
}
function getUserProfile() {
  try { return JSON.parse(localStorage.getItem('guildora_profile') || '{}'); }
  catch (e) { return {}; }
}
function applyUserAvatar(imgOrEl) {
  const p = getUserProfile();
  const el = typeof imgOrEl === 'string' ? document.getElementById(imgOrEl) : imgOrEl;
  if (!el) return;
  const u = (p.username || (typeof getUser === 'function' ? getUser() : '') || '?');
  const url = p.avatarUrl || '';
  if (url) {
    if (el.tagName === 'IMG') {
      el.src = url;
      el.alt = u;
      el.style.display = 'block';
      return;
    }
    // container: profile-pic, user-avatar, etc.
    el.classList.add('has-roblox-av');
    el.innerHTML = '';
    const img = document.createElement('img');
    img.src = url;
    img.alt = u;
    img.referrerPolicy = 'no-referrer';
    img.className = el.id === 'profile-pic' ? 'home-avatar' : '';
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    img.style.borderRadius = '50%';
    img.style.display = 'block';
    el.appendChild(img);
  } else {
    el.classList.remove('has-roblox-av');
    if (el.tagName === 'IMG') return;
    // keep initials on fallback children or self
    const fb = el.querySelector && el.querySelector('.home-avatar-fallback, #avatar-fallback');
    const initials = String(u).slice(0, 2).toUpperCase();
    if (fb) fb.textContent = initials;
    else if (!el.querySelector('img')) el.textContent = initials;
  }
}
function paintAllUserAvatars() {
  const ids = ['user-avatar', 'profile-pic', 'avatar-fallback'];
  ids.forEach(function (id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (id === 'avatar-fallback') {
      const p = getUserProfile();
      if (p.avatarUrl) {
        // parent profile-pic will handle image
        const parent = document.getElementById('profile-pic');
        if (parent) applyUserAvatar(parent);
      } else {
        const u = p.username || (typeof getUser === 'function' ? getUser() : '?');
        el.textContent = String(u).slice(0, 2).toUpperCase();
      }
      return;
    }
    applyUserAvatar(el);
  });
  document.querySelectorAll('[data-user-avatar], .js-user-avatar').forEach(function (node) {
    applyUserAvatar(node);
  });
  const nameEl = document.getElementById('user-name');
  const u = (typeof getUser === 'function' ? getUser() : null) || getUserProfile().username || '';
  if (nameEl && u) {
    nameEl.innerHTML = '@' + u + (typeof userBadgeHtml === 'function' ? userBadgeHtml(u) : '');
  }
}

function getUserPrefs() {
  try {
    return Object.assign({
      theme: 'default',
      showBadges: true,
    }, JSON.parse(localStorage.getItem('guildora_user_prefs_' + String(getUser() || '').toLowerCase()) || '{}'));
  } catch (e) {
    return { theme: 'default', showBadges: true };
  }
}
function setUserPrefs(data) {
  const u = String(getUser() || '').toLowerCase();
  if (!u) return;
  const cur = getUserPrefs();
  localStorage.setItem('guildora_user_prefs_' + u, JSON.stringify(Object.assign({}, cur, data || {}, { updatedAt: Date.now() })));
}

function applyUserTheme() {
  try {
    // Org pages: org theme wins (everyone sees the same)
    const path = (location.pathname || '') + (location.href || '');
    if (/org-/.test(path) && typeof getCurrentOrg === 'function') {
      const o = getCurrentOrg();
      if (o && o.id) {
        const st = typeof loadOrgSettings === 'function' ? loadOrgSettings(o.id) : {};
        if (st.theme && st.theme !== 'default') return; // org theme already applied
      }
    }
    const prefs = typeof getUserPrefs === 'function' ? getUserPrefs() : { theme: 'default' };
    const plan = typeof userPlanLabel === 'function' ? userPlanLabel() : 'Free';
    const isPro = plan === 'Premium' || plan === 'Pro' || plan === 'Guild+' || plan === 'Plus' || plan === 'Ultimate';
    const isGuild = plan === 'Guild+' || plan === 'Plus' || plan === 'Ultimate';
    let theme = (prefs && prefs.theme) || 'default';
    if (theme === 'white') theme = 'default';
    if (!isPro && (theme === 'gradient' || theme === 'glass' || theme === 'wave')) theme = 'default';
    if (!isGuild && theme === 'aura') theme = isPro ? 'gradient' : 'default';

    const body = document.body;
    ['theme-default','theme-dark','theme-white','theme-gradient','theme-glass','theme-wave','theme-aura','theme-custom'].forEach(function (c) {
      body.classList.remove(c);
    });
    body.classList.add('theme-' + theme);
    body.setAttribute('data-user-theme', theme);
    var light = document.getElementById('guildora-light-sheet');
    if (!light) {
      light = document.createElement('style');
      light.id = 'guildora-light-sheet';
      light.textContent = [
        'html body.theme-white{--g-bg:#eef1f4;--g-panel:#fff;--g-panel-2:#f7f8fa;--g-border:rgba(28,36,48,.1);--g-text:#1c2430;--g-muted:#5c6b7a;background:#eef1f4 !important;color:#1c2430 !important}',
        'html body.theme-white .dashboard,html body.theme-white .org-workspace,html body.theme-white .main,html body.theme-white .lookup-main{background:#eef1f4 !important;color:#1c2430 !important}',
        'html body.theme-white .sidebar,html body.theme-white .org-workspace .sidebar{background:#f7f8fa !important;color:#1c2430 !important;border-color:rgba(28,36,48,.08) !important}',
        'html body.theme-white .side-item,html body.theme-white .org-workspace .side-item{color:#3d4b5c !important}',
        'html body.theme-white .side-item.active{background:rgba(37,99,235,.1) !important;color:#1d4ed8 !important}',
        'html body.theme-white .card,html body.theme-white .set-window,html body.theme-white .set-card,html body.theme-white .set-side,html body.theme-white .panel-card,html body.theme-white .orbit-panel,html body.theme-white .lk-panel,html body.theme-white .pcard,html body.theme-white .org-tile,html body.theme-white .bc-day{background:#fff !important;color:#1c2430 !important;border-color:rgba(28,36,48,.1) !important}',
        'html body.theme-white .pcard-title,html body.theme-white .pcard-block h2,html body.theme-white .org-page-title,html body.theme-white h1,html body.theme-white h2,html body.theme-white h3{color:#1c2430 !important}',
        'html body.theme-white .pcard-banner{background:#e7ebf0 !important;color:#1c2430 !important}',
        'html body.theme-white .text-muted,html body.theme-white .org-page-sub,html body.theme-white .fine,html body.theme-white .pcard-role{color:#5c6b7a !important}',
        'html body.theme-white input,html body.theme-white textarea,html body.theme-white select,html body.theme-white .org-workspace input,html body.theme-white .org-workspace textarea,html body.theme-white .org-workspace select{background:#f8fafc !important;color:#1c2430 !important;border-color:#d5dde6 !important}',
        'html body.theme-white .staff-row,html body.theme-white .role-pill,html body.theme-white .pcard-switch button{background:transparent;color:#1c2430}',
        'html body.theme-white .wall-body,html body.theme-white .wall-compose-row textarea{color:#1c2430 !important;background:#f8fafc !important}'
      ].join('');
      document.head.appendChild(light);
    }
    light.disabled = theme !== 'white';
    if (theme === 'white') {
      document.documentElement.style.setProperty('--g-bg', '#eef1f4');
      document.documentElement.style.setProperty('--g-panel', '#ffffff');
      document.documentElement.style.setProperty('--g-panel-2', '#f7f8fa');
      document.documentElement.style.setProperty('--g-text', '#1c2430');
      document.documentElement.style.setProperty('--g-muted', '#5c6b7a');
      document.documentElement.style.setProperty('--g-border', 'rgba(28,36,48,0.1)');
    } else {
      ['--g-bg', '--g-panel', '--g-text', '--g-muted'].forEach(function (k) { document.documentElement.style.removeProperty(k); });
    }

    if (theme === 'white') {
      body.style.setProperty('background', '#e8eef6', 'important');
      body.style.setProperty('background-color', '#e8eef6', 'important');
      body.style.setProperty('color', '#0f172a', 'important');
    } else if (theme === 'dark') {
      body.style.setProperty('background', '#05060a', 'important');
      body.style.setProperty('background-color', '#05060a', 'important');
      body.style.setProperty('color', '#e2e8f0', 'important');
    } else if (theme === 'gradient') {
      body.style.setProperty('background', 'linear-gradient(155deg, #0f172a 0%, #1e3a8a 50%, #312e81 100%)', 'important');
      body.style.setProperty('background-attachment', 'fixed', 'important');
      body.style.setProperty('color', '#e2e8f0', 'important');
    } else if (theme === 'glass') {
      body.style.setProperty('background', '#070a12', 'important');
      body.style.setProperty('color', '#e2e8f0', 'important');
    } else if (theme === 'wave') {
      body.style.setProperty('background', 'radial-gradient(ellipse at 20% 30%, rgba(59,130,246,0.35), transparent 50%), radial-gradient(ellipse at 80% 70%, rgba(99,102,241,0.3), transparent 45%), #06080f', 'important');
      body.style.setProperty('color', '#e2e8f0', 'important');
    } else if (theme === 'aura') {
      body.style.setProperty('background', 'radial-gradient(circle at 30% 20%, rgba(251,191,36,0.22), transparent 42%), radial-gradient(circle at 75% 75%, rgba(59,130,246,0.25), transparent 45%), #060810', 'important');
      body.style.setProperty('color', '#e2e8f0', 'important');
    } else {
      body.style.removeProperty('background');
      body.style.removeProperty('background-color');
      body.style.removeProperty('background-attachment');
      body.style.removeProperty('color');
    }
  } catch (e) {
    console.warn('applyUserTheme', e);
  }
}





function userPlanLabel(username) {
  const u = username || getUser();
  const acct = typeof getAccountPlan === 'function' ? getAccountPlan(u) : { plan: 'Free' };
  if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(u)) {
    if (acct && normalizeOrgPlan(acct.plan) === 'Ultimate') return 'Ultimate';
    return 'Guild+';
  }
  if (typeof accountPlanIsPaidOrGranted === 'function' && !accountPlanIsPaidOrGranted(acct)) {
    return 'Free';
  }
  const p = acct.plan || 'Free';
  return normalizeOrgPlan(p);
}
function planBadgeHtml(plan, show) {
  if (!show || !plan || plan === 'Free') return '';
  if (plan === 'Ultimate') {
    return '<span class="plan-badge ult" title="Guild Ultimate">Ultimate</span>';
  }
  if (plan === 'Guild+' || plan === 'Plus') {
    return '<span class="plan-badge guild" title="Guild+"><span class="g-icon">★</span> Guild+</span>';
  }
  if (plan === 'Premium' || plan === 'Pro') {
    return '<span class="plan-badge pro" title="Premium">Premium</span>';
  }
  return '';
}

function ensureUserSettingsUI() {
  if (document.getElementById('fixed-settings-btn')) return;
  const a = document.createElement('a');
  a.href = '/account';
  a.className = 'fixed-settings-btn';
  a.id = 'fixed-settings-btn';
  a.title = 'Account settings';
  a.setAttribute('aria-label', 'Account settings');
  a.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
  // Prefer nav actions (no overlay). Else user-area. Else floating under nav.
  const navActions = document.querySelector('.nav-actions');
  const userActions = document.querySelector('.user-actions');
  const userArea = document.querySelector('.user-area');
  if (navActions) {
    navActions.appendChild(a);
  } else if (userActions) {
    userActions.appendChild(a);
  } else if (userArea) {
    userArea.appendChild(a);
  } else {
    a.classList.add('floating-fallback');
    document.body.appendChild(a);
  }
  const oldBtn = document.getElementById('btn-user-settings');
  if (oldBtn) oldBtn.style.display = 'none';
  const oldPanel = document.getElementById('user-settings-panel');
  if (oldPanel) oldPanel.style.display = 'none';
}

function paintUserSettingsPanel() {
  const u = getUser() || 'User';
  const profile = typeof getUserProfile === 'function' ? getUserProfile() : {};
  const display = profile.displayName || profile.username || u;
  const plan = userPlanLabel(u);
  const perk = typeof getUserPerk === 'function' ? getUserPerk(u) : 'Free';
  const prefs = getUserPrefs();
  const av = document.getElementById('usp-avatar');
  const chipAv = document.getElementById('user-avatar');
  if (av) {
    if (chipAv && chipAv.style.backgroundImage) av.style.backgroundImage = chipAv.style.backgroundImage;
    else if (profile.avatarUrl) av.style.backgroundImage = 'url(' + profile.avatarUrl + ')';
    av.textContent = av.style.backgroundImage ? '' : (u[0] || '?').toUpperCase();
  }
  const dn = document.getElementById('usp-display');
  const un = document.getElementById('usp-username');
  if (dn) dn.textContent = display;
  if (un) un.textContent = '@' + u;
  const badgeRow = document.getElementById('usp-badge-row');
  if (badgeRow) badgeRow.innerHTML = planBadgeHtml(plan, plan !== 'Free') + (perk === 'Pro' ? '<span class="plan-badge pro" title="Pro">Pro</span>' : '');

  const themes = [
    { id: 'default', label: 'Default', need: 'free' },
    { id: 'dark', label: 'Dark', need: 'free' },
    { id: 'gradient', label: 'Gradient', need: 'pro' },
    { id: 'glass', label: 'Glass', need: 'pro' },
    { id: 'wave', label: 'Wave', need: 'pro' },
    { id: 'aura', label: 'Aura', need: 'guild' },
  ];
  const isPro = perk === 'Pro' || (typeof isPlatformAdmin === 'function' && isPlatformAdmin(u));
  const isGuild = isPro;
  const box = document.getElementById('usp-themes');
  if (box) {
    box.innerHTML = themes.map(function (t) {
      let locked = false;
      if (t.need === 'pro' && !isPro) locked = true;
      if (t.need === 'guild' && !isGuild) locked = true;
      return '<button type="button" class="usp-theme' + (prefs.theme === t.id ? ' active' : '') + '" data-theme="' + t.id + '"' + (locked ? ' disabled' : '') + '>' + t.label + '</button>';
    }).join('');
    box.querySelectorAll('.usp-theme').forEach(function (b) {
      b.onclick = function () {
        setUserPrefs({ theme: b.getAttribute('data-theme') });
        applyUserTheme();
        paintUserSettingsPanel();
        paintUserChipBadges();
      };
    });
  }
  const showBadges = document.getElementById('usp-show-badges');
  if (showBadges) {
    showBadges.checked = prefs.showBadges !== false;
    showBadges.disabled = plan === 'Free' && perk !== 'Pro';
    showBadges.onchange = function () {
      setUserPrefs({ showBadges: !!showBadges.checked });
      paintUserChipBadges();
    };
  }
  const lo = document.getElementById('usp-logout');
  if (lo) {
    lo.onclick = function () {
      if (typeof logout === 'function') logout();
      else { localStorage.removeItem('guildora_user'); location.href = 'login.html'; }
    };
  }
}

function paintUserChipBadges() {
  const nameEl = document.getElementById('user-name');
  const chip = document.querySelector('.user-chip');
  if (!nameEl) return;
  const u = getUser() || '';
  const profile = typeof getUserProfile === 'function' ? getUserProfile() : {};
  const display = profile.displayName || u;
  const plan = userPlanLabel(u);
  const perk = typeof getUserPerk === 'function' ? getUserPerk(u) : 'Free';
  const prefs = getUserPrefs();
  const show = prefs.showBadges !== false && (plan !== 'Free' || perk === 'Pro');

  if (chip) {
    chip.classList.remove('nameplate-pro-wrap', 'nameplate-guild-wrap', 'nameplate-ult-wrap');
    if (show && plan === 'Ultimate') chip.classList.add('nameplate-ult-wrap');
    else if (show && (plan === 'Guild+' || plan === 'Plus')) chip.classList.add('nameplate-guild-wrap');
    else if (show && (plan === 'Premium' || plan === 'Pro' || perk === 'Pro')) chip.classList.add('nameplate-pro-wrap');
  }

  const nameClass = show && plan === 'Ultimate' ? 'nameplate-ult' : (show && (plan === 'Guild+' || plan === 'Plus') ? 'nameplate-guild' : (show && (plan === 'Premium' || plan === 'Pro' || perk === 'Pro') ? 'nameplate-pro' : ''));
  const perkHtml = perk === 'Pro' ? '<span class="plan-badge pro" title="Pro">Pro</span>' : '';
  nameEl.innerHTML = '<span class="' + nameClass + '">' + (display || u) + '</span>' + planBadgeHtml(plan, show && plan !== 'Free') + perkHtml;
}

function paintUserChip() {
  paintAllUserAvatars();
  ensureUserSettingsUI();
  paintUserChipBadges();
  applyUserTheme();
}

async function refreshUserAvatarFromServer() {
  const u = typeof getUser === 'function' ? getUser() : null;
  if (!u) return;
  // 1) server profile (has avatar from bio login)
  if (typeof apiEnabled === 'function' && apiEnabled()) {
    try {
      const data = await api('/profile/' + encodeURIComponent(u));
      if (data && data.profile) {
        const cur = getUserProfile();
        setUserProfile(Object.assign({}, cur, data.profile, {
          username: data.profile.username || u,
          avatarUrl: data.profile.avatarUrl || cur.avatarUrl || '',
        }));
      }
    } catch (e) {}
    // 2) dedicated avatar endpoint fallback
    try {
      const p = getUserProfile();
      if (!p.avatarUrl) {
        const data2 = await api('/avatar/' + encodeURIComponent(u));
        if (data2 && data2.avatarUrl) {
          setUserProfile(Object.assign({}, getUserProfile(), {
            username: u,
            avatarUrl: data2.avatarUrl,
            userId: data2.userId || p.userId,
          }));
        }
      }
    } catch (e) {}
  }
  paintAllUserAvatars();
}

function clearSession() {
  localStorage.removeItem('guildora_user');
  localStorage.removeItem('guildora_source');
  localStorage.removeItem('guildora_token');
  sessionStorage.removeItem('guildora_current_org');
}
function guildoraMemberDir() {
  try { return JSON.parse(localStorage.getItem('guildora_member_dir') || '{}') || {}; }
  catch (e) { return {}; }
}
function guildoraMemberSave(map) {
  localStorage.setItem('guildora_member_dir', JSON.stringify(map || {}));
}
function guildoraMemberRecord(name) {
  var map = guildoraMemberDir();
  return map[String(name || '').toLowerCase()] || null;
}
function guildoraMemberPatch(name, patch) {
  var key = String(name || '').trim().toLowerCase();
  if (!key) return null;
  var map = guildoraMemberDir();
  var prev = map[key] || { username: name, createdAt: Date.now(), warns: [] };
  map[key] = Object.assign({}, prev, patch || {}, { username: prev.username || name });
  if (!map[key].createdAt) map[key].createdAt = Date.now();
  if (!Array.isArray(map[key].warns)) map[key].warns = prev.warns || [];
  guildoraMemberSave(map);
  return map[key];
}
function guildoraMemberTouch() {
  var u = getUser();
  if (!u) return null;
  var tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  var place = tz && tz.indexOf('/') >= 0 ? tz.split('/').pop().replace(/_/g, ' ') : tz;
  var rec = guildoraMemberPatch(u, {
    lastSeen: Date.now(),
    timezone: tz,
    place: place,
    locale: (navigator.language || ''),
    offsetMin: new Date().getTimezoneOffset(),
    lastPage: (location.pathname || '/') + (location.hash || '')
  });
  if (apiEnabled()) {
    var stamp = Number(sessionStorage.getItem('guildora_member_push_at') || 0);
    if (Date.now() - stamp > 45000) {
      sessionStorage.setItem('guildora_member_push_at', String(Date.now()));
      api('/orgs/platform/store/guildora_platform_state').then(function (d) {
        var state = (d && d.value) || {};
        state.members = state.members || {};
        var key = u.toLowerCase();
        var prev = state.members[key] || {};
        state.members[key] = Object.assign({}, rec, prev, {
          username: u,
          lastSeen: rec.lastSeen,
          timezone: rec.timezone || prev.timezone,
          place: rec.place || prev.place,
          locale: rec.locale || prev.locale,
          offsetMin: rec.offsetMin,
          lastPage: rec.lastPage,
          createdAt: prev.createdAt || rec.createdAt,
          warns: prev.warns || rec.warns || [],
          banned: !!prev.banned,
          banReason: prev.banReason || '',
          bannedAt: prev.bannedAt || 0,
          userPlan: prev.userPlan || '',
          orgPlan: prev.orgPlan || '',
          badges: prev.badges || [],
          note: prev.note || ''
        });
        var merged = state.members[key];
        guildoraMemberPatch(u, merged);
        if (typeof applySharedAccount === 'function') applySharedAccount(state);
        if (merged.banned && !(typeof isPlatformAdmin === 'function' && isPlatformAdmin(u))) {
          location.reload();
        }
        return api('/orgs/platform/store/guildora_platform_state', {
          method: 'PUT',
          body: JSON.stringify({ value: state })
        });
      }).catch(function () {});
    }
  }
  return rec;
}
function requireAuth() {
  if (!getUser()) { location.href = 'login.html'; return false; }
  try {
    var rec = typeof guildoraMemberRecord === 'function' ? guildoraMemberRecord(getUser()) : null;
    if (rec && rec.banned && !(typeof isPlatformAdmin === 'function' && isPlatformAdmin(getUser()))) {
      var reason = rec.banReason || 'Violated platform rules';
      document.body.innerHTML = '<main style="max-width:520px;margin:12vh auto;padding:1.5rem;font-family:Inter,system-ui,sans-serif;color:#e5e7eb;background:#0b0d12;min-height:100vh"><h1 style="margin:0 0 .4rem">Account banned</h1><p style="color:#94a3b8">@' + String(getUser()) + ' cannot use Guildora.</p><p>' + String(reason).replace(/[&<>]/g, '') + '</p></main>';
      return false;
    }
  } catch (e) {}
  return true;
}
function isAdmin(username) {
  return ADMINS.map(a => a.toLowerCase()).includes((username || '').toLowerCase());
}
function genEmojiCode() {
  let out = '';
  for (let i = 0; i < 5; i++) out += EMOJI_POOL[Math.floor(Math.random() * EMOJI_POOL.length)];
  return out;
}

function loadPlatformOrgs() {
  try { return JSON.parse(localStorage.getItem('guildora_all_orgs') || '[]'); }
  catch (e) { return []; }
}
function savePlatformOrgs(all) {
  localStorage.setItem('guildora_all_orgs', JSON.stringify(all));
}
function orgRunStatus(org) {
  var s = org && org.runStatus;
  return s === 'red' || s === 'yellow' ? s : 'green';
}
function orgRunLabel(status) {
  return status === 'red' ? 'Down' : status === 'yellow' ? 'Limited' : 'Running';
}
function orgRunBadge(org) {
  var s = orgRunStatus(org);
  var color = s === 'red' ? '#ef4444' : s === 'yellow' ? '#eab308' : '#22c55e';
  var lock = org && org.restricted ? ' · Restricted' : '';
  return '<span class="run-pill" style="display:inline-flex;align-items:center;gap:0.35rem;font-size:0.75rem;font-weight:700;color:' + color + '"><span style="width:9px;height:9px;border-radius:50%;background:' + color + ';display:inline-block"></span>' + orgRunLabel(s) + lock + '</span>';
}
function setOrgRun(orgId, status, restricted) {
  var org = typeof getOrgById === 'function' ? getOrgById(orgId) : null;
  var fields = {
    runStatus: status || orgRunStatus(org),
    restricted: typeof restricted === 'boolean' ? restricted : !!(org && org.restricted)
  };
  updateOrgFields(orgId, fields);
  try { apiPatchOrg(orgId, fields); } catch (e) {}
  try { orgStorePut(orgId, 'run', fields); } catch (e2) {}
  return fields;
}
function orgIsRestrictedFor(org, username) {
  if (!org || !org.restricted) return false;
  var me = String(username || (typeof getUser === 'function' ? getUser() : '') || '').toLowerCase();
  var owner = String(org.ownerUsername || '').toLowerCase();
  if (me && me === owner) return false;
  if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(me)) return false;
  return true;
}
function ownedOrgCount(username) {
  const u = (username || '').toLowerCase();
  return loadPlatformOrgs().filter(o => (o.ownerUsername || '').toLowerCase() === u).length;
}
function canCreateOrg(username, plan) {
  try {
    if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(username)) return true;
    var rank = { Free: 0, Premium: 1, 'Guild+': 2, Ultimate: 3 };
    var best = normalizeOrgPlan(plan || 'Free');
    loadPlatformOrgs().forEach(function (o) {
      if ((o.ownerUsername || '').toLowerCase() !== String(username || '').toLowerCase()) return;
      var p = normalizeOrgPlan(o.plan || 'Free');
      if ((rank[p] || 0) > (rank[best] || 0)) best = p;
    });
    var limit = CREATE_LIMITS[best] || CREATE_LIMITS.Free || 3;
    return ownedOrgCount(username) < limit;
  } catch (e) {
    return ownedOrgCount(username) < 3;
  }
}
function getMyGroupIds() {
  try {
    return JSON.parse(localStorage.getItem('guildora_my_group_ids') || '[]').map(String);
  } catch (e) {
    return [];
  }
}
function setMyGroupIds(ids) {
  localStorage.setItem('guildora_my_group_ids', JSON.stringify((ids || []).map(String)));
}
function orgsForUser(username) {
  const u = (username || '').toLowerCase();
  const groupSet = new Set(getMyGroupIds());
  const admin = typeof isPlatformAdmin === 'function' && isPlatformAdmin(username);
  return loadPlatformOrgs().filter(function (org) {
    if (!org) return false;
    if (admin) return true;
    if (org.removed) return false;
    const owner = (org.ownerUsername || '').toLowerCase();
    const members = (org.members || []).map(function (m) { return String(m).toLowerCase(); });
    const gid = String(org.groupId || '').replace(/\D/g, '');
    const inGroup = gid && groupSet.has(gid);
    return owner === u || members.includes(u) || inGroup;
  });
}
function userInRobloxGroup(org) {
  if (!org) return false;
  var gid = String(org.groupId || org.robloxGroupId || '').replace(/\D/g, '');
  if (!gid) return false;
  return getMyGroupIds().map(String).indexOf(gid) >= 0;
}
async function refreshMyGroupRole(org) {
  if (!org || !org.id) return null;
  var gid = String(org.groupId || org.robloxGroupId || '').replace(/\D/g, '');
  var user = typeof getUser === 'function' ? getUser() : '';
  if (!gid || !user) return null;
  try {
    var res = await fetch('/api/group-member?username=' + encodeURIComponent(user) + '&groupId=' + encodeURIComponent(gid));
    var data = await res.json();
    if (!data || data.ok === false) return data || null;
    var ids = getMyGroupIds().map(String);
    if (data.inGroup && ids.indexOf(gid) < 0) {
      ids.push(gid);
      setMyGroupIds(ids);
    }
    if (data.inGroup && data.role) {
      localStorage.setItem('guildora_my_group_rank_' + org.id, JSON.stringify(data.role.rank));
      localStorage.setItem('guildora_my_group_rank_name_' + org.id, data.role.name || '');
    }
    return data;
  } catch (e) {
    return null;
  }
}
function nameOnOrgList(list, username) {
  var u = String(username || '').toLowerCase();
  return (list || []).some(function (m) {
    var n = typeof m === 'string' ? m : (m && (m.username || m.name));
    return String(n || '').toLowerCase() === u;
  });
}
function orgAccess(org) {
  var a = (org && org.access) || {};
  try {
    var raw = JSON.parse(localStorage.getItem('guildora_access_' + (org && org.id)) || 'null');
    if (raw && raw.mode) a = Object.assign({}, a, raw);
  } catch (e) {}
  var mode = a.mode || 'group';
  if (mode !== 'rank' && mode !== 'invite' && mode !== 'approve' && mode !== 'members') mode = 'group';
  return { mode: mode, minRank: Number(a.minRank) || 1, minRankName: a.minRankName || '' };
}
function accessBundle(org) {
  var a = orgAccess(org);
  var members = (org && org.members) || [];
  var requests = (org && org.accessRequests) || [];
  try {
    var raw = JSON.parse(localStorage.getItem('guildora_access_' + org.id) || 'null');
    if (raw) {
      if (Array.isArray(raw.members)) members = raw.members;
      if (Array.isArray(raw.requests)) requests = raw.requests;
    }
  } catch (e) {}
  return { mode: a.mode, minRank: a.minRank, minRankName: a.minRankName, members: members, requests: requests };
}
function grantOrgPerson(org, username, roleId) {
  if (!org || !org.id) return null;
  var name = String(username || '').replace(/^@/, '').trim();
  if (!name) return null;
  var key = name.toLowerCase();
  var staff = Array.isArray(org.staff) ? org.staff.slice() : [];
  var next = [];
  var seen = false;
  staff.forEach(function (s) {
    var n = typeof s === 'string' ? s : (s && (s.username || s.name)) || '';
    if (String(n).toLowerCase() === key) {
      seen = true;
      next.push({ username: name, role: roleId || 'viewer' });
    } else next.push(s);
  });
  if (!seen) next.push({ username: name, role: roleId || 'viewer' });
  var members = Array.isArray(org.members) ? org.members.slice() : [];
  var listed = members.some(function (m) {
    var n = typeof m === 'string' ? m : (m && (m.username || m.name)) || '';
    return String(n).toLowerCase() === key;
  });
  if (!listed) members.push(name);
  var updated = updateOrgFields(org.id, { staff: next, members: members }) || org;
  updated.staff = next;
  updated.members = members;
  try { apiPatchOrg(org.id, { staff: next, members: members }); } catch (e) {}
  if (typeof orgStorePut === 'function') orgStorePut(org.id, 'staff', next);
  if (typeof publishOrgAccess === 'function') publishOrgAccess(updated);
  if (typeof pushMail === 'function') {
    pushMail(name, {
      title: 'Access updated',
      body: 'You can open ' + (org.name || 'the workspace') + (roleId === 'viewer' ? ' and view every channel.' : '.'),
      type: 'notice'
    });
  }
  return updated;
}
function publishOrgAccess(org) {
  if (!org || !org.id) return;
  var payload = {
    mode: (org.access && org.access.mode) || 'group',
    minRank: Number(org.access && org.access.minRank) || 1,
    minRankName: (org.access && org.access.minRankName) || '',
    members: org.members || [],
    requests: org.accessRequests || [],
    at: Date.now()
  };
  try { localStorage.setItem('guildora_access_' + org.id, JSON.stringify(payload)); } catch (e) {}
  if (typeof orgStorePut === 'function') orgStorePut(org.id, 'access', payload);
}
async function pullOrgAccess(org) {
  if (!org || !org.id || typeof orgStoreGet !== 'function') return null;
  var remote = await orgStoreGet(org.id, 'access');
  var staff = await orgStoreGet(org.id, 'staff');
  var fields = {};
  if (remote && remote.mode) {
    try { localStorage.setItem('guildora_access_' + org.id, JSON.stringify(remote)); } catch (e) {}
    fields.access = { mode: remote.mode, minRank: Number(remote.minRank) || 1, minRankName: remote.minRankName || '' };
    if (Array.isArray(remote.members)) fields.members = remote.members;
    if (Array.isArray(remote.requests)) fields.accessRequests = remote.requests;
  }
  if (Array.isArray(staff)) fields.staff = staff;
  if (Object.keys(fields).length && typeof updateOrgFields === 'function') updateOrgFields(org.id, fields);
  return remote;
}
function myStoredGroupRank(org) {
  if (!org) return null;
  try {
    var n = JSON.parse(localStorage.getItem('guildora_my_group_rank_' + org.id) || 'null');
    if (n == null || n === '') return null;
    n = Number(n);
    return isNaN(n) ? null : n;
  } catch (e) { return null; }
}
function userMayOpenOrg(org, username) {
  if (!org) return false;
  var u = String(username || '').toLowerCase();
  if (!u) return false;
  if (String(org.ownerUsername || '').toLowerCase() === u) return true;
  if (nameOnOrgList(org.staff || org.admins, u)) return true;
  var bundle = accessBundle(org);
  if (nameOnOrgList(bundle.members, u)) return true;
  if ((bundle.requests || []).some(function (r) {
    return String(r.username || '').toLowerCase() === u && r.status === 'approved';
  })) return true;
  if (bundle.mode === 'invite' || bundle.mode === 'approve' || bundle.mode === 'members') return false;
  var gid = String(org.groupId || '').replace(/\D/g, '');
  var inGroup = !!(gid && getMyGroupIds().map(String).indexOf(gid) >= 0);
  if (!inGroup) return false;
  if (bundle.mode === 'rank') {
    var mine = myStoredGroupRank(org);
    return mine != null && mine > 0 && mine >= bundle.minRank;
  }
  return true;
}
function orgAccessDenial(org, username) {
  var access = orgAccess(org);
  if (access.mode === 'invite') return 'This workspace is invite only. Ask the owner to add you.';
  if (access.mode === 'approve') return 'This workspace approves people first. Request access from the dashboard.';
  if (access.mode === 'members') return 'Only people the owner listed can open this workspace.';
  if (access.mode === 'rank') return 'This workspace is ' + (access.minRankName || ('rank ' + access.minRank)) + ' and above. Your Roblox rank is not high enough.';
  return 'You cannot open this workspace.';
}
async function guardOpenOrg(org, username) {
  if (!org) return false;
  var u = String(username || '').toLowerCase();
  if (String(org.ownerUsername || '').toLowerCase() === u) return true;
  if (nameOnOrgList(org.staff || org.admins, u) || nameOnOrgList(org.members, u)) return true;
  try {
    await Promise.race([
      (async function () {
        if (org.groupId && typeof refreshMyGroupRole === 'function') await refreshMyGroupRole(org);
        if (typeof pullOrgAccess === 'function') await pullOrgAccess(org);
      })(),
      new Promise(function (resolve) { setTimeout(resolve, 4000); })
    ]);
  } catch (e) {}
  var fresh = typeof getOrgById === 'function' ? getOrgById(org.id) : null;
  if (fresh) org = fresh;
  if (userMayOpenOrg(org, username)) return true;
  var mode = orgAccess(org).mode;
  if (mode === 'approve' && typeof updateOrgFields === 'function') {
    var ask = typeof guildoraConfirm === 'function'
      ? await guildoraConfirm('This workspace approves people first. Send a request?', 'Request access')
      : false;
    if (ask) {
      var reqs = (org.accessRequests || []).slice();
      var u = String(username || '').toLowerCase();
      if (!reqs.some(function (r) { return String(r.username || '').toLowerCase() === u && r.status === 'pending'; })) {
        reqs.push({ username: username, at: Date.now(), status: 'pending' });
        updateOrgFields(org.id, { accessRequests: reqs });
        try { apiPatchOrg(org.id, { accessRequests: reqs }); } catch (e2) {}
        if (typeof pushMail === 'function' && org.ownerUsername) {
          pushMail(org.ownerUsername, { title: 'Access request', body: '@' + username + ' wants to open ' + (org.name || 'your workspace') + '.', type: 'notice' });
        }
      }
      if (typeof guildoraAlert === 'function') guildoraAlert('Request sent to the owner.', 'Access');
    }
    return false;
  }
  if (typeof guildoraAlert === 'function') guildoraAlert(orgAccessDenial(org, username), 'Access');
  return false;
}
function applySharedAccount(state) {
  if (!state || !state.members) return;
  Object.keys(state.members).forEach(function (k) {
    var m = state.members[k];
    if (m && Array.isArray(m.badges) && typeof setUserBadges === 'function') setUserBadges(m.username || k, m.badges);
  });
  var me = typeof getUser === 'function' ? getUser() : '';
  if (!me) return;
  var rec = state.members[String(me).toLowerCase()];
  if (!rec) return;
  if (rec.userPlan === 'Pro' && typeof setUserPerk === 'function') setUserPerk(me, { plan: 'Pro', active: true, billing: 'gifted', source: 'gifted' });
  if (rec.userPlan === 'Free' && typeof setUserPerk === 'function') setUserPerk(me, { plan: 'Free', active: false, source: 'free' });
  if (rec.orgPlan && typeof setAccountPlan === 'function') {
    setAccountPlan(me, {
      plan: rec.orgPlan,
      billing: rec.orgPlan === 'Free' ? 'none' : 'gifted',
      source: rec.orgPlan === 'Free' ? 'free' : 'gifted',
      active: true
    });
  }
  if (typeof guildoraMemberPatch === 'function') {
    guildoraMemberPatch(me, { banned: !!rec.banned, banReason: rec.banReason || '' });
  }
}
function platformAdminInOrg(org, username) {
  if (!org || typeof isPlatformAdmin !== 'function' || !isPlatformAdmin(username)) return false;
  var u = String(username || '').toLowerCase();
  if ((org.ownerUsername || '').toLowerCase() === u) return false;
  if (typeof userInRobloxGroup === 'function' && userInRobloxGroup(org)) return false;
  var members = (org.members || []).map(function (m) { return String(m).toLowerCase(); });
  return members.indexOf(u) < 0;
}
function setCurrentOrgId(id) {
  sessionStorage.setItem('guildora_current_org', String(id));
}
function getOrgById(id) {
  return loadPlatformOrgs().find(function (o) { return String(o.id) === String(id); }) || null;
}
function getCurrentOrg() {
  const id = sessionStorage.getItem('guildora_current_org');
  if (!id) return null;
  return loadPlatformOrgs().find(o => String(o.id) === String(id)) || null;
}
function deleteOrg(orgId, username) {
  const all = loadPlatformOrgs();
  const org = all.find(o => String(o.id) === String(orgId));
  if (!org) return false;
  if ((org.ownerUsername || '').toLowerCase() !== (username || '').toLowerCase() && !isAdmin(username)) return false;
  savePlatformOrgs(all.filter(o => String(o.id) !== String(orgId)));
  if (sessionStorage.getItem('guildora_current_org') === String(orgId)) {
    sessionStorage.removeItem('guildora_current_org');
  }
  try { apiDeleteOrg(orgId); } catch (e) {}
  return true;
}

function initCursorGlow() {
  const glow = document.getElementById('cursor-glow');
  if (!glow) return;
  document.addEventListener('mousemove', e => {
    glow.style.left = e.clientX + 'px';
    glow.style.top = e.clientY + 'px';
  });
}
document.addEventListener('DOMContentLoaded', initCursorGlow);

function formatWhen(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
  if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
  return d.toLocaleDateString();
}
function timeGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}
function startOfWeek(d) {
  const x = new Date(d);
  const day = x.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  x.setDate(x.getDate() + diff);
  x.setHours(0, 0, 0, 0);
  return x;
}
function weekDays(anchor) {
  const start = startOfWeek(anchor);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

/* Roblox thumbnails */
async function fetchRobloxAvatar(username) {
  try {
    const u = encodeURIComponent(username);
    const idRes = await fetch('https://users.roblox.com/v1/usernames/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [username], excludeBannedUsers: false })
    });
    const idJson = await idRes.json();
    const id = idJson && idJson.data && idJson.data[0] && idJson.data[0].id;
    if (!id) return null;
    const t = await fetch('https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=' + id + '&size=150x150&format=Png&isCircular=false');
    const tj = await t.json();
    return tj && tj.data && tj.data[0] && tj.data[0].imageUrl;
  } catch (e) { return null; }
}
async function fetchGroupIcon(groupId) {
  try {
    const t = await fetch('/api/group-icon?groupId=' + encodeURIComponent(groupId));
    const data = await t.json();
    if (data && data.iconUrl) return data;
  } catch (e) {}
  return null;
}
/* ensureOrgIcon replaced below */
function orgIconHtml(org, size) {
  size = size || 40;
  if (org && org.iconUrl) {
    return '<img src="' + org.iconUrl + '" alt="" style="width:' + size + 'px;height:' + size + 'px;border-radius:10px;object-fit:cover">';
  }
  const letter = (org && org.name ? org.name[0] : '?').toUpperCase();
  return '<div style="width:' + size + 'px;height:' + size + 'px;border-radius:10px;background:linear-gradient(135deg,#3b82f6,#7c3aed);display:flex;align-items:center;justify-content:center;font-weight:800;color:#fff">' + letter + '</div>';
}

/* Modals */
function guildoraText(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
    return '&#' + c.charCodeAt(0) + ';';
  });
}
function guildoraAlert(message, title) {
  return new Promise(resolve => {
    const ov = document.createElement('div');
    ov.className = 'overlay active';
    ov.innerHTML = '<div class="modal" style="max-width:380px"><h2>' + guildoraText(title || 'Guildora') + '</h2><p style="margin:0.75rem 0 1.25rem;color:var(--text-muted);white-space:pre-wrap">' + guildoraText(message) + '</p><div class="modal-actions"><button class="btn btn-primary" type="button">OK</button></div></div>';
    document.body.appendChild(ov);
    ov.querySelector('button').onclick = () => { ov.remove(); resolve(); };
    ov.addEventListener('click', e => { if (e.target === ov) { ov.remove(); resolve(); } });
  });
}
function guildoraConfirm(message, title) {
  return new Promise(resolve => {
    const ov = document.createElement('div');
    ov.className = 'overlay active';
    ov.innerHTML = '<div class="modal" style="max-width:380px"><h2>' + guildoraText(title || 'Confirm') + '</h2><p style="margin:0.75rem 0 1.25rem;color:var(--text-muted);white-space:pre-wrap">' + guildoraText(message) + '</p><div class="modal-actions"><button class="btn btn-ghost" type="button" data-no>Cancel</button><button class="btn btn-primary" type="button" data-yes>Confirm</button></div></div>';
    document.body.appendChild(ov);
    ov.querySelector('[data-no]').onclick = () => { ov.remove(); resolve(false); };
    ov.querySelector('[data-yes]').onclick = () => { ov.remove(); resolve(true); };
  });
}
if (!window.__guildoraDialogs) {
  window.__guildoraDialogs = true;
  window.alert = function (message) {
    try { guildoraAlert(message, 'Guildora'); } catch (e) {}
  };
}

/* Standing / activity helpers */
function loadUserStanding(orgId, username) {
  try {
    const all = JSON.parse(localStorage.getItem('guildora_standing_' + orgId) || '{}');
    return all[(username || '').toLowerCase()] || { standing: 'Good', warns: [], bans: [], playtime: 0, afk: 0, total: 0, username: username };
  } catch (e) {
    return { standing: 'Good', warns: [], bans: [], playtime: 0, afk: 0, total: 0, username: username };
  }
}
function loadOrgSessions(orgId) {
  try { return JSON.parse(localStorage.getItem('guildora_sessions_' + orgId) || '[]'); }
  catch (e) { return []; }
}
function saveOrgSessions(orgId, list) {
  localStorage.setItem('guildora_sessions_' + orgId, JSON.stringify(list || []));
  if (typeof apiEnabled === 'function' && apiEnabled()) {
    api('/orgs/' + encodeURIComponent(orgId) + '/sessions', {
      method: 'PUT',
      body: JSON.stringify({ sessions: list || [] }),
    }).catch(function () {});
  }
}
async function syncOrgSessionsFromServer(orgId) {
  if (!apiEnabled()) return loadOrgSessions(orgId);
  try {
    const data = await api('/orgs/' + encodeURIComponent(orgId) + '/sessions');
    if (data && Array.isArray(data.sessions)) {
      localStorage.setItem('guildora_sessions_' + orgId, JSON.stringify(data.sessions));
      return data.sessions;
    }
  } catch (e) {
    console.warn('sessions sync', e);
  }
  return loadOrgSessions(orgId);
}
function loadOrgRanks(orgId) {
  try {
    const r = JSON.parse(localStorage.getItem('guildora_ranks_' + orgId) || 'null');
    if (r && r.length) return r;
  } catch (e) {}
  return [
    { id: 'owner', name: 'Owner', rank: 255, permissions: ['*'] },
    { id: 'admin', name: 'Admin', rank: 200, permissions: ['view_sessions','host_sessions','manage_modcalls','user_management','view_activity','manage_rules','view_settings','admin_panel','bypass_cooldown'] },
    { id: 'mod', name: 'Moderator', rank: 100, permissions: ['view_sessions','host_sessions','manage_modcalls','view_activity'] },
    { id: 'staff', name: 'Staff', rank: 50, permissions: ['view_sessions','view_activity'] },
    { id: 'member', name: 'Member', rank: 1, permissions: ['view_sessions','view_activity'] }
  ];
}
function saveOrgRanks(orgId, ranks) {
  localStorage.setItem('guildora_ranks_' + orgId, JSON.stringify(ranks));
  orgStorePut(orgId, 'ranks', ranks);
}
const PERMISSION_DEFS = [
  { id: 'view_sessions', label: 'View Sessions' },
  { id: 'host_sessions', label: 'Host / manage sessions' },
  { id: 'manage_modcalls', label: 'Mod calls' },
  { id: 'user_management', label: 'User management' },
  { id: 'view_activity', label: 'Activity & leaderboard' },
  { id: 'manage_rules', label: 'Edit rules' },
  { id: 'view_settings', label: 'Org settings' },
  { id: 'admin_panel', label: 'Admin panel' },
  { id: 'bypass_cooldown', label: 'Bypass rank cooldown' }
];
function loadCooldownSettings(orgId) {
  try {
    return Object.assign({ hours: 2, bypassable: true }, JSON.parse(localStorage.getItem('guildora_cd_settings_' + orgId) || '{}'));
  } catch (e) { return { hours: 2, bypassable: true }; }
}
function saveCooldownSettings(orgId, s) {
  localStorage.setItem('guildora_cd_settings_' + orgId, JSON.stringify(s));
  orgStorePut(orgId, 'cd_settings', s);
}
function orgCooldownSettings(org) {
  const stored = org && org.id ? loadCooldownSettings(org.id) : {};
  return {
    bypassable: stored.bypassable !== false,
    hours: stored.hours || 2
  };
}
function loadOrgCooldowns(orgId) {
  try { return JSON.parse(localStorage.getItem('guildora_cooldowns_' + orgId) || '{}'); }
  catch (e) { return {}; }
}
function saveOrgCooldowns(orgId, map) {
  localStorage.setItem('guildora_cooldowns_' + orgId, JSON.stringify(map));
  orgStorePut(orgId, 'cooldowns', map);
}
function getPromotionCooldown(orgId, username) {
  const map = loadOrgCooldowns(orgId);
  const row = map[(username || '').toLowerCase()];
  if (!row) return null;
  const left = (row.until || 0) - Date.now();
  if (left <= 0) return null;
  return { from: row.from, to: row.to, until: row.until, hoursLeft: Math.ceil(left / 3600000), at: row.at };
}
function setPromotionCooldown(orgId, username, fromRank, toRank, hours) {
  const map = loadOrgCooldowns(orgId);
  const h = hours == null ? 2 : hours;
  map[(username || '').toLowerCase()] = { from: fromRank, to: toRank, at: Date.now(), until: Date.now() + h * 3600000 };
  saveOrgCooldowns(orgId, map);
}
function defaultRankLadder() {
  return ['Guest','Cadet','Private','Corporal','Sergeant','Lieutenant','Captain','Major','Commander','General'];
}
function lockAndStartSession(orgId, sessionId) {
  const list = loadOrgSessions(orgId);
  const s = list.find(x => String(x.id) === String(sessionId));
  if (!s) return false;
  s.status = 'active'; s.phase = 'Briefing'; s.locked = true; s.startedAt = Date.now();
  s.phases = s.phases || [
    { name: 'Briefing', done: false },
    { name: 'Main', done: false },
    { name: 'Ranking', done: false },
    { name: 'Closing', done: false }
  ];
  saveOrgSessions(orgId, list);
  return true;
}
function toggleSessionPhase(orgId, sessionId, phaseName) {
  const list = loadOrgSessions(orgId);
  const s = list.find(x => String(x.id) === String(sessionId));
  if (!s || !s.phases) return false;
  const p = s.phases.find(x => x.name === phaseName);
  if (p) p.done = !p.done;
  s.phase = (s.phases.find(x => !x.done) || s.phases[s.phases.length - 1]).name;
  saveOrgSessions(orgId, list);
  return true;
}

function loadOrgSettings(orgId) {
  try {
    return Object.assign({
      theme: 'default',
      sessionTypes: ['Training', 'Shift', 'Tryout', 'CTF'],
      modcallClaimable: true,
      modcallAutoLog: true,
      requireReason: true
    }, JSON.parse(localStorage.getItem('guildora_org_settings_' + orgId) || '{}'));
  } catch (e) {
    return { theme: 'default', sessionTypes: ['Training', 'Shift', 'Tryout', 'CTF'], modcallClaimable: true, modcallAutoLog: true, requireReason: true };
  }
}
function saveOrgSettings(orgId, s) {
  localStorage.setItem('guildora_org_settings_' + orgId, JSON.stringify(s));
  orgStorePut(orgId, 'settings', s);
}

function updateOrgFields(orgId, fields) {
  const all = loadPlatformOrgs();
  const i = all.findIndex(o => String(o.id) === String(orgId));
  if (i < 0) return null;
  Object.assign(all[i], fields);
  savePlatformOrgs(all);
  return all[i];
}

function loadUserSettings(username) {
  const key = 'guildora_user_settings_' + String(username || getUser() || 'guest').toLowerCase();
  try {
    return Object.assign({
      premium: false,
      theme: 'default',
      customFrom: '#1e1b4b',
      customTo: '#3b82f6',
      customImage: ''
    }, JSON.parse(localStorage.getItem(key) || '{}'));
  } catch (e) {
    return { premium: false, theme: 'default', customFrom: '#1e1b4b', customTo: '#3b82f6', customImage: '' };
  }
}
function saveUserSettings(username, s) {
  const key = 'guildora_user_settings_' + String(username || getUser() || 'guest').toLowerCase();
  localStorage.setItem(key, JSON.stringify(s));
}
function isPremiumUser(username) {
  const s = loadUserSettings(username || getUser());
  if (s.premium) return true;
  const u = String(username || getUser() || '').toLowerCase();
  return ['gsdobie', 'bixqen'].includes(u);
}
function clearThemeClasses() {
  ['theme-gradient','theme-glass','theme-wave','theme-aura','theme-dark','theme-white','theme-custom'].forEach(c => {
    document.body.classList.remove(c);
  });
  document.body.style.backgroundImage = '';
  document.body.style.background = '';
  document.body.style.backgroundSize = '';
  document.body.style.backgroundPosition = '';
  document.body.style.backgroundAttachment = '';
}
function paintThemeName(theme, custom) {
  clearThemeClasses();
  if (!theme || theme === 'default') return;
  document.body.classList.add('theme-' + theme);
  if (theme === 'custom' && custom) {
    document.body.classList.add('theme-custom');
    if (custom.customImage) {
      document.body.style.backgroundImage = 'linear-gradient(rgba(6,8,14,0.55), rgba(6,8,14,0.75)), url(' + custom.customImage + ')';
      document.body.style.backgroundSize = 'cover';
      document.body.style.backgroundPosition = 'center';
      document.body.style.backgroundAttachment = 'fixed';
    } else if (custom.customFrom && custom.customTo) {
      document.body.style.background = 'linear-gradient(155deg, ' + custom.customFrom + ', ' + custom.customTo + ')';
    }
  }
}
/** Org-wide theme: Pro/Guild+ only. Affects everyone viewing the org. */
function applyOrgTheme(org) {
  const plan = normalizeOrgPlan((org && typeof effectiveOrgPlan === 'function') ? effectiveOrgPlan(org, org.ownerUsername) : ((org && org.plan) || 'Free'));
  const settings = org && org.id ? loadOrgSettings(org.id) : {};
  let theme = settings.theme || 'default';
  const isPro = plan === 'Premium' || plan === 'Pro' || plan === 'Guild+' || plan === 'Plus' || plan === 'Ultimate';
  const isPlus = plan === 'Guild+' || plan === 'Plus' || plan === 'Ultimate';
  if (!isPro) theme = 'default';
  if ((theme === 'custom' || theme === 'aura') && !isPlus) theme = isPro ? 'gradient' : 'default';
  if (['dark','white','gradient','glass','wave'].includes(theme) && !isPro) theme = 'default';
  paintThemeName(theme, {
    customFrom: settings.customFrom,
    customTo: settings.customTo,
    customImage: settings.customImage
  });
}
/** Personal theme: Premium user perk only. Affects only this user (dashboard + override). */


function isPlatformAdmin(username) {
  return isAdmin(username || getUser());
}
function loadPlatformMeta() {
  try {
    return Object.assign({
      bannedOrgs: {},
      verifiedUsers: {}
    }, JSON.parse(localStorage.getItem('guildora_platform_meta') || '{}'));
  } catch (e) {
    return { bannedOrgs: {}, verifiedUsers: {} };
  }
}
function savePlatformMeta(m) {
  localStorage.setItem('guildora_platform_meta', JSON.stringify(m));
}
function setOrgFlags(orgId, flags) {
  const all = loadPlatformOrgs();
  const i = all.findIndex(o => String(o.id) === String(orgId));
  if (i < 0) return null;
  Object.assign(all[i], flags);
  savePlatformOrgs(all);
  try { apiPatchOrg(orgId, flags); } catch (e) {}
  return all[i];
}
function banOrg(orgId, reason, by) {
  const meta = loadPlatformMeta();
  meta.bannedOrgs = meta.bannedOrgs || {};
  meta.bannedOrgs[String(orgId)] = { reason: reason || 'Banned', by: by || getUser(), at: Date.now() };
  savePlatformMeta(meta);
  return setOrgFlags(orgId, { banned: true, banReason: reason || 'Banned' });
}
function unbanOrg(orgId) {
  const meta = loadPlatformMeta();
  if (meta.bannedOrgs) delete meta.bannedOrgs[String(orgId)];
  savePlatformMeta(meta);
  return setOrgFlags(orgId, { banned: false, banReason: '' });
}
function removeOrgHard(orgId) {
  const all = loadPlatformOrgs().filter(o => String(o.id) !== String(orgId));
  savePlatformOrgs(all);
  const meta = loadPlatformMeta();
  if (meta.bannedOrgs) delete meta.bannedOrgs[String(orgId)];
  savePlatformMeta(meta);
  if (sessionStorage.getItem('guildora_current_org') === String(orgId)) {
    sessionStorage.removeItem('guildora_current_org');
  }
}

function getServerStatus() {
  try {
    const s = JSON.parse(localStorage.getItem('guildora_server_status') || '{}');
    return Object.assign({ online: true, message: '' }, s);
  } catch (e) { return { online: true, message: '' }; }
}
function setServerStatus(online, message) {
  localStorage.setItem('guildora_server_status', JSON.stringify({ online: !!online, message: message || '', at: Date.now() }));
}
function loadAppeals() {
  try { return JSON.parse(localStorage.getItem('guildora_appeals') || '[]'); }
  catch (e) { return []; }
}
function saveAppeals(a) { localStorage.setItem('guildora_appeals', JSON.stringify(a)); }
function loadMailbox(username) {
  const key = 'guildora_mail_' + String(username || '').toLowerCase();
  try { return JSON.parse(localStorage.getItem(key) || '[]'); }
  catch (e) { return []; }
}
function saveMailbox(username, list) {
  const key = 'guildora_mail_' + String(username || '').toLowerCase();
  localStorage.setItem(key, JSON.stringify(list));
}
function pushMail(username, mail) {
  if (!username) return null;
  const list = loadMailbox(username);
  const item = Object.assign({
    id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    read: false,
    at: Date.now()
  }, mail || {});
  list.unshift(item);
  saveMailbox(username, list.slice(0, 200));
  try { if (window.GuildoraMail && GuildoraMail.refresh) GuildoraMail.refresh(); } catch (e) {}
  return item;
}
function markMailRead(username, id) {
  const list = loadMailbox(username).map(m => String(m.id) === String(id) ? Object.assign({}, m, { read: true }) : m);
  saveMailbox(username, list);
}
function markAllMailRead(username) {
  saveMailbox(username, loadMailbox(username).map(m => Object.assign({}, m, { read: true })));
}
function deleteMail(username, id) {
  saveMailbox(username, loadMailbox(username).filter(m => String(m.id) !== String(id)));
}
function unreadMailCount(username) {
  return loadMailbox(username).filter(m => !m.read).length;
}

/** User badge types: verified, verified_owner, alliance, icon, hammer (founders/devs) */
function getUserBadges(username) {
  const meta = loadPlatformMeta();
  meta.userBadges = meta.userBadges || {};
  return meta.userBadges[String(username || '').toLowerCase()] || [];
}
function setUserBadges(username, badges) {
  const meta = loadPlatformMeta();
  meta.userBadges = meta.userBadges || {};
  const key = String(username || '').toLowerCase();
  meta.userBadges[key] = badges || [];
  if (meta.userBadges[key].length === 0) delete meta.userBadges[key];
  // keep verifiedUsers in sync for simple verified
  meta.verifiedUsers = meta.verifiedUsers || {};
  if (badges && badges.includes('verified')) meta.verifiedUsers[key] = { at: Date.now(), by: getUser() };
  else delete meta.verifiedUsers[key];
  savePlatformMeta(meta);
}
function grantUserBadge(username, badge) {
  const list = getUserBadges(username);
  if (!list.includes(badge)) list.push(badge);
  setUserBadges(username, list);
}
function revokeUserBadge(username, badge) {
  setUserBadges(username, getUserBadges(username).filter(b => b !== badge));
}
function isUserVerified(username) {
  const b = getUserBadges(username);
  if (b.includes('verified') || b.includes('verified_owner') || b.includes('hammer')) return true;
  const meta = loadPlatformMeta();
  return !!(meta.verifiedUsers && meta.verifiedUsers[String(username || '').toLowerCase()]);
}
function userBadgeHtml(username) {
  const badges = getUserBadges(username);
  // legacy verifiedUsers
  const meta = loadPlatformMeta();
  if (meta.verifiedUsers && meta.verifiedUsers[String(username || '').toLowerCase()] && !badges.includes('verified')) {
    badges.push('verified');
  }
  if (!badges.length) return '';
  const icons = {
    verified: '<span class="ubadge ub-verified" title="Verified">✓</span>',
    verified_owner: '<span class="ubadge ub-owner" title="Verified Owner"><svg viewBox="0 0 24 24" width="14" height="14"><path fill="currentColor" d="M12 2l2.4 7.4H22l-6 4.6 2.3 7-6.3-4.6L5.7 21l2.3-7-6-4.6h7.6z"/></svg></span>',
    alliance: '<span class="ubadge ub-alliance" title="Alliance"><svg viewBox="0 0 24 24" width="14" height="14"><path fill="currentColor" d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3zm0 2.18l6 2.25v4.66c0 3.93-2.67 7.61-6 8.63-3.33-1.02-6-4.7-6-8.63V6.43l6-2.25z"/></svg></span>',
    icon: '<span class="ubadge ub-icon" title="Icon"><svg viewBox="0 0 24 24" width="14" height="14"><path fill="currentColor" d="M12 2a10 10 0 100 20 10 10 0 000-20zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg></span>',
    hammer: '<span class="ubadge ub-hammer" title="Founder / Developer"><svg viewBox="0 0 24 24" width="14" height="14"><path fill="currentColor" d="M2 19.5L12.5 9l2.5 2.5L4.5 22 2 19.5zM14.7 2.3l7 7-1.4 1.4-1.8-1.8-2.1 2.1 1.4 1.4-1.4 1.4-1.4-1.4-2.1 2.1 1.8 1.8-1.4 1.4-7-7 1.4-1.4 1.8 1.8 2.1-2.1-1.4-1.4 1.4-1.4 1.4 1.4 2.1-2.1-1.8-1.8 1.4-1.4z"/></svg></span>'
  };
  return badges.map(b => icons[b] || '').join('');
}
function orgBadgeHtml(org) {
  if (!org) return '';
  let h = '';
  if (org.verified) h += '<span class="obadge ob-verified" title="Verified community"><svg viewBox="0 0 24 24" width="16" height="16"><circle cx="12" cy="12" r="10" fill="#3b82f6"/><path d="M7 12.5l3 3 7-7" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  if (org.business) h += '<span class="obadge ob-business" title="Business community"><svg viewBox="0 0 24 24" width="16" height="16" aria-label="Business"><path fill="#94a3b8" d="M4 21h16v-2H4v2zm2-4h2v-3h2v3h2v-3h2v3h2v-3h2v3h2V9l-8-5-8 5v8h2v-3h2v3zm8-8h2v2h-2V9zm-4 0h2v2h-2V9zm0 3h2v2h-2v-2zm4 0h2v2h-2v-2z"/></svg></span>';
  if (org.banned) h += '<span class="badge-banned" title="Banned">Banned</span>';
  return h;
}

function celebrate(title, body) {
  return new Promise(function(resolve) {
    fireConfetti();
    const ov = document.createElement('div');
    ov.className = 'overlay active';
    ov.innerHTML = '<div class="modal notice-modal" style="max-width:400px;text-align:center">' +
      '<div class="notice-icon">✦</div>' +
      '<h2 style="margin:0.5rem 0">' + (title || 'Notice') + '</h2>' +
      '<p style="color:var(--text-muted);margin-bottom:1.25rem">' + (body || '') + '</p>' +
      '<button class="btn btn-yellow" type="button">Awesome</button></div>';
    document.body.appendChild(ov);
    ov.querySelector('button').onclick = function() { ov.remove(); resolve(); };
  });
}
function fireConfetti() {
  const colors = ['#3b82f6', '#fbbf24', '#a855f7', '#34d399', '#f472b6', '#60a5fa'];
  for (let i = 0; i < 48; i++) {
    const el = document.createElement('div');
    el.className = 'confetti-piece';
    el.style.left = Math.random() * 100 + 'vw';
    el.style.background = colors[i % colors.length];
    el.style.animationDelay = (Math.random() * 0.4) + 's';
    el.style.transform = 'rotate(' + (Math.random() * 360) + 'deg)';
    document.body.appendChild(el);
    setTimeout(function() { el.remove(); }, 2800);
  }
}
function checkOrgCelebration(org, username) {
  if (!org || !username) return;
  const isOwner = (org.ownerUsername || '').toLowerCase() === String(username).toLowerCase();
  if (!isOwner) return;
  const key = 'guildora_seen_org_' + org.id + '_' + String(username).toLowerCase();
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) {}
  if (org.verified && !seen.verified) {
    seen.verified = true;
    localStorage.setItem(key, JSON.stringify(seen));
    celebrate('Your community has been Verified!', (org.name || 'Your organization') + ' now shows a verified check for everyone.');
  } else if (org.business && !seen.business) {
    seen.business = true;
    localStorage.setItem(key, JSON.stringify(seen));
    celebrate('Your community is Business!', (org.name || 'Your organization') + ' now shows the business mark.');
  }
}
function checkUserCelebration(username) {
  if (!username) return;
  const key = 'guildora_seen_user_' + String(username).toLowerCase();
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) {}
  const badges = getUserBadges(username);
  const meta = loadPlatformMeta();
  if (meta.verifiedUsers && meta.verifiedUsers[String(username).toLowerCase()] && !badges.includes('verified')) badges.push('verified');
  if ((badges.includes('verified') || badges.includes('verified_owner') || badges.includes('hammer')) && !seen.verified) {
    seen.verified = true;
    localStorage.setItem(key, JSON.stringify(seen));
    celebrate('You are verified!', 'Your profile now shows special badges next to your name.');
  }
}

function showGate(message, title, onOk) {
  return new Promise(function(resolve) {
    const ov = document.createElement('div');
    ov.className = 'overlay active';
    ov.innerHTML = '<div class="modal" style="max-width:420px">' +
      '<h2>' + (title || 'Guildora') + '</h2>' +
      '<p style="color:var(--text-muted);margin:0.75rem 0 1.25rem;line-height:1.5">' + message + '</p>' +
      '<div class="modal-actions"><button class="btn btn-yellow" type="button">Okay</button></div></div>';
    document.body.appendChild(ov);
    ov.querySelector('button').onclick = function() {
      ov.remove();
      if (onOk) onOk();
      resolve();
    };
  });
}

function setUserVerified(username, on) {
  if (on) grantUserBadge(username, 'verified');
  else revokeUserBadge(username, 'verified');
}

async function syncAccountPlanFromServer(username) {
  if (!apiEnabled()) return null;
  const u = username || getUser();
  if (!u) return null;
  try {
    const data = await api('/billing/plan?user=' + encodeURIComponent(u));
    if (data && data.plan) {
      const p = data.plan;
      // Don't overwrite admin local override incorrectly
      if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(u)) {
        var keepUlt = (p && (p.plan === 'Ultimate' || p.plan === 'Guild Ultimate')) || normalizeOrgPlan(getAccountPlan(u).plan) === 'Ultimate';
        setAccountPlan(u, Object.assign({}, p, { plan: keepUlt ? 'Ultimate' : 'Guild+', source: 'admin', active: true }));
      } else {
        setAccountPlan(u, p);
      }
      if (typeof syncOwnedOrgsToAccountPlan === 'function' && p.plan && p.plan !== 'Free' && accountPlanIsPaidOrGranted(p)) {
        syncOwnedOrgsToAccountPlan(u);
      }
      return p;
    }
  } catch (e) {
    console.warn('syncAccountPlanFromServer', e);
  }
  return null;
}

async function fetchBillingSettings() {
  if (!apiEnabled()) return { freeMode: false };
  try {
    const data = await api('/billing/settings');
    return (data && data.settings) || { freeMode: false };
  } catch (e) { return { freeMode: false }; }
}
async function setBillingSettings(settings) {
  return api('/billing/settings', { method: 'PUT', body: JSON.stringify(settings || {}) });
}
async function claimFreePlan(plan, billing) {
  if (billing === 'forever') throw new Error('Permanent plans are no longer sold.');
  if (plan === 'Ultimate' || plan === 'Guild Ultimate') throw new Error('Guild Ultimate is only given by a platform admin.');
  const apiPlan = plan === 'Premium' ? 'Pro' : plan;
  return api('/billing/claim-free', {
    method: 'POST',
    body: JSON.stringify({ plan: apiPlan, billing: billing || 'monthly', product: plan }),
  });
}
async function startCheckout(plan, billing) {
  if (billing === 'forever') throw new Error('Permanent plans are no longer sold.');
  if (plan === 'Ultimate' || plan === 'Guild Ultimate') throw new Error('Guild Ultimate is only given by a platform admin.');
  if (!apiEnabled()) throw new Error('API offline');
  try { sessionStorage.setItem('guildora_checkout_plan', plan); } catch (e) {}
  const origin = (location.hostname === 'guildora.online' || location.hostname.endsWith('.guildora.online'))
    ? 'https://guildora.online'
    : location.origin;
  const apiPlan = plan === 'Premium' ? 'Pro' : plan;
  var annual = billing === 'annual';
  var amount = annual
    ? (plan === 'Guild+' || plan === 'Plus' ? 11000 : 5500)
    : (plan === 'Guild+' || plan === 'Plus' ? 1000 : (plan === 'Pro' || plan === 'UserPro' ? 300 : 500));
  const successUrl = origin + '/pricing?paid=1&session_id={CHECKOUT_SESSION_ID}';
  const cancelUrl = origin + '/pricing?canceled=1';
  var orgId = '';
  try { orgId = sessionStorage.getItem('guildora_checkout_org') || ''; } catch (e1) {}
  const data = await api('/billing/checkout', {
    method: 'POST',
    body: JSON.stringify({
      plan: apiPlan,
      billing: billing,
      origin: origin,
      product: plan,
      amount: amount,
      orgId: orgId,
      successUrl: successUrl,
      cancelUrl: cancelUrl,
      success_url: successUrl,
      cancel_url: cancelUrl
    }),
  });
  if (!data || !data.url) throw new Error((data && data.error) || 'No checkout URL');
  return data.url;
}

function applyPurchasedPlan(username, requestedPlan, serverPlan) {
  const who = username || getUser();
  const want = requestedPlan || (serverPlan && (serverPlan.product || serverPlan.plan)) || '';
  if (want === 'Pro' || want === 'UserPro') {
    setUserPerk(who, {
      plan: 'Pro',
      active: true,
      billing: (serverPlan && serverPlan.billing) || 'monthly',
      source: (serverPlan && serverPlan.source) || 'paid'
    });
    return getUserPerk(who);
  }
  const orgPlan = (want === 'Ultimate' || want === 'Guild Ultimate') ? 'Ultimate'
    : (want === 'Guild+' || want === 'Plus' || want === 'Guild Plus') ? 'Guild+' : 'Premium';
  var target = '';
  try { target = sessionStorage.getItem('guildora_checkout_org') || ''; } catch (e) {}
  assignPurchasedOrgPlan(who, orgPlan, (serverPlan && serverPlan.billing) || 'monthly', target);
  try { sessionStorage.removeItem('guildora_checkout_org'); } catch (e2) {}
  return { plan: orgPlan };
}

async function confirmCheckoutSession(sessionId) {
  if (!apiEnabled()) throw new Error('API offline');
  return api('/billing/confirm', {
    method: 'POST',
    body: JSON.stringify({ sessionId: sessionId }),
  });
}

function getAccountPlan(username) {
  const key = 'guildora_account_plan_' + String(username || getUser() || '').toLowerCase();
  const u = String(username || getUser() || '').toLowerCase();
  // Platform admins always have Guild+
  if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(u)) {
    try {
      const stored = JSON.parse(localStorage.getItem(key) || '{}');
      var keepUltimate = stored && stored.plan === 'Ultimate';
      return Object.assign({
        plan: keepUltimate ? 'Ultimate' : 'Guild+',
        billing: 'admin',
        source: 'admin',
        foreverOrgId: null,
        active: true
      }, stored, { plan: keepUltimate ? 'Ultimate' : 'Guild+', source: stored.source || 'admin', active: true, billing: stored.billing || 'admin' });
    } catch (e) {
      return { plan: 'Guild+', billing: 'admin', source: 'admin', foreverOrgId: null, active: true };
    }
  }
  try {
    return Object.assign({
      plan: 'Free',
      billing: 'none',
      source: 'free',
      foreverOrgId: null,
      active: true
    }, JSON.parse(localStorage.getItem(key) || '{}'));
  } catch (e) {
    return { plan: 'Free', billing: 'none', source: 'free', foreverOrgId: null, active: true };
  }
}
function accountPlanIsPaidOrGranted(acct) {
  if (!acct) return false;
  if (acct.source === 'paid' || acct.source === 'gifted' || acct.source === 'admin') return true;
  if (acct.billing === 'admin' || acct.billing === 'gifted' || acct.billing === 'forever') return true;
  // Active non-free plan (paid/gifted before source field existed)
  if (acct.active !== false && acct.plan && acct.plan !== 'Free') return true;
  return false;
}
function grantAccountPlan(targetUsername, plan, opts) {
  opts = opts || {};
  const actor = opts.by || (typeof getUser === 'function' ? getUser() : '');
  if (!isPlatformAdmin(actor)) {
    throw new Error('Only platform admins can grant plans');
  }
  var raw = plan || 'Pro';
  var orgLevel = null;
  if (raw === 'Ultimate' || raw === 'Guild Ultimate') orgLevel = 'Ultimate';
  else if (raw === 'Guild+' || raw === 'Plus' || raw === 'Guild Plus') orgLevel = 'Guild+';
  else if (raw === 'Premium') orgLevel = 'Premium';
  setAccountPlan(targetUsername, {
    plan: orgLevel || (raw === 'Free' ? 'Free' : 'Pro'),
    billing: opts.billing || 'gifted',
    source: 'gifted',
    active: true,
    foreverOrgId: opts.foreverOrgId || null,
    grantedBy: actor,
    grantedAt: Date.now()
  });
  if (orgLevel && typeof loadPlatformOrgs === 'function') {
    var all = loadPlatformOrgs();
    var who = String(targetUsername || '').toLowerCase();
    var changed = false;
    all.forEach(function (o) {
      if (!o || String(o.ownerUsername || '').toLowerCase() !== who) return;
      o.plan = orgLevel;
      o.planBilling = opts.billing || 'gifted';
      o.planSource = 'gifted';
      changed = true;
      try { apiPatchOrg(o.id, { plan: orgLevel, planBilling: 'gifted', planSource: 'gifted' }); } catch (e1) {}
    });
    if (changed) savePlatformOrgs(all);
  }
  if (typeof syncOwnedOrgsToAccountPlan === 'function') syncOwnedOrgsToAccountPlan(targetUsername);
  return getAccountPlan(targetUsername);
}
function setAccountPlan(username, data) {
  const key = 'guildora_account_plan_' + String(username || getUser() || '').toLowerCase();
  const cur = getAccountPlan(username);
  localStorage.setItem(key, JSON.stringify(Object.assign({}, cur, data, { updatedAt: Date.now() })));
}
function planRank(p) {
  p = normalizeOrgPlan(p);
  if (p === 'Ultimate') return 3;
  if (p === 'Guild+') return 2;
  if (p === 'Premium') return 1;
  return 0;
}
function higherPlan(a, b) {
  return planRank(a) >= planRank(b) ? normalizeOrgPlan(a || 'Free') : normalizeOrgPlan(b || 'Free');
}
function effectiveOrgPlan(org, username) {
  if (!org) return 'Free';
  var orgPlan = normalizeOrgPlan(org.plan || 'Free');
  var owner = org.ownerUsername || '';
  if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(owner)) {
    var adminAcct = getAccountPlan(owner);
    if (adminAcct && normalizeOrgPlan(adminAcct.plan) === 'Ultimate') return 'Ultimate';
    return higherPlan(orgPlan, 'Guild+');
  }
  var acct = getAccountPlan(owner);
  var gifted = 'Free';
  if (acct && accountPlanIsPaidOrGranted(acct) && (acct.source === 'gifted' || acct.source === 'admin' || acct.billing === 'gifted' || acct.billing === 'admin')) {
    var g = normalizeOrgPlan(acct.plan);
    if (g === 'Premium' || g === 'Guild+' || g === 'Ultimate') gifted = g;
  }
  if (acct && acct.foreverOrgId && String(acct.foreverOrgId) === String(org.id) && accountPlanIsPaidOrGranted(acct)) {
    gifted = higherPlan(gifted, acct.plan);
  }
  return higherPlan(orgPlan, gifted);
}
function planSeatKey(username) {
  return 'guildora_plan_seats_' + String(username || (typeof getUser === 'function' ? getUser() : '') || '').toLowerCase();
}
function listPlanSeats(username) {
  try { return JSON.parse(localStorage.getItem(planSeatKey(username)) || '[]'); } catch (e) { return []; }
}
function savePlanSeats(username, seats) {
  localStorage.setItem(planSeatKey(username), JSON.stringify(seats || []));
}
function addPlanSeat(username, plan, billing) {
  var seats = listPlanSeats(username);
  var seat = { id: 'seat_' + Date.now(), plan: normalizeOrgPlan(plan), billing: billing || 'monthly', createdAt: Date.now() };
  seats.push(seat);
  savePlanSeats(username, seats);
  return seat;
}
function takePlanSeat(username, seatId) {
  var seats = listPlanSeats(username);
  var found = null;
  var next = seats.filter(function (s) {
    if (!found && String(s.id) === String(seatId)) { found = s; return false; }
    return true;
  });
  if (found) savePlanSeats(username, next);
  return found;
}
function assignPurchasedOrgPlan(username, plan, billing, orgId) {
  plan = normalizeOrgPlan(plan);
  if (orgId) {
    var all = loadPlatformOrgs();
    var hit = false;
    all.forEach(function (o) {
      if (String(o.id) === String(orgId)) {
        o.plan = plan;
        o.planBilling = billing || 'monthly';
        hit = true;
      }
    });
    if (hit) {
      savePlatformOrgs(all);
      return { applied: true, plan: plan };
    }
  }
  addPlanSeat(username, plan, billing);
  return { applied: false, plan: plan };
}
function primaryOrgKey(username) {
  return 'guildora_primary_org_' + String(username || '').toLowerCase();
}
function getPrimaryOrgId(username) {
  return localStorage.getItem(primaryOrgKey(username || (typeof getUser === 'function' ? getUser() : ''))) || '';
}
function setPrimaryOrgId(username, orgId) {
  localStorage.setItem(primaryOrgKey(username), String(orgId || ''));
}
function syncOwnedOrgsToAccountPlan(username) {
  const acct = getAccountPlan(username);
  if (!acct || !acct.foreverOrgId || !acct.plan || acct.plan === 'Free') return;
  const all = loadPlatformOrgs();
  let changed = false;
  all.forEach(function (o) {
    if (String(o.id) === String(acct.foreverOrgId) && o.plan !== acct.plan) {
      o.plan = normalizeOrgPlan(acct.plan);
      changed = true;
    }
  });
  if (changed) savePlatformOrgs(all);
}

async function ensureOrgIcon(org) {
  if (!org) return org;
  if (org.iconUrl) return org;
  const gid = String(org.groupId || '').replace(/\D/g, '');
  if (!gid) return org;
  try {
    const info = await fetchGroupIcon(gid);
    if (info && info.iconUrl) {
      org.iconUrl = info.iconUrl;
      if (info.name) org.groupName = info.name;
      const all = loadPlatformOrgs();
      const i = all.findIndex(function(o) { return String(o.id) === String(org.id); });
      if (i >= 0) {
        all[i].iconUrl = org.iconUrl;
        if (org.groupName) all[i].groupName = org.groupName;
        savePlatformOrgs(all);
      }
      try {
        if (typeof apiPatchOrg === 'function') {
          apiPatchOrg(org.id, { iconUrl: org.iconUrl, groupName: org.groupName });
        }
      } catch (e) {}
    }
  } catch (e) {}
  return org;
}

(function initUserAvatarGlobal() {
  function run() {
    try {
      if (typeof getUser === 'function' && getUser()) {
        if (typeof refreshUserAvatarFromServer === 'function') refreshUserAvatarFromServer();
        else if (typeof paintUserChip === 'function') paintUserChip();
      }
    } catch (e) {}
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
})();

function loadOrgModcalls(orgId) {
  try { return JSON.parse(localStorage.getItem('guildora_modcalls_' + orgId) || '[]'); }
  catch (e) { return []; }
}
function saveOrgModcalls(orgId, list) {
  localStorage.setItem('guildora_modcalls_' + orgId, JSON.stringify(list || []));
  if (typeof apiEnabled === 'function' && apiEnabled()) {
    api('/orgs/' + encodeURIComponent(orgId) + '/modcalls', {
      method: 'PUT',
      body: JSON.stringify({ modcalls: list || [] }),
    }).catch(function(){});
  }
}
function loadOrgRules(orgId) {
  try { return JSON.parse(localStorage.getItem('guildora_rules_' + orgId) || '[]'); }
  catch (e) { return []; }
}
function saveOrgRules(orgId, rules) {
  localStorage.setItem('guildora_rules_' + orgId, JSON.stringify(rules || []));
  orgStorePut(orgId, 'rules', rules || []);
}
function loadOrgActivity(orgId) {
  try { return JSON.parse(localStorage.getItem('guildora_activity_' + orgId) || '[]'); }
  catch (e) { return []; }
}
function saveOrgActivity(orgId, list) {
  localStorage.setItem('guildora_activity_' + orgId, JSON.stringify(list || []));
  orgStorePut(orgId, 'activity', list || []);
}
function loadOrgHistory(orgId) {
  try { return JSON.parse(localStorage.getItem('guildora_history_' + orgId) || '[]'); }
  catch (e) { return []; }
}
function saveOrgHistory(orgId, list) {
  localStorage.setItem('guildora_history_' + orgId, JSON.stringify(list || []));
  orgStorePut(orgId, 'history', list || []);
}
function loadOrgServers(orgId) {
  try { return JSON.parse(localStorage.getItem('guildora_servers_' + orgId) || '[]'); }
  catch (e) { return []; }
}
function saveOrgServers(orgId, list) {
  localStorage.setItem('guildora_servers_' + orgId, JSON.stringify(list || []));
  orgStorePut(orgId, 'servers', list || []);
}


function rankBindLimit(plan) {
  plan = normalizeOrgPlan(plan || 'Free');
  if (plan === 'Ultimate') return 500;
  if (plan === 'Guild+') return 244;
  if (plan === 'Premium') return 40;
  return 15;
}
function getUserPerk(username) {
  const u = String(username || (typeof getUser === 'function' ? getUser() : '') || '').toLowerCase();
  if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(u)) return 'Pro';
  try {
    const p = JSON.parse(localStorage.getItem('guildora_user_perk_' + u) || '{}');
    if (p && p.active && p.plan === 'Pro') return 'Pro';
  } catch (e) {}
  return 'Free';
}
function setUserPerk(username, data) {
  const u = String(username || '').toLowerCase();
  localStorage.setItem('guildora_user_perk_' + u, JSON.stringify(Object.assign({ plan: 'Free', active: false }, data, { updatedAt: Date.now() })));
}
function loadRankBinds(orgId) {
  try {
    const raw = localStorage.getItem('guildora_rank_binds_' + orgId);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  try {
    const s = loadOrgSettings(orgId);
    if (s && Array.isArray(s.rankBinds)) return s.rankBinds;
  } catch (e2) {}
  return [];
}
async function saveRankBinds(orgId, binds) {
  binds = Array.isArray(binds) ? binds : [];
  localStorage.setItem('guildora_rank_binds_' + orgId, JSON.stringify(binds));
  const s = typeof loadOrgSettings === 'function' ? loadOrgSettings(orgId) : {};
  s.rankBinds = binds;
  localStorage.setItem('guildora_org_settings_' + orgId, JSON.stringify(s));
  if (typeof orgStorePut === 'function') {
    await orgStorePut(orgId, 'rankbinds', binds);
    await orgStorePut(orgId, 'settings', s);
  }
  return true;
}
function loadRankBotSettings(orgId) {
  const s = typeof loadOrgSettings === 'function' ? loadOrgSettings(orgId) : {};
  let bot = Object.assign({
    enabled: false,
    groupId: '',
    autoFromSessions: true,
    apiKey: '',
  }, (s && s.rankBot) || {});
  try {
    const raw = localStorage.getItem('guildora_rankbot_' + orgId);
    if (raw) bot = Object.assign(bot, JSON.parse(raw));
  } catch (e) {}
  // Fallback only if they never saved a group id
  if (!bot.groupId) {
    try {
      const orgs = typeof loadPlatformOrgs === 'function' ? loadPlatformOrgs() : [];
      const o = (orgs || []).find(function (x) { return String(x.id) === String(orgId); });
      if (o && o.groupId) bot.groupId = String(o.groupId).replace(/\D/g, '');
    } catch (e) {}
  }
  return bot;
}
async function saveRankBotSettings(orgId, bot) {
  bot = bot || {};
  const gid = String(bot.groupId || '').replace(/\D/g, '');
  if (!gid) throw new Error('Group ID is required');
  const s = typeof loadOrgSettings === 'function' ? loadOrgSettings(orgId) : {};
  s.rankBot = {
    enabled: !!bot.enabled,
    groupId: gid,
    apiKey: bot.apiKey || bot.openCloudKey || '',
    openCloudKey: bot.apiKey || bot.openCloudKey || '',
    autoFromSessions: bot.autoFromSessions !== false,
    provider: bot.provider || 'opencloud',
    forcePro: bot.forcePro || null,
    updatedAt: Date.now(),
  };
  localStorage.setItem('guildora_org_settings_' + orgId, JSON.stringify(s));
  localStorage.setItem('guildora_rankbot_' + orgId, JSON.stringify(s.rankBot));
  let ok = true;
  if (typeof orgStorePut === 'function') {
    ok = await orgStorePut(orgId, 'settings', s);
    await orgStorePut(orgId, 'rankbot', s.rankBot);
  }
  return ok;
}
async function enqueueRankAction(orgId, action) {
  action = Object.assign({
    id: String(Date.now()),
    status: 'pending',
    createdAt: Date.now(),
  }, action || {});
  if (!apiEnabled()) {
    const key = 'guildora_rank_queue_' + orgId;
    const q = JSON.parse(localStorage.getItem(key) || '[]');
    q.unshift(action);
    localStorage.setItem(key, JSON.stringify(q.slice(0, 100)));
    return action;
  }
  const data = await api('/orgs/' + encodeURIComponent(orgId) + '/rank-queue', {
    method: 'POST',
    body: JSON.stringify(action),
  });
  return (data && data.item) || action;
}
async function fetchRankQueue(orgId) {
  if (!apiEnabled()) {
    try { return JSON.parse(localStorage.getItem('guildora_rank_queue_' + orgId) || '[]'); }
    catch (e) { return []; }
  }
  try {
    const data = await api('/orgs/' + encodeURIComponent(orgId) + '/rank-queue');
    return (data && data.queue) || [];
  } catch (e) { return []; }
}


async function fetchGroupRoles(orgId) {
  if (apiEnabled()) {
    try {
      const data = await api('/rankbot/' + encodeURIComponent(orgId) + '/roles');
      if (data && data.roles && data.roles.length) return data.roles;
    } catch (e) {
      console.warn('fetchGroupRoles', e);
    }
  }
  var gid = '';
  try {
    var org = typeof getOrgById === 'function' ? getOrgById(orgId) : null;
    gid = String((org && (org.groupId || org.robloxGroupId)) || '').replace(/\D/g, '');
  } catch (e2) {}
  if (!gid && typeof loadRankBotSettings === 'function') {
    try { gid = String((loadRankBotSettings(orgId) || {}).groupId || '').replace(/\D/g, ''); } catch (e3) {}
  }
  if (!gid) return [];
  try {
    const res = await fetch('/api/group-roles?groupId=' + encodeURIComponent(gid));
    const data = await res.json();
    if (data && data.roles && data.roles.length) return data.roles;
  } catch (e4) {}
  try {
    const res2 = await fetch('https://groups.roproxy.com/v1/groups/' + encodeURIComponent(gid) + '/roles');
    const data2 = await res2.json();
    return ((data2 && data2.roles) || []).map(function (r) {
      return { id: String(r.id || ''), name: String(r.name || ''), rank: r.rank != null ? Number(r.rank) : null };
    }).filter(function (r) { return r.name; });
  } catch (e5) {
    return [];
  }
}
/** Promote in Roblox: always queue + try Open Cloud */
async function promoteInRoblox(orgId, username, toRank, reason) {
  const payload = {
    username: String(username || '').trim(),
    toRank: String(toRank || '').trim(),
    reason: reason || 'Promotion',
  };
  if (!payload.username || !payload.toRank) throw new Error('username and rank required');
  // Always enqueue for in-game RankBot
  try {
    if (apiEnabled()) {
      await api('/rankbot/' + encodeURIComponent(orgId) + '/enqueue', {
        method: 'POST',
        body: JSON.stringify(Object.assign({}, payload, { by: getUser() })),
      });
    }
  } catch (e) {
    console.warn('enqueue rank', e);
  }
  // Try website Open Cloud
  try {
    if (typeof executeOrgRank === 'function') {
      return await executeOrgRank(orgId, payload);
    }
  } catch (e2) {
    return { ok: true, queued: true, error: String(e2.message || e2) };
  }
  return { ok: true, queued: true };
}
async function executeOrgRank(orgId, payload) {
  if (!apiEnabled()) throw new Error('API offline — check Worker URL in app.js');
  const data = await api('/orgs/' + encodeURIComponent(orgId) + '/rank', {
    method: 'POST',
    body: JSON.stringify(payload || {}),
  });
  if (data && data.ok === false) throw new Error(data.error || 'Rank failed');
  return data;
}

async function fetchLivePlayers(orgId) {
  if (!apiEnabled()) return [];
  try {
    const data = await api('/orgs/' + encodeURIComponent(orgId) + '/live-players');
    return (data && data.players) || [];
  } catch (e) { return []; }
}
async function fetchOrgAppeals(orgId) {
  if (!apiEnabled()) return [];
  try {
    const data = await api('/orgs/' + encodeURIComponent(orgId) + '/appeals');
    return (data && data.appeals) || [];
  } catch (e) { return []; }
}
async function createOrgAppeal(orgId, payload) {
  return api('/orgs/' + encodeURIComponent(orgId) + '/appeals', {
    method: 'POST',
    body: JSON.stringify(payload || {}),
  });
}
async function updateOrgAppeal(orgId, payload) {
  return api('/orgs/' + encodeURIComponent(orgId) + '/appeals', {
    method: 'PUT',
    body: JSON.stringify(payload || {}),
  });
}

function logOrgActivity(orgId, entry) {
  const list = typeof loadOrgActivity === 'function' ? loadOrgActivity(orgId) : [];
  list.unshift(Object.assign({ at: Date.now() }, entry || {}));
  if (typeof saveOrgActivity === 'function') saveOrgActivity(orgId, list.slice(0, 200));
  else localStorage.setItem('guildora_activity_' + orgId, JSON.stringify(list.slice(0, 200)));
}

function paintOrgReturnBar(org, user) {
  var old = document.getElementById('admin-outside-note');
  if (old) old.remove();
  var oldSync = document.getElementById('owner-sync-note');
  if (oldSync) oldSync.remove();
  var main = document.querySelector('main');
  if (!org || !user || !main) return;
  var realOwner = String(org.ownerUsername || '').toLowerCase() === String(user).toLowerCase();
  if (realOwner) {
    var settings = typeof loadOrgSettings === 'function' ? (loadOrgSettings(org.id) || {}) : {};
    if (!settings.autoSyncRoles) {
      var bar = document.createElement('div');
      bar.id = 'owner-sync-note';
      bar.style.cssText = 'margin:0 0 0.8rem;padding:0.7rem 0.85rem;border-radius:12px;background:rgba(56,189,248,0.1);border:1px solid rgba(56,189,248,0.35);color:#e0f2fe;font-size:0.84rem;display:flex;gap:0.6rem;flex-wrap:wrap;align-items:center;justify-content:space-between';
      bar.innerHTML = '<span>Auto rank sync is off. Turn it on and Guildora matches each Roblox rank whenever you come back.</span><button type="button" class="btn btn-primary" id="owner-sync-on">Turn on auto rank sync</button>';
      main.insertBefore(bar, main.firstChild);
      var btn = document.getElementById('owner-sync-on');
      if (btn) btn.onclick = async function () {
        btn.disabled = true;
        var cur = loadOrgSettings(org.id) || {};
        cur.autoSyncRoles = true;
        saveOrgSettings(org.id, cur);
        try { sessionStorage.removeItem('guildora_autosync_' + org.id); } catch (e2) {}
        if (typeof syncGroupRolesToPromotable === 'function') {
          try { await syncGroupRolesToPromotable(org.id); } catch (e3) {}
        } else if (typeof maybeAutoSyncRoles === 'function') maybeAutoSyncRoles(org);
        bar.remove();
      };
    }
  }
}

document.addEventListener('DOMContentLoaded', function () {
  try { sessionStorage.removeItem('guildora_anon_owner'); } catch (eAnon) {}
  var gone = document.getElementById('admin-outside-note');
  if (gone) gone.remove();
  var anonBtn = document.getElementById('anon-enter');
  if (anonBtn && anonBtn.parentNode) anonBtn.parentNode.remove();
  try {
    if (typeof getUser === 'function' && getUser()) {
      ensureUserSettingsUI();
      paintUserChipBadges();
      applyUserTheme();
      if (typeof guildoraMemberTouch === 'function') guildoraMemberTouch();
      var outside = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
      if (outside && getUser()) paintOrgReturnBar(outside, getUser());
      if (outside) {
        refreshMyGroupRole(outside).then(function () {
          var pull = typeof pullOrgAccess === 'function' ? pullOrgAccess(outside) : Promise.resolve();
          return pull.then(function () {
            var fresh = typeof getOrgById === 'function' ? getOrgById(outside.id) : outside;
            var who = getUser();
            var mine = String((fresh || outside).ownerUsername || '').toLowerCase() === String(who || '').toLowerCase();
            var listed = typeof nameOnOrgList === 'function' && (nameOnOrgList((fresh || outside).members, who) || nameOnOrgList((fresh || outside).staff, who));
            if (!mine && !listed && typeof userMayOpenOrg === 'function' && !userMayOpenOrg(fresh || outside, who)) {
              try { sessionStorage.setItem('guildora_access_note', orgAccessDenial(fresh || outside, getUser())); } catch (eNote) {}
              location.href = '/orgs';
              return;
            }
            if (typeof applySideNavPermissions === 'function') applySideNavPermissions(fresh || outside);
            paintOrgReturnBar(fresh || outside, getUser());
          });
        });
      }
    }
  } catch (e) {}
});


/* Expose rank helpers globally (Pages cache safety) */
try {
  if (typeof promoteInRoblox === 'function') window.promoteInRoblox = promoteInRoblox;
  if (typeof fetchGroupRoles === 'function') window.fetchGroupRoles = fetchGroupRoles;
  if (typeof rankBindLimit === 'function') window.rankBindLimit = rankBindLimit;
  if (typeof loadRankBinds === 'function') window.loadRankBinds = loadRankBinds;
  if (typeof saveRankBinds === 'function') window.saveRankBinds = saveRankBinds;
  if (typeof executeOrgRank === 'function') window.executeOrgRank = executeOrgRank;
} catch (e) {}
