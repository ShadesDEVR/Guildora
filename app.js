/* Guildora core — static frontend, backend later */
const ADMINS = ['GSDobie', 'bixqen', 'gsdobie', 'Bixqen'];
const CREATE_LIMITS = { Free: 3, Pro: 5, 'Guild+': 15, Plus: 15 };

const EMOJI_POOL = ['🌟','✨','🔥','💎','🚀','⚡','🎯','🛡️','🎮','🏆','🌈','💫','🔮','❄️','🌙','☀️','🍀','🎵','🔑','👑','🌊','🪐','☄️','🔔','💜','💙','💛','💚','❤️','🧡'];

function getUser() { return localStorage.getItem('guildora_user'); }
function setUser(name) { localStorage.setItem('guildora_user', name); }
function clearSession() {
  localStorage.removeItem('guildora_user');
  localStorage.removeItem('guildora_source');
  localStorage.removeItem('guildora_token');
  sessionStorage.removeItem('guildora_current_org');
}
function requireAuth() {
  if (!getUser()) { location.href = 'login.html'; return false; }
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
function ownedOrgCount(username) {
  const u = (username || '').toLowerCase();
  return loadPlatformOrgs().filter(o => (o.ownerUsername || '').toLowerCase() === u).length;
}
function canCreateOrg(username, plan) {
  const limit = CREATE_LIMITS[plan] || CREATE_LIMITS.Free;
  return ownedOrgCount(username) < limit;
}
function orgsForUser(username) {
  const u = (username || '').toLowerCase();
  return loadPlatformOrgs().filter(org => {
    const owner = (org.ownerUsername || '').toLowerCase();
    const members = (org.members || []).map(m => String(m).toLowerCase());
    return owner === u || members.includes(u);
  });
}
function setCurrentOrgId(id) {
  sessionStorage.setItem('guildora_current_org', String(id));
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
  if ((org.ownerUsername || '').toLowerCase() !== (username || '').toLowerCase()) return false;
  savePlatformOrgs(all.filter(o => String(o.id) !== String(orgId)));
  if (sessionStorage.getItem('guildora_current_org') === String(orgId)) {
    sessionStorage.removeItem('guildora_current_org');
  }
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
    const t = await fetch('https://thumbnails.roblox.com/v1/groups/icons?groupIds=' + groupId + '&size=150x150&format=Png&isCircular=false');
    const tj = await t.json();
    return tj && tj.data && tj.data[0] && tj.data[0].imageUrl;
  } catch (e) { return null; }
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
    if (i >= 0) { all[i].iconUrl = url; savePlatformOrgs(all); }
  }
  return org;
}
function orgIconHtml(org, size) {
  size = size || 40;
  if (org && org.iconUrl) {
    return '<img src="' + org.iconUrl + '" alt="" style="width:' + size + 'px;height:' + size + 'px;border-radius:10px;object-fit:cover">';
  }
  const letter = (org && org.name ? org.name[0] : '?').toUpperCase();
  return '<div style="width:' + size + 'px;height:' + size + 'px;border-radius:10px;background:linear-gradient(135deg,#3b82f6,#7c3aed);display:flex;align-items:center;justify-content:center;font-weight:800;color:#fff">' + letter + '</div>';
}

/* Modals */
function guildoraAlert(message, title) {
  return new Promise(resolve => {
    const ov = document.createElement('div');
    ov.className = 'overlay active';
    ov.innerHTML = '<div class="modal" style="max-width:360px"><h2>' + (title || 'Guildora') + '</h2><p style="margin:0.75rem 0 1.25rem;color:var(--text-muted)">' + message + '</p><div class="modal-actions"><button class="btn btn-primary" type="button">OK</button></div></div>';
    document.body.appendChild(ov);
    ov.querySelector('button').onclick = () => { ov.remove(); resolve(); };
    ov.addEventListener('click', e => { if (e.target === ov) { ov.remove(); resolve(); } });
  });
}
function guildoraConfirm(message, title) {
  return new Promise(resolve => {
    const ov = document.createElement('div');
    ov.className = 'overlay active';
    ov.innerHTML = '<div class="modal" style="max-width:360px"><h2>' + (title || 'Confirm') + '</h2><p style="margin:0.75rem 0 1.25rem;color:var(--text-muted)">' + message + '</p><div class="modal-actions"><button class="btn btn-ghost" type="button" data-no>Cancel</button><button class="btn btn-primary" type="button" data-yes>Confirm</button></div></div>';
    document.body.appendChild(ov);
    ov.querySelector('[data-no]').onclick = () => { ov.remove(); resolve(false); };
    ov.querySelector('[data-yes]').onclick = () => { ov.remove(); resolve(true); };
  });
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
  localStorage.setItem('guildora_sessions_' + orgId, JSON.stringify(list));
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
    return Object.assign({ hours: 2, bypassable: true }, JSON.parse(localStorage.getItem('guildora_cd_settings_' + orgId) || '{}'));
  } catch (e) { return { hours: 2, bypassable: true }; }
}
function saveCooldownSettings(orgId, s) {
  localStorage.setItem('guildora_cd_settings_' + orgId, JSON.stringify(s));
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
  const plan = (org && org.plan) || 'Free';
  const settings = org && org.id ? loadOrgSettings(org.id) : {};
  let theme = settings.theme || 'default';
  const isPro = plan === 'Pro' || plan === 'Guild+' || plan === 'Plus';
  const isPlus = plan === 'Guild+' || plan === 'Plus';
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
function applyUserTheme(username) {
  if (!isPremiumUser(username)) {
    clearThemeClasses();
    return;
  }
  const s = loadUserSettings(username);
  paintThemeName(s.theme || 'default', s);
}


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
function setUserVerified(username, on) {
  const meta = loadPlatformMeta();
  meta.verifiedUsers = meta.verifiedUsers || {};
  const key = String(username || '').toLowerCase();
  if (on) meta.verifiedUsers[key] = { at: Date.now(), by: getUser() };
  else delete meta.verifiedUsers[key];
  savePlatformMeta(meta);
}
function isUserVerified(username) {
  const meta = loadPlatformMeta();
  return !!(meta.verifiedUsers && meta.verifiedUsers[String(username || '').toLowerCase()]);
}
function orgBadgeHtml(org) {
  if (!org) return '';
  let h = '';
  if (org.verified) h += '<span class="badge-verified" title="Verified community">✓</span>';
  if (org.business) h += '<span class="badge-business" title="Business">🏢</span>';
  if (org.banned) h += '<span class="badge-banned" title="Banned">Banned</span>';
  return h;
}
function userBadgeHtml(username) {
  if (!isUserVerified(username)) return '';
  return '<span class="badge-verified" title="Verified user">✓</span>';
}
