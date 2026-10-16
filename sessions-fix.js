/* sessions-fix.js — skip when org-sessions page owns host flow */
(function () {
  var API = (typeof GUILDORA_API === 'string' && GUILDORA_API) || 'https://guildora-api.adamjcocolin.workers.dev';
  API = String(API).replace(/\/$/, '');
  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }
  ready(function () {
    if (!/org-sessions\.html/i.test(location.pathname + location.href)) return;
    if (window.__guildoraSessionsPageOwns) return;
  });
})();
