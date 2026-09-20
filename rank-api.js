/* Guildora rank helpers — load AFTER app.js */
(function () {
  if (typeof promoteInRoblox === 'function' && typeof fetchGroupRoles === 'function') return;

function rankBindLimit(plan) {
  plan = plan || 'Free';
  if (plan === 'Guild+' || plan === 'Plus') return 244;
  if (plan === 'Pro') return 40;
  return 15;
}
function loadRankBinds(orgId) {
  try {
    const raw = localStorage.getItem('guildora_rank_binds_' + orgId);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  try {
    const s = typeof loadOrgSettings === 'function' ? loadOrgSettings(orgId) : {};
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
async function fetchGroupRoles(orgId) {
  if (typeof apiEnabled !== 'function' || !apiEnabled()) return [];
  try {
    const data = await api('/rankbot/' + encodeURIComponent(orgId) + '/roles');
    return (data && data.roles) || [];
  } catch (e) {
    console.warn('fetchGroupRoles', e);
    return [];
  }
}
function orgHasPro(org) {
  try {
    const u = (org && org.ownerUsername) || (typeof getUser === 'function' ? getUser() : null);
    const p = typeof effectiveOrgPlan === 'function' ? effectiveOrgPlan(org, u) : (org && org.plan);
    return p === 'Pro' || p === 'Guild+' || p === 'Plus';
  } catch (e) {
    return false;
  }
}
async function promoteInRoblox(orgId, username, toRank, reason) {
  const payload = {
    username: String(username || '').trim(),
    toRank: String(toRank || '').trim(),
    reason: reason || 'Promotion',
  };
  if (!payload.username || !payload.toRank) throw new Error('username and rank required');
  try {
    if (typeof apiEnabled === 'function' && apiEnabled()) {
      await api('/rankbot/' + encodeURIComponent(orgId) + '/enqueue', {
        method: 'POST',
        body: JSON.stringify(Object.assign({}, payload, { by: typeof getUser === 'function' ? getUser() : null })),
      });
    }
  } catch (e) {
    console.warn('enqueue rank', e);
  }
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
  if (typeof apiEnabled !== 'function' || !apiEnabled()) throw new Error('API offline — check Worker URL in app.js');
  const data = await api('/orgs/' + encodeURIComponent(orgId) + '/rank', {
    method: 'POST',
    body: JSON.stringify(payload || {}),
  });
  if (data && data.ok === false) throw new Error(data.error || 'Rank failed');
  return data;
}

})();
