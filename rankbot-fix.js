/* Ensure rank bot saves with enabled:true and maps auto → autoFromSessions */
(function () {
  var _save = window.saveRankBotSettings;
  window.saveRankBotSettings = async function (orgId, bot) {
    bot = bot || {};
    if (bot.enabled === undefined || bot.enabled === null) bot.enabled = true;
    if (bot.autoFromSessions === undefined && bot.auto !== undefined) {
      bot.autoFromSessions = bot.auto;
    }
    if (typeof _save === 'function') return _save(orgId, bot);
    var gid = String(bot.groupId || '').replace(/\D/g, '');
    if (!gid) throw new Error('Group ID is required');
    var s = {};
    try { s = JSON.parse(localStorage.getItem('guildora_org_settings_' + orgId) || '{}'); } catch (e) {}
    s.rankBot = {
      enabled: !!bot.enabled,
      groupId: gid,
      apiKey: bot.apiKey || bot.openCloudKey || '',
      openCloudKey: bot.apiKey || bot.openCloudKey || '',
      autoFromSessions: bot.autoFromSessions !== false,
      updatedAt: Date.now()
    };
    localStorage.setItem('guildora_org_settings_' + orgId, JSON.stringify(s));
    localStorage.setItem('guildora_rankbot_' + orgId, JSON.stringify(s.rankBot));
    if (typeof orgStorePut === 'function') {
      await orgStorePut(orgId, 'settings', s);
      await orgStorePut(orgId, 'rankbot', s.rankBot);
    }
    return true;
  };
})();
