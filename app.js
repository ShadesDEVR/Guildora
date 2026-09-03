// Shared Guildora helpers (no backend required)
const API_BASE = ''; // set later to Worker URL if needed
const ADMINS = ['GSDobie', 'bixqen', 'gsdobie', 'Bixqen'];
// Max organizations you can CREATE (member orgs are unlimited)
const CREATE_LIMITS = { Free: 3, Pro: 5, 'Guild+': 15, Plus: 15 };
function ownedOrgCount(username) {
  const u = (username || '').toLowerCase();
  return loadPlatformOrgs().filter(o => (o.ownerUsername || '').toLowerCase() === u).length;
}
function canCreateOrg(username, plan) {
  const limit = CREATE_LIMITS[plan] || CREATE_LIMITS.Free;
  return ownedOrgCount(username) < limit;
}
function setCurrentOrgId(id) {
  sessionStorage.setItem('guildora_current_org', String(id));
}
function getCurrentOrg() {
  const id = sessionStorage.getItem('guildora_current_org');
  if (!id) return null;
  return loadPlatformOrgs().find(o => String(o.id) === String(id)) || null;
}

const EMOJI_POOL = ['🌟','✨','🔥','💎','🚀','⚡','🎯','🛡️','🎮','🏆','🌈','💫','🔮','❄️','🌙','☀️','🍀','🎵','🔑','👑','🌊','🪐','☄️','🔔','💜','💙','💛','💚','❤️','🧡'];

function getUser() {
  return localStorage.getItem('guildora_user');
}
function setUser(name) {
  localStorage.setItem('guildora_user', name);
}
function clearSession() {
  localStorage.removeItem('guildora_user');
  localStorage.removeItem('guildora_source');
  localStorage.removeItem('guildora_token');
}
function requireAuth() {
  if (!getUser()) {
    window.location.href = 'login.html';
    return false;
  }
  if (typeof isPlatformBanned === 'function' && isPlatformBanned(getUser())) {
    clearSession();
    window.location.href = 'login.html';
    return false;
  }
  if (typeof isForceLoggedOut === 'function' && isForceLoggedOut(getUser())) {
    clearForceLogout(getUser());
    clearSession();
    window.location.href = 'login.html';
    return false;
  }
  return true;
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
function orgsForUser(username) {
  const u = (username || '').toLowerCase();
  return loadPlatformOrgs().filter(org => {
    const owner = (org.ownerUsername || '').toLowerCase();
    const members = (org.members || []).map(m => String(m).toLowerCase());
    return owner === u || members.includes(u);
  });
}
function isAdmin(username) {
  return ADMINS.map(a => a.toLowerCase()).includes((username || '').toLowerCase());
}
function showTOS(e) {
  if (e) e.preventDefault();
  window.location.href = 'terms.html';
}
function showPrivacy(e) {
  if (e) e.preventDefault();
  window.location.href = 'privacy.html';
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

function deleteOrg(orgId, username) {
  const all = loadPlatformOrgs();
  const org = all.find(o => String(o.id) === String(orgId));
  if (!org) return false;
  if ((org.ownerUsername || '').toLowerCase() !== (username || '').toLowerCase()) {
    return false; // only owner can delete
  }
  const next = all.filter(o => String(o.id) !== String(orgId));
  savePlatformOrgs(next);
  const cur = sessionStorage.getItem('guildora_current_org');
  if (cur && String(cur) === String(orgId)) sessionStorage.removeItem('guildora_current_org');
  return true;
}


/** Roblox group icon (works when groupId is known). Caches on the org in localStorage. */
async function fetchGroupIcon(groupId) {
  if (!groupId) return null;
  try {
    const r = await fetch('https://thumbnails.roblox.com/v1/groups/icons?groupIds=' + encodeURIComponent(groupId) + '&size=150x150&format=Png&isCircular=false');
    const data = await r.json();
    const url = data && data.data && data.data[0] && data.data[0].imageUrl;
    return url || null;
  } catch (e) {
    return null;
  }
}

async function ensureOrgIcon(org) {
  if (!org) return org;
  if (org.iconUrl) return org;
  if (!org.groupId) return org;
  const url = await fetchGroupIcon(org.groupId);
  if (url) {
    org.iconUrl = url;
    const all = loadPlatformOrgs();
    const i = all.findIndex(o => String(o.id) === String(org.id));
    if (i >= 0) {
      all[i].iconUrl = url;
      savePlatformOrgs(all);
    }
  }
  return org;
}

function orgIconHtml(org, size) {
  size = size || 48;
  if (org && org.iconUrl) {
    return '<img src="' + org.iconUrl + '" alt="" width="' + size + '" height="' + size + '" style="width:' + size + 'px;height:' + size + 'px;border-radius:10px;object-fit:cover;background:#222">';
  }
  return '<div style="width:' + size + 'px;height:' + size + 'px;border-radius:10px;background:var(--blue-dim);display:flex;align-items:center;justify-content:center"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--blue)" stroke-width="1.7"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/></svg></div>';
}


/* Custom Guildora popup (replaces browser alert / confirm) */
function ensureGModal() {
  let el = document.getElementById('g-modal-overlay');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'g-modal-overlay';
  el.className = 'g-modal-overlay';
  el.innerHTML = '<div class="g-modal" role="dialog" aria-modal="true">' +
    '<div class="g-modal-title" id="g-modal-title">Guildora</div>' +
    '<div class="g-modal-body" id="g-modal-body"></div>' +
    '<div class="g-modal-actions" id="g-modal-actions"></div>' +
    '</div>';
  document.body.appendChild(el);
  return el;
}

function guildoraAlert(message, title) {
  return new Promise(function (resolve) {
    const overlay = ensureGModal();
    document.getElementById('g-modal-title').textContent = title || 'Guildora';
    document.getElementById('g-modal-body').textContent = message;
    const actions = document.getElementById('g-modal-actions');
    actions.innerHTML = '';
    const ok = document.createElement('button');
    ok.className = 'btn btn-yellow';
    ok.textContent = 'OK';
    ok.onclick = function () {
      overlay.classList.remove('open');
      resolve();
    };
    actions.appendChild(ok);
    overlay.classList.add('open');
    ok.focus();
  });
}

function guildoraConfirm(message, title) {
  return new Promise(function (resolve) {
    const overlay = ensureGModal();
    document.getElementById('g-modal-title').textContent = title || 'Guildora';
    document.getElementById('g-modal-body').textContent = message;
    const actions = document.getElementById('g-modal-actions');
    actions.innerHTML = '';
    const cancel = document.createElement('button');
    cancel.className = 'btn btn-ghost';
    cancel.textContent = 'Cancel';
    cancel.onclick = function () {
      overlay.classList.remove('open');
      resolve(false);
    };
    const ok = document.createElement('button');
    ok.className = 'btn btn-yellow';
    ok.textContent = 'Confirm';
    ok.onclick = function () {
      overlay.classList.remove('open');
      resolve(true);
    };
    actions.appendChild(cancel);
    actions.appendChild(ok);
    overlay.classList.add('open');
    ok.focus();
  });
}

// Prefer custom UI over browser dialogs when possible
window.guildoraAlert = guildoraAlert;
window.guildoraConfirm = guildoraConfirm;


async function fetchRobloxUserId(username) {
  try {
    const r = await fetch('https://users.roblox.com/v1/usernames/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [username], excludeBannedUsers: false })
    });
    const data = await r.json();
    if (data && data.data && data.data[0]) return data.data[0].id;
  } catch (e) {}
  return null;
}

async function fetchRobloxAvatar(username) {
  const id = await fetchRobloxUserId(username);
  if (!id) return null;
  try {
    const r = await fetch('https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=' + id + '&size=150x150&format=Png&isCircular=false');
    const data = await r.json();
    return (data && data.data && data.data[0] && data.data[0].imageUrl) || null;
  } catch (e) {
    return null;
  }
}

function timeGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

const QUOTES = [
  'Small steps every day build strong communities.',
  'Lead with fairness. Log with clarity.',
  'A clear rulebook saves a long argument.',
  'Train hard. Host fair. Promote with reason.',
  'Your rank is a responsibility, not a trophy.',
  'Good mods fix problems. Great mods prevent them.',
  'Activity without structure is just noise.',
  'One good session can change a whole week.',
  'Document the why, not only the what.',
  'Community is built in the quiet minutes too.'
];

function quoteOfDay() {
  const start = new Date(new Date().getFullYear(), 0, 0);
  const day = Math.floor((Date.now() - start) / 86400000);
  return QUOTES[day % QUOTES.length];
}

function loadUserStanding(orgId, username) {
  try {
    const key = 'guildora_standing_' + orgId;
    const all = JSON.parse(localStorage.getItem(key) || '{}');
    const u = (username || '').toLowerCase();
    return all[u] || { standing: 'Good', warns: [], bans: [], playtime: 0, afk: 0, total: 0 };
  } catch (e) {
    return { standing: 'Good', warns: [], bans: [], playtime: 0, afk: 0, total: 0 };
  }
}


function loadOrgActivity(orgId) {
  try {
    return JSON.parse(localStorage.getItem('guildora_activity_' + orgId) || '[]');
  } catch (e) {
    return [];
  }
}

function saveOrgActivity(orgId, list) {
  localStorage.setItem('guildora_activity_' + orgId, JSON.stringify(list));
}

/** Demo: push a join event (game connector will call API later) */
function addActivityEvent(orgId, event) {
  const list = loadOrgActivity(orgId);
  list.unshift({
    id: Date.now() + Math.random(),
    username: event.username || 'Unknown',
    type: event.type || 'join',
    minutes: event.minutes || 0,
    afk: event.afk || 0,
    at: event.at || Date.now(),
    serverId: event.serverId || ''
  });
  if (list.length > 500) list.length = 500;
  saveOrgActivity(orgId, list);
  return list;
}

function formatWhen(ts) {
  const d = new Date(ts);
  const now = Date.now();
  const diff = now - ts;
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
  if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) +
    ' ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function filterActivityByRange(list, range) {
  const now = Date.now();
  if (range === 'today') {
    const start = new Date(); start.setHours(0,0,0,0);
    return list.filter(e => e.at >= start.getTime());
  }
  if (range === 'week') {
    return list.filter(e => e.at >= now - 7 * 86400000);
  }
  return list;
}


/** Build leaderboard rows from standing + activity for an org */
function buildLeaderboard(orgId) {
  const map = {};
  // standing store: guildora_standing_<orgId> = { usernameLower: { playtime, afk, total, ... } }
  try {
    const standing = JSON.parse(localStorage.getItem('guildora_standing_' + orgId) || '{}');
    Object.keys(standing).forEach(u => {
      const s = standing[u] || {};
      map[u] = {
        username: s.username || u,
        playtime: s.playtime || 0,
        afk: s.afk || 0,
        total: s.total || ((s.playtime || 0) + (s.afk || 0)),
        sessions: s.sessions || 0
      };
      if (s.username) map[u].username = s.username;
    });
  } catch (e) {}

  // fold activity events
  const events = loadOrgActivity(orgId);
  events.forEach(e => {
    const key = (e.username || '').toLowerCase();
    if (!key) return;
    if (!map[key]) {
      map[key] = { username: e.username, playtime: 0, afk: 0, total: 0, sessions: 0 };
    }
    map[key].username = e.username;
    map[key].playtime += (e.minutes || 0);
    map[key].afk += (e.afk || 0);
    map[key].total = map[key].playtime + map[key].afk;
    if (e.type === 'join' || e.type === 'session') map[key].sessions += 1;
  });

  return Object.values(map).sort((a, b) => b.playtime - a.playtime || b.total - a.total);
}


function loadOrgServers(orgId) {
  try {
    return JSON.parse(localStorage.getItem('guildora_servers_' + orgId) || '[]');
  } catch (e) {
    return [];
  }
}

function saveOrgServers(orgId, list) {
  localStorage.setItem('guildora_servers_' + orgId, JSON.stringify(list));
}

function upsertServer(orgId, server) {
  const list = loadOrgServers(orgId);
  const id = String(server.jobId || server.id || Date.now());
  const idx = list.findIndex(s => String(s.jobId) === id || String(s.id) === id);
  const row = {
    id: id,
    jobId: server.jobId || id,
    name: server.name || 'Server',
    players: server.players || 0,
    maxPlayers: server.maxPlayers || 50,
    region: server.region || 'Unknown',
    lastSeen: server.lastSeen || Date.now(),
    placeId: server.placeId || '',
    joinUrl: server.joinUrl || ''
  };
  if (idx >= 0) list[idx] = Object.assign({}, list[idx], row);
  else list.unshift(row);
  saveOrgServers(orgId, list);
  return list;
}

function removeServer(orgId, jobId) {
  const list = loadOrgServers(orgId).filter(s => String(s.jobId) !== String(jobId) && String(s.id) !== String(jobId));
  saveOrgServers(orgId, list);
  return list;
}


function loadOrgSessions(orgId) {
  try {
    return JSON.parse(localStorage.getItem('guildora_sessions_' + orgId) || '[]');
  } catch (e) {
    return [];
  }
}

function saveOrgSessions(orgId, list) {
  localStorage.setItem('guildora_sessions_' + orgId, JSON.stringify(list));
}

function sessionPlanLimits(plan) {
  const p = plan || 'Free';
  if (p === 'Guild+' || p === 'Plus') return { types: 999, temp: true };
  if (p === 'Pro') return { types: 10, temp: true };
  return { types: 3, temp: false };
}


function claimSessionHost(orgId, sessionId, username, role) {
  const list = loadOrgSessions(orgId);
  const s = list.find(x => String(x.id) === String(sessionId));
  if (!s) return false;
  if (role === 'host') {
    if (s.host && s.host !== username) return false;
    s.host = username;
  } else if (role === 'cohost') {
    s.coHosts = s.coHosts || [];
    if (!s.coHosts.includes(username)) s.coHosts.push(username);
  }
  saveOrgSessions(orgId, list);
  return true;
}

function unclaimSession(orgId, sessionId, username) {
  const list = loadOrgSessions(orgId);
  const s = list.find(x => String(x.id) === String(sessionId));
  if (!s) return false;
  if (s.host === username) s.host = '';
  s.coHosts = (s.coHosts || []).filter(h => h !== username);
  saveOrgSessions(orgId, list);
  return true;
}

function startOfWeek(d) {
  const x = new Date(d);
  const day = x.getDay(); // 0 Sun
  const diff = (day + 6) % 7; // Monday start
  x.setHours(0,0,0,0);
  x.setDate(x.getDate() - diff);
  return x;
}

function weekDays(from) {
  const start = startOfWeek(from || new Date());
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    days.push(d);
  }
  return days;
}


function lockAndStartSession(orgId, sessionId) {
  const list = loadOrgSessions(orgId);
  const s = list.find(x => String(x.id) === String(sessionId));
  if (!s) return false;
  s.status = 'active';
  s.phase = 'Briefing';
  s.locked = true;
  s.startedAt = Date.now();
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

function setSessionAttendees(orgId, sessionId, attendees) {
  const list = loadOrgSessions(orgId);
  const s = list.find(x => String(x.id) === String(sessionId));
  if (!s) return false;
  s.attendees = attendees;
  saveOrgSessions(orgId, list);
  return true;
}

function setSessionStaff(orgId, sessionId, staff) {
  const list = loadOrgSessions(orgId);
  const s = list.find(x => String(x.id) === String(sessionId));
  if (!s) return false;
  s.staff = staff; // { host, coHost, ranker, supervisor }
  if (staff.host) s.host = staff.host;
  saveOrgSessions(orgId, list);
  return true;
}


function loadOrgCooldowns(orgId) {
  try { return JSON.parse(localStorage.getItem('guildora_cooldowns_' + orgId) || '{}'); }
  catch (e) { return {}; }
}
function saveOrgCooldowns(orgId, map) {
  localStorage.setItem('guildora_cooldowns_' + orgId, JSON.stringify(map));
}

/** Default ranks for dropdown demo */
function defaultRankLadder() {
  return ['Guest','Cadet','Private','Corporal','Sergeant','Lieutenant','Captain','Major','Commander','General'];
}

function getPromotionCooldown(orgId, username) {
  const map = loadOrgCooldowns(orgId);
  const row = map[(username || '').toLowerCase()];
  if (!row) return null;
  const left = (row.until || 0) - Date.now();
  if (left <= 0) return null;
  return {
    from: row.from,
    to: row.to,
    until: row.until,
    hoursLeft: Math.ceil(left / 3600000),
    msLeft: left,
    at: row.at
  };
}

function setPromotionCooldown(orgId, username, fromRank, toRank, hours) {
  const map = loadOrgCooldowns(orgId);
  const h = hours == null ? 2 : hours;
  map[(username || '').toLowerCase()] = {
    from: fromRank,
    to: toRank,
    at: Date.now(),
    until: Date.now() + h * 3600000
  };
  saveOrgCooldowns(orgId, map);
}

function orgCooldownSettings(org) {
  const stored = org && org.id ? loadCooldownSettings(org.id) : {};
  const s = Object.assign({}, stored, (org && org.cooldownSettings) || {});
  return {
    bypassable: s.bypassable !== false,
    hours: s.hours || 2,
    bypassRanks: s.bypassRanks || ['Owner', 'Admin', 'Commander', 'General']
  };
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
    return Object.assign({
      hours: 2,
      bypassable: true
    }, JSON.parse(localStorage.getItem('guildora_cd_settings_' + orgId) || '{}'));
  } catch (e) {
    return { hours: 2, bypassable: true };
  }
}

function saveCooldownSettings(orgId, s) {
  localStorage.setItem('guildora_cd_settings_' + orgId, JSON.stringify(s));
}

function userHasPerm(org, username, perm) {
  // Demo: org owner has everything; others use assigned rank from localStorage
  if (org && (org.ownerUsername || '').toLowerCase() === (username || '').toLowerCase()) return true;
  try {
    const assign = JSON.parse(localStorage.getItem('guildora_user_ranks_' + org.id) || '{}');
    const rankId = assign[(username || '').toLowerCase()] || 'member';
    const ranks = loadOrgRanks(org.id);
    const r = ranks.find(x => x.id === rankId) || ranks.find(x => x.name === rankId);
    if (!r) return false;
    if ((r.permissions || []).indexOf('*') >= 0) return true;
    return (r.permissions || []).indexOf(perm) >= 0;
  } catch (e) {
    return false;
  }
}


function loadPlatformBans() {
  try { return JSON.parse(localStorage.getItem('guildora_platform_bans') || '[]'); }
  catch (e) { return []; }
}
function savePlatformBans(list) {
  localStorage.setItem('guildora_platform_bans', JSON.stringify(list));
}
function isPlatformBanned(username) {
  const u = (username || '').toLowerCase();
  return loadPlatformBans().some(b => b.active !== false && (b.username || '').toLowerCase() === u);
}
function banPlatformUser(username, reason, by) {
  const list = loadPlatformBans().filter(b => (b.username || '').toLowerCase() !== (username || '').toLowerCase());
  list.unshift({
    username: username,
    reason: reason || 'No reason',
    by: by,
    at: Date.now(),
    active: true
  });
  savePlatformBans(list);
}
function unbanPlatformUser(username) {
  const list = loadPlatformBans().map(b => {
    if ((b.username || '').toLowerCase() === (username || '').toLowerCase()) {
      return Object.assign({}, b, { active: false, unbannedAt: Date.now() });
    }
    return b;
  });
  savePlatformBans(list);
}

function loadPlatformOrgBans() {
  try { return JSON.parse(localStorage.getItem('guildora_org_bans') || '[]'); }
  catch (e) { return []; }
}
function savePlatformOrgBans(list) {
  localStorage.setItem('guildora_org_bans', JSON.stringify(list));
}
function isOrgPlatformBanned(orgId) {
  return loadPlatformOrgBans().some(b => b.active !== false && String(b.orgId) === String(orgId));
}


function loadAppeals() {
  try { return JSON.parse(localStorage.getItem('guildora_appeals') || '[]'); }
  catch (e) { return []; }
}
function saveAppeals(list) {
  localStorage.setItem('guildora_appeals', JSON.stringify(list));
}
function loadPlanRequests() {
  try { return JSON.parse(localStorage.getItem('guildora_plan_requests') || '[]'); }
  catch (e) { return []; }
}
function savePlanRequests(list) {
  localStorage.setItem('guildora_plan_requests', JSON.stringify(list));
}
function loadGroupBlacklist() {
  try { return JSON.parse(localStorage.getItem('guildora_group_blacklist') || '[]'); }
  catch (e) { return []; }
}
function saveGroupBlacklist(list) {
  localStorage.setItem('guildora_group_blacklist', JSON.stringify(list));
}
function isGroupBlacklisted(groupId) {
  const id = String(groupId || '');
  return loadGroupBlacklist().some(b => b.active !== false && String(b.groupId) === id);
}
function loadForceLogouts() {
  try { return JSON.parse(localStorage.getItem('guildora_force_logout') || '[]'); }
  catch (e) { return []; }
}
function saveForceLogouts(list) {
  localStorage.setItem('guildora_force_logout', JSON.stringify(list));
}
function isForceLoggedOut(username) {
  const u = (username || '').toLowerCase();
  const row = loadForceLogouts().find(x => (x.username || '').toLowerCase() === u && x.active !== false);
  return !!row;
}
function clearForceLogout(username) {
  const list = loadForceLogouts().map(x => {
    if ((x.username || '').toLowerCase() === (username || '').toLowerCase()) {
      return Object.assign({}, x, { active: false });
    }
    return x;
  });
  saveForceLogouts(list);
}
function loadCommunityActions() {
  try { return JSON.parse(localStorage.getItem('guildora_community_actions') || '[]'); }
  catch (e) { return []; }
}
function saveCommunityActions(list) {
  localStorage.setItem('guildora_community_actions', JSON.stringify(list));
}
