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
  alert('GUILDORA TERMS OF SERVICE (Summary)\n\n1. Highest rank required to claim a group.\n2. Do not abuse moderation tools.\n3. Provided as is.\n4. Accounts may be suspended for ToS abuse.\n5. You secure your own bot credentials.\n\nThis is a demo.');
}
function showPrivacy(e) {
  if (e) e.preventDefault();
  alert('GUILDORA PRIVACY POLICY (Summary)\n\nWe store username, group links, and activity needed for the product.\nWe do not sell data.\nCodes are temporary.\nlocalStorage keeps you signed in on this browser.\n\nFrontend demo.');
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
