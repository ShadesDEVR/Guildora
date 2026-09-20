/* Guildora rank helpers — load after app.js (exposes window.*) */
(function (w) {
  function rankBindLimit(plan) {
    plan = plan || 'Free';
    if (plan === 'Guild+' || plan === 'Plus') return 244;
    if (plan === 'Pro') return 40;
    return 15;
  }
  function loadRankBinds(orgId) {
    try {
      var raw = localStorage.getItem('guildora_rank_binds_' + orgId);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    try {
      var s = typeof loadOrgSettings === 'function' ? loadOrgSettings(orgId) : {};
      if (s && Array.isArray(s.rankBinds)) return s.rankBinds;
    } catch (e2) {}
    return [];
  }
  async function saveRankBinds(orgId, binds) {
    binds = Array.isArray(binds) ? binds : [];
    localStorage.setItem('guildora_rank_binds_' + orgId, JSON.stringify(binds));
    var s = typeof loadOrgSettings === 'function' ? loadOrgSettings(orgId) : {};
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
      var data = await api('/rankbot/' + encodeURIComponent(orgId) + '/roles');
      return (data && data.roles) || [];
    } catch (e) {
      console.warn('fetchGroupRoles', e);
      return [];
    }
  }
  function orgHasProRank(org) {
    try {
      var u = (org && org.ownerUsername) || (typeof getUser === 'function' ? getUser() : null);
      var p = typeof effectiveOrgPlan === 'function' ? effectiveOrgPlan(org, u) : (org && org.plan);
      return p === 'Pro' || p === 'Guild+' || p === 'Plus';
    } catch (e) {
      return false;
    }
  }
  async function executeOrgRank(orgId, payload) {
    if (typeof apiEnabled !== 'function' || !apiEnabled()) throw new Error('API offline — check Worker URL in app.js');
    var data = await api('/orgs/' + encodeURIComponent(orgId) + '/rank', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    });
    if (data && data.ok === false) throw new Error(data.error || 'Rank failed');
    return data;
  }
  async function promoteInRoblox(orgId, username, toRank, reason) {
    var payload = {
      username: String(username || '').trim().replace(/^@/, ''),
      toRank: String(toRank || '').trim(),
      reason: reason || 'Promotion',
    };
    if (!payload.username || !payload.toRank) throw new Error('username and rank required');
    var queued = false;
    try {
      if (typeof apiEnabled === 'function' && apiEnabled()) {
        await api('/rankbot/' + encodeURIComponent(orgId) + '/enqueue', {
          method: 'POST',
          body: JSON.stringify(Object.assign({}, payload, { by: typeof getUser === 'function' ? getUser() : null })),
        });
        queued = true;
      }
    } catch (e) {
      console.warn('enqueue rank', e);
    }
    try {
      var res = await executeOrgRank(orgId, payload);
      return Object.assign({ ok: true, ranked: true }, res || {});
    } catch (e2) {
      var msg = String(e2.message || e2);
      if (msg === 'not found' || msg.indexOf('404') >= 0) {
        msg = 'Worker rank route missing — redeploy Worker (npx wrangler deploy). Job is still queued for the in-game RankBot script.';
      }
      if (msg.indexOf('user is not in the group') >= 0) {
        msg = 'That user is not in the Roblox group. They must join the group first.';
      }
      if (msg.indexOf('rank bot disabled') >= 0) {
        msg = 'Turn Rank bot ON in Settings → Roblox Integration and Save.';
      }
      return { ok: true, queued: queued, error: msg };
    }
  }

  w.rankBindLimit = rankBindLimit;
  w.loadRankBinds = loadRankBinds;
  w.saveRankBinds = saveRankBinds;
  w.fetchGroupRoles = fetchGroupRoles;
  w.promoteInRoblox = promoteInRoblox;
  w.executeOrgRank = w.executeOrgRank || executeOrgRank;
  if (typeof w.orgHasPro !== 'function') w.orgHasPro = orgHasProRank;
  console.log('[Guildora] rank helpers ready');
})(typeof window !== 'undefined' ? window : globalThis);
