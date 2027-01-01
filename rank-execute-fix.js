/* rank-execute-fix.js  -  harden executeOrgRank with rankbot key */
(function () {
  var _orig = typeof executeOrgRank === 'function' ? executeOrgRank : null;
  window.executeOrgRank = async function (orgId, payload) {
    if (typeof apiEnabled === 'function' && !apiEnabled()) {
      throw new Error('API offline \u2014 Worker not reachable');
    }
    payload = Object.assign({}, payload || {});
    if (!payload.apiKey) {
      try {
        if (typeof loadRankBotSettings === 'function') {
          var bot = loadRankBotSettings(orgId) || {};
          if (bot.enabled === false) throw new Error('Rank bot is OFF \u2014 turn ON and Save in Settings');
          payload.apiKey = bot.apiKey || bot.openCloudKey || '';
          if (!payload.groupId && bot.groupId) payload.groupId = bot.groupId;
        }
      } catch (e) {
        if (/Rank bot is OFF/i.test(String(e.message || e))) throw e;
      }
    }
    if (!payload.apiKey && typeof getUserOpenCloudKey === 'function') {
      var uk = getUserOpenCloudKey();
      if (uk) payload.apiKey = uk;
    }
    if (!payload.apiKey) throw new Error('No Open Cloud API key \u2014 paste key in Settings \u2192 Rank bot and Save');
    if (!payload.username && typeof getUser === 'function') payload.username = getUser();
    if (!payload.toRank) throw new Error('Pick a rank target');
    if (_orig) return await _orig(orgId, payload);
    var data = await api('/orgs/' + encodeURIComponent(orgId) + '/rank', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (data && data.ok === false) throw new Error(data.error || 'Rank failed');
    return data;
  };
})();
