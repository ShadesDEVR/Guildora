/* Guildora Rank API helpers */
async function promoteInRoblox(orgId, username, toRank, reason) {
  if (typeof api !== 'function') throw new Error('API not available');
  try {
    const data = await api('/orgs/' + encodeURIComponent(orgId) + '/rank', {
      method: 'POST',
      body: JSON.stringify({
        username: username,
        toRank: toRank,
        reason: reason || 'Dashboard ranking'
      })
    });
    return data;
  } catch (e) {
    return { ok: false, error: e.message || String(e) };
  }
}

async function executeOrgRank(orgId, username, toRank, reason) {
  return promoteInRoblox(orgId, username, toRank, reason);
}

async function saveRankBotConfig(orgId, cfg) {
  if (typeof orgStorePut === 'function') {
    await orgStorePut(orgId, 'rankbot', cfg);
  }
  try {
    localStorage.setItem('guildora_rankbot_' + orgId, JSON.stringify(cfg || {}));
  } catch (e) {}
  if (typeof api === 'function') {
    try {
      await api('/orgs/' + encodeURIComponent(orgId) + '/rankbot', {
        method: 'PUT',
        body: JSON.stringify(cfg || {})
      });
    } catch (e) {
      console.warn('rankbot save', e);
    }
  }
}

async function loadRankBotConfig(orgId) {
  try {
    const raw = localStorage.getItem('guildora_rankbot_' + orgId);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  if (typeof orgStoreGet === 'function') {
    try {
      const v = await orgStoreGet(orgId, 'rankbot');
      if (v) return v;
    } catch (e2) {}
  }
  return { enabled: false, apiKey: '', groupId: '', autoFromSessions: true };
}

window.promoteInRoblox = promoteInRoblox;
window.executeOrgRank = executeOrgRank;
window.saveRankBotConfig = saveRankBotConfig;
window.loadRankBotConfig = loadRankBotConfig;
