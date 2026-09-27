/* Time-based rank progression (Pro / Guild+) */
(function (w) {
  function loadRankProgression(orgId) {
    try { return JSON.parse(localStorage.getItem('guildora_progression_' + orgId) || '[]'); }
    catch (e) { return []; }
  }
  function saveRankProgression(orgId, rules) {
    localStorage.setItem('guildora_progression_' + orgId, JSON.stringify(rules || []));
    try {
      if (typeof orgStorePut === 'function') orgStorePut(orgId, 'progression', rules || []);
    } catch (e) {}
  }
  function loadMemberJoinedMap(orgId) {
    try { return JSON.parse(localStorage.getItem('guildora_joined_' + orgId) || '{}'); }
    catch (e) { return {}; }
  }
  function noteMemberJoined(orgId, username, at) {
    if (!username) return;
    var map = loadMemberJoinedMap(orgId);
    var k = String(username).toLowerCase();
    if (!map[k]) map[k] = at || Date.now();
    localStorage.setItem('guildora_joined_' + orgId, JSON.stringify(map));
  }
  function planOf(org) {
    try {
      if (typeof getEffectiveOrgPlan === 'function' && org) return String(getEffectiveOrgPlan(org) || 'free').toLowerCase();
      if (org && org.plan) return String(org.plan).toLowerCase();
    } catch (e) {}
    return 'free';
  }
  async function runRankProgression(orgId) {
    var org = null;
    try {
      if (typeof getCurrentOrg === 'function') org = getCurrentOrg();
      if ((!org || String(org.id) !== String(orgId)) && typeof loadPlatformOrgs === 'function') {
        org = (loadPlatformOrgs() || []).find(function (o) { return String(o.id) === String(orgId); });
      }
    } catch (e) {}
    var plan = planOf(org);
    if (plan === 'free' || plan === 'basic') {
      return { ok: false, promoted: 0, message: 'Time promotions require Pro or Guild+.', log: [] };
    }
    var rules = loadRankProgression(orgId);
    if (!rules.length) return { ok: true, promoted: 0, message: 'No rules configured.', log: [] };
    var joined = loadMemberJoinedMap(orgId);
    var log = [];
    var promoted = 0;
    var now = Date.now();
    var dayMs = 86400000;
    var names = Object.keys(joined);
    for (var i = 0; i < names.length; i++) {
      var uname = names[i];
      var days = (now - joined[uname]) / dayMs;
      for (var r = 0; r < rules.length; r++) {
        var rule = rules[r];
        if (days >= (rule.afterDays || 0)) {
          try {
            if (typeof executeOrgRank === 'function') {
              await executeOrgRank(orgId, {
                username: uname,
                toRank: rule.toRank,
                reason: 'Time promotion after ' + rule.afterDays + ' days'
              });
              promoted++;
              log.push({ username: uname, fromRank: rule.fromRank, toRank: rule.toRank, at: now });
            }
          } catch (e) {
            log.push({ username: uname, toRank: rule.toRank, error: String(e.message || e) });
          }
          break;
        }
      }
    }
    try { localStorage.setItem('guildora_progression_log_' + orgId, JSON.stringify(log.slice(0, 50))); } catch (e) {}
    return { ok: true, promoted: promoted, message: 'Checked ' + names.length + ' members. Promoted: ' + promoted, log: log };
  }
  w.loadRankProgression = loadRankProgression;
  w.saveRankProgression = saveRankProgression;
  w.noteMemberJoined = noteMemberJoined;
  w.runRankProgression = runRankProgression;
})(window);
