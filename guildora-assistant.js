/* Guildora Assistant  -  top AI tab finder + bottom-right support */
(function () {
  'use strict';

  var TABS = [
    { href: 'org-home.html', name: 'Home', keys: 'home dashboard overview greeting standing' },
    { href: 'org-wall.html', name: 'Wall', keys: 'wall post posts thread announcement feed' },
    { href: 'org-activity.html', name: 'Activity', keys: 'activity online tracking presence' },
    { href: 'org-quotas.html', name: 'Quotas', keys: 'quota quotas department requirements' },
    { href: 'org-leaderboard.html', name: 'Leaderboard', keys: 'leaderboard rank ranks top scores grades' },
    { href: 'org-servers.html', name: 'Servers', keys: 'servers game connector live players place' },
    { href: 'org-sessions.html', name: 'Sessions', keys: 'session sessions training shift tryout host grade check' },
    { href: 'org-modcalls.html', name: 'Mod Calls', keys: 'modcall mod call moderation help in-game' },
    { href: 'org-notices.html', name: 'Notices', keys: 'notice loa resign leave absence mailbox' },
    { href: 'org-users.html', name: 'Staff', keys: 'staff users members list roster' },
    { href: 'org-lookup.html', name: 'Lookup', keys: 'lookup search player audit warn ban logbook' },
    { href: 'org-profile.html', name: 'My Profile', keys: 'profile me passport account' },
    { href: 'org-alliances.html', name: 'Alliances', keys: 'alliance alliances partners' },
    { href: 'org-appeals.html', name: 'Appeals', keys: 'appeal appeals ban unban review' },
    { href: 'org-history.html', name: 'History', keys: 'history logs promotions demotions warns bans' },
    { href: 'org-rules.html', name: 'Rules', keys: 'rules guidelines handbook' },
    { href: 'org-ranks.html', name: 'Ranking', keys: 'ranking ranks roles permissions binds promote demote' },
    { href: 'org-badges.html', name: 'Badges', keys: 'badge badges verified business icons' },
    { href: 'org-plans.html', name: 'Plans', keys: 'plans pricing premium guild plus pro buy upgrade billing checkout ultimate' },
    { href: 'org-easyhook.html', name: 'Hooks', keys: 'easy hook discord webhook session alert youtube bot channel playlist comments pin delete' },
    { href: 'org-youtube.html', name: 'Social', keys: 'tiktok social kick clips playlist comments pin delete games' },
    { href: 'org-settings.html', name: 'Settings', keys: 'settings theme plan rankbot connector integration' },
    { href: 'staff-hub.html', name: 'Staff Hub', keys: 'staff hub admin panel quotas moderation' }
  ];

  function isOrgPage() {
    var path = (location.pathname || '').toLowerCase();
    var file = path.split('/').pop() || '';
    if (file.indexOf('org-') === 0 || file.indexOf('staff-hub') === 0) return true;
    if (path.indexOf('/org-') >= 0 || path.indexOf('staff-hub') >= 0) return true;
    if (document.body && (document.body.classList.contains('org-workspace') || document.querySelector('.dashboard.org-workspace, .org-workspace'))) return true;
    return false;
  }
  function getUserName() {
    try {
      if (typeof getUser === 'function') return getUser() || '';
      return localStorage.getItem('guildora_user') || '';
    } catch (e) { return ''; }
  }
  function isPlatformAdmin() {
    try {
      if (typeof isAdmin === 'function') return isAdmin(getUserName());
    } catch (e) {}
    var u = String(getUserName()).toLowerCase();
    return u === 'gsdobie' || u === 'bixqen';
  }
  function orgId() {
    try {
      if (typeof getCurrentOrg === 'function') {
        var o = getCurrentOrg();
        if (o && o.id) return o.id;
      }
    } catch (e) {}
    try { return sessionStorage.getItem('guildora_current_org') || ''; } catch (e2) { return ''; }
  }

  function scoreTab(q, tab) {
    q = String(q || '').toLowerCase().trim();
    if (!q) return 0;
    var name = tab.name.toLowerCase();
    var keys = (tab.keys + ' ' + name).toLowerCase();
    var score = 0;
    if (name === q) score += 100;
    if (name.indexOf(q) === 0) score += 50;
    if (name.indexOf(q) >= 0) score += 30;
    q.split(/\s+/).forEach(function (w) {
      if (w.length < 2) return;
      if (keys.indexOf(w) >= 0) score += 12;
    });
    return score;
  }

  function findTabs(q) {
    return TABS.map(function (t) {
      return { tab: t, score: scoreTab(q, t) };
    }).filter(function (x) { return x.score > 0; })
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, 6);
  }

  async function handleRankAI(text) {
    var q = String(text || '').toLowerCase().trim();
    var org = null;
    try { org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null; } catch (e) {}
    if (!org || !org.id) return null;
    var me = getUserName();
    var owner = String(org.ownerUsername || '').toLowerCase() === String(me).toLowerCase();
    var can = owner || (typeof hasPerm === 'function' && hasPerm(org, me, 'action_manage_binds'));
    function lines(binds) {
      return (binds || []).map(function (b) {
        return (b.name || b) + ' → ' + (b.role || 'member');
      }).join('\n');
    }
    if (/sync rank|auto sync|sync roblox|make permissions|set permissions/.test(q)) {
      if (!can) return { text: 'Only the owner, or a role that can edit roles, can sync ranks.' };
      if (typeof syncGroupRolesToPromotable !== 'function') return { text: 'Open More → Ranking once so sync can load, then ask me again.' };
      try {
        var out = await syncGroupRolesToPromotable(org.id);
        return { text: 'Synced ' + ((out.roles && out.roles.length) || 0) + ' Roblox ranks and matched their permissions.\n' + lines(out.binds), href: 'org-ranks.html', label: 'Open Ranking' };
      } catch (err) {
        return { text: (err && err.message) || 'Sync failed.' };
      }
    }
    if (/what roles|show roles|list roles|see roles|which roles/.test(q)) {
      var binds = typeof loadRankBinds === 'function' ? (loadRankBinds(org.id) || []) : [];
      if (!binds.length && can && typeof syncGroupRolesToPromotable === 'function') {
        try {
          var synced = await syncGroupRolesToPromotable(org.id);
          binds = synced.binds || [];
        } catch (e2) {}
      }
      if (!binds.length) return { text: 'No ranks saved yet. Say “sync ranks”.' };
      return { text: lines(binds), href: 'org-ranks.html', label: 'Open Ranking' };
    }
    var setRole = q.match(/^set\s+(.+?)\s+to\s+(owner|admin|moderator|staff|member|viewer)\b/);
    if (setRole) {
      if (!can) return { text: 'You cannot change role permissions.' };
      var binds2 = typeof loadRankBinds === 'function' ? (loadRankBinds(org.id) || []) : [];
      var want = setRole[1].trim();
      var roleId = setRole[2];
      var hit = null;
      binds2.forEach(function (b) {
        if (String(b.name || '').toLowerCase() === want) {
          b.role = roleId;
          b.roleLocked = true;
          b.roleSource = 'manual';
          hit = b;
        }
      });
      if (!hit) return { text: 'I do not see a Roblox rank called “' + want + '”. Say “show roles”.' };
      if (typeof saveRankBinds === 'function') await saveRankBinds(org.id, binds2);
      return { text: hit.name + ' now uses ' + roleId + ' permissions.' };
    }
    var give = q.match(/^(give|remove)\s+(owner|admin|moderator|staff|member|viewer)\s+(.+)$/);
    if (give) {
      if (!can || typeof loadOrgRoles !== 'function' || typeof saveOrgRoles !== 'function') return { text: 'You cannot edit those permissions.' };
      var which = give[2];
      var phrase = give[3].trim();
      var keys = (typeof GUILDORA_PERM_KEYS !== 'undefined' ? GUILDORA_PERM_KEYS : []);
      var perm = null;
      keys.forEach(function (p) {
        var label = String(p.label || '').toLowerCase();
        if (label === phrase || label.indexOf(phrase) >= 0 || phrase.indexOf(label) >= 0) perm = perm || p;
      });
      if (!perm) return { text: 'I do not know that permission. Try “give staff host sessions” or “give member view rules”.' };
      var roles = loadOrgRoles(org.id) || [];
      var changed = false;
      roles.forEach(function (r) {
        if (r.id !== which) return;
        r.perms = Array.isArray(r.perms) ? r.perms.slice() : [];
        var i = r.perms.indexOf(perm.id);
        if (give[1] === 'give' && i < 0) { r.perms.push(perm.id); changed = true; }
        if (give[1] === 'remove' && i >= 0) { r.perms.splice(i, 1); changed = true; }
        if (r.id === 'member') r.memberCustom = true;
      });
      if (!changed) return { text: which + ' already ' + (give[1] === 'give' ? 'has' : 'does not have') + ' ' + perm.label + '.' };
      saveOrgRoles(org.id, roles);
      return { text: (give[1] === 'give' ? 'Gave' : 'Removed') + ' “' + perm.label + '” on ' + which + '.' };
    }
    return null;
  }

  function answerLocal(msg) {
    var q = String(msg || '').toLowerCase();
    var hits = findTabs(q);
    if (/youtube|playlist|comment|tiktok|social/.test(q)) {
      return { text: 'Hooks holds Easy Hook and the YouTube bot. Session alerts still post for every plan. Social is Guild Ultimate: TikTok, Kick clips, playlists, comment search, pin, and delete.', href: 'org-easyhook.html', label: 'Open Hooks' };
    }
    if (/easy hook|webhook|discord alert/.test(q)) {
      return { text: 'Easy Hook posts session alerts to a Discord webhook. Premium, Guild Plus, and Ultimate can use it.', href: 'org-easyhook.html', label: 'Open Easy Hook' };
    }
    if (/ultimate/.test(q)) {
      return { text: 'Guild Ultimate is gifted by a platform admin. It includes Guild Plus, 30 orgs, 500 rank binds, and the YouTube bot.', href: 'org-plans.html', label: 'Open Plans' };
    }
    if (/modcall|mod call|!modcall/.test(q)) {
      return { text: 'Mod Calls is where in-game !modcall reports show up. Staff can claim, join the server, and resolve them.', href: 'org-modcalls.html', label: 'Open Mod Calls' };
    }
    if (/session|training|host|grade/.test(q)) {
      return { text: 'Sessions lets you host trainings, mark checklist phases, grade staff, and join live servers.', href: 'org-sessions.html', label: 'Open Sessions' };
    }
    if (/rank bot|rankbot|promote|demote|bind/.test(q)) {
      return { text: 'Ranking + Settings → Rank Bot is where you map roles, test ranks, and turn auto-ranking on (Pro/Guild+).', href: 'org-ranks.html', label: 'Open Ranking' };
    }
    if (/ban|warn|lookup|player/.test(q)) {
      return { text: 'Lookup is for searching a player, viewing connection stats, and adding reversible warns or notes.', href: 'org-lookup.html', label: 'Open Lookup' };
    }
    if (/appeal/.test(q)) {
      return { text: 'Appeals is where banned users submit a case and staff accept, deny, or reply.', href: 'org-appeals.html', label: 'Open Appeals' };
    }
    if (/loa|resign|notice/.test(q)) {
      return { text: 'Notices covers LOA and resign requests. Staff approve or deny them there.', href: 'org-notices.html', label: 'Open Notices' };
    }
    if (/setting|theme|connector|api/.test(q)) {
      return { text: 'Org Settings has theme, plan, Roblox integration, game connector script, and rank bot keys.', href: 'org-settings.html', label: 'Open Settings' };
    }
    if (/support|help|human|admin|staff help/.test(q)) {
      return { text: 'You can message Guildora platform admins from the Support panel (bottom right). They get notified and can reply.', href: null, label: null, openSupport: true };
    }
    if (hits.length) {
      var top = hits[0].tab;
      var list = hits.map(function (h) { return h.tab.name; }).join(', ');
      return { text: 'Best match: ' + top.name + '. Other options: ' + list + '.', href: top.href, label: 'Go to ' + top.name };
    }
    return { text: 'Try asking for a feature (sessions, modcalls, ranks, appeals) or open Support to reach a Guildora admin.', href: null, label: null };
  }

  /* ---- Support tickets (local + shared for platform admins) ---- */
  function loadTickets() {
    try { return JSON.parse(localStorage.getItem('guildora_support_tickets') || '[]'); } catch (e) { return []; }
  }
  function saveTickets(list) {
    localStorage.setItem('guildora_support_tickets', JSON.stringify(list || []));
  }
  function addTicket(text) {
    var list = loadTickets();
    var t = {
      id: 't_' + Date.now(),
      from: getUserName() || 'Guest',
      orgId: orgId() || null,
      text: String(text || '').trim(),
      status: 'open',
      createdAt: Date.now(),
      replies: []
    };
    list.unshift(t);
    if (list.length > 100) list = list.slice(0, 100);
    saveTickets(list);
    // flag for admins
    try { localStorage.setItem('guildora_support_unread', '1'); } catch (e) {}
    return t;
  }
  function replyTicket(id, text) {
    var list = loadTickets();
    var hit = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        list[i].replies = list[i].replies || [];
        list[i].replies.push({ from: getUserName() || 'admin', text: text, at: Date.now() });
        list[i].status = 'replied';
        hit = list[i];
      }
    }
    saveTickets(list);
    if (hit && hit.from && typeof pushMail === 'function') {
      pushMail(hit.from, {
        id: 'sup' + Date.now(),
        type: 'support',
        title: 'Support replied',
        body: text,
        from: getUserName() || 'Guildora',
        at: Date.now(),
        read: false
      });
    }
    try {
      if (window.Notification && Notification.permission === 'granted') {
        var me = String(getUserName() || '').toLowerCase();
        if (hit && String(hit.from || '').toLowerCase() === me) {
          new Notification('Guildora support', { body: text });
        }
      }
    } catch (e) {}
    return hit;
  }
  function cannedList() {
    var base = [
      'Thanks for writing in. What org is this, and what were you trying to do?',
      'Can you hard refresh (Ctrl+Shift+R) and tell me if it still happens?',
      'That feature is on Premium or Guild Plus. Open Plans inside the org to upgrade.',
      'I closed this on our side. Reply here if it comes back.'
    ];
    try {
      var extra = JSON.parse(localStorage.getItem('guildora_support_canned') || '[]');
      if (extra && extra.length) return base.concat(extra);
    } catch (e) {}
    return base;
  }
  function saveCustomCanned(text) {
    var extra = [];
    try { extra = JSON.parse(localStorage.getItem('guildora_support_canned') || '[]'); } catch (e) {}
    extra.unshift(text);
    localStorage.setItem('guildora_support_canned', JSON.stringify(extra.slice(0, 12)));
  }
  function askText(title, placeholder) {
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.className = 'overlay active';
      ov.style.zIndex = '2147483647';
      ov.innerHTML = '<div class="modal" style="max-width:420px"><h2>' + title + '</h2><input id="g-ask" style="width:100%;margin:0.8rem 0 1rem;padding:0.6rem 0.7rem;border-radius:10px;border:1px solid rgba(255,255,255,0.12);background:#12161f;color:#fff" placeholder="' + (placeholder || '') + '"><div class="modal-actions"><button class="btn btn-ghost" type="button" data-no>Cancel</button><button class="btn btn-primary" type="button" data-yes>Save</button></div></div>';
      document.body.appendChild(ov);
      var input = ov.querySelector('#g-ask');
      input.focus();
      function done(val) { ov.remove(); resolve(val); }
      ov.querySelector('[data-no]').onclick = function () { done(''); };
      ov.querySelector('[data-yes]').onclick = function () { done((input.value || '').trim()); };
      input.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); done((input.value || '').trim()); } };
    });
  }
  function toast(text) {
    var el = document.getElementById('g-support-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'g-support-toast';
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.style.display = 'block';
    el.onclick = function () { openSupport(); el.style.display = 'none'; };
    setTimeout(function () { if (el) el.style.display = 'none'; }, 7000);
  }
  function checkMailNotice() {
    var me = getUserName();
    if (!me || typeof loadMailbox !== 'function') return;
    var unread = loadMailbox(me).filter(function (m) { return !m.read && (m.type === 'support' || (m.title || '').indexOf('Support') >= 0); });
    if (!unread.length) return;
    var seenKey = 'guildora_support_seen_' + me.toLowerCase();
    var seen = [];
    try { seen = JSON.parse(localStorage.getItem(seenKey) || '[]'); } catch (e) { seen = []; }
    var fresh = unread.filter(function (m) { return seen.indexOf(String(m.id)) < 0; });
    if (!fresh.length) return;
    fresh.forEach(function (m) { seen.push(String(m.id)); });
    try { localStorage.setItem(seenKey, JSON.stringify(seen.slice(-40))); } catch (e2) {}
    var btn = document.getElementById('g-support-btn');
    if (btn) btn.style.boxShadow = '0 0 0 3px #fbbf24, 0 8px 28px rgba(37,99,235,0.45)';
    toast('New support reply in your mailbox: ' + (fresh[0].body || fresh[0].title || 'Open support'));
    try {
      if (window.Notification && Notification.permission === 'granted') {
        new Notification('Guildora support', { body: fresh[0].body || 'You have a new reply.' });
      }
    } catch (e3) {}
  }

  function css() {
    if (document.getElementById('g-assist-css')) return;
    var s = document.createElement('style');
    s.id = 'g-assist-css';
    s.textContent = [
      '.g-ai-bar{position:fixed !important;top:0 !important;left:0 !important;right:0 !important;z-index:2147483000 !important;display:flex !important;align-items:center;gap:0.5rem;padding:0.5rem 0.85rem;background:#07090e !important;border-bottom:1px solid rgba(59,130,246,0.45);box-shadow:0 8px 24px rgba(0,0,0,0.45);visibility:visible !important;opacity:1 !important}',
      '.g-ai-bar input{flex:1;min-width:0;padding:0.55rem 0.85rem;border-radius:12px;border:1px solid rgba(255,255,255,0.1);background:#12161f;color:#e2e8f0;font-size:0.88rem}',
      '.g-ai-bar input:focus{outline:none;border-color:rgba(59,130,246,0.45)}',
      '.g-ai-bar button{padding:0.5rem 0.85rem;border-radius:10px;border:none;background:#2563eb;color:#fff;font-weight:600;font-size:0.82rem;cursor:pointer;white-space:nowrap}',
      '.g-ai-suggest{position:fixed;left:0.85rem;right:0.85rem;top:52px;background:#12161f;border:1px solid rgba(255,255,255,0.08);border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,0.45);max-height:240px;overflow:auto;display:none;z-index:2147483001}',
      '.g-ai-suggest.show{display:block}',
      '.g-ai-suggest a{display:flex;align-items:center;gap:0.5rem;padding:0.65rem 0.85rem;color:#e2e8f0;text-decoration:none;font-size:0.86rem;border-bottom:1px solid rgba(255,255,255,0.04)}',
      '.g-ai-suggest a:hover{background:rgba(59,130,246,0.12)}',
      '.g-ai-wrap{position:relative;flex:1;display:flex}',
      '.g-support-btn{position:fixed !important;right:16px !important;bottom:16px !important;z-index:2147483646 !important;width:52px;height:52px;padding:0;border-radius:50%;border:none;cursor:pointer;background:#2563eb;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,0.4);display:flex !important;align-items:center;justify-content:center;visibility:visible !important;opacity:1 !important;pointer-events:auto !important}',
      '.g-support-btn:hover{transform:scale(1.06)}',
      '.g-support-panel{position:fixed !important;right:16px !important;bottom:78px !important;z-index:2147483646 !important;width:min(400px,calc(100vw - 1.5rem));height:min(560px,72vh);background:#0e1219;border:1px solid rgba(255,255,255,0.1);border-radius:16px;box-shadow:0 20px 50px rgba(0,0,0,0.5);display:none;flex-direction:column;overflow:hidden}',
      '.g-support-panel.open{display:flex}',
      '.g-support-panel.full{position:fixed !important;inset:0 !important;width:100% !important;height:100% !important;max-height:none !important;border-radius:0 !important;bottom:0 !important;right:0 !important}',
      '.g-support-hd{padding:0.85rem 1rem;border-bottom:1px solid rgba(255,255,255,0.06);display:flex;align-items:center;justify-content:space-between;gap:0.4rem}',
      '.g-support-hd strong{color:#f1f5f9;font-size:0.92rem}',
      '.g-support-hd .hd-actions{display:flex;gap:0.25rem}',
      '.g-support-hd button{background:transparent;border:none;color:#94a3b8;cursor:pointer;font-size:0.95rem;padding:0.2rem 0.4rem}',
      '.g-support-body{flex:1;overflow:auto;padding:0.85rem 1rem;display:flex;flex-direction:column;gap:0.45rem;background:#0b0e14}',
      '.g-msg{padding:0.55rem 0.75rem;font-size:0.84rem;line-height:1.4;max-width:78%;word-wrap:break-word}',
      '.g-msg.them,.g-msg.bot{align-self:flex-start;background:#3a4150;color:#e7e9ee;border-radius:16px 16px 16px 4px}',
      '.g-msg.me{align-self:flex-end;background:#2563eb;color:#fff;border-radius:16px 16px 4px 16px}',
      '.g-msg a{color:#dbeafe;font-weight:700}',
      '.g-support-ft{padding:0.65rem;border-top:1px solid rgba(255,255,255,0.06);display:flex;gap:0.4rem;background:#0e1219}',
      '.g-support-ft input{flex:1;padding:0.55rem 0.7rem;border-radius:10px;border:1px solid rgba(255,255,255,0.1);background:#12161f;color:#e2e8f0;font-size:0.84rem}',
      '.g-support-ft button{padding:0.55rem 0.75rem;border-radius:10px;border:none;background:#2563eb;color:#fff;font-weight:600;cursor:pointer;font-size:0.8rem}',
      '.g-support-tabs{display:flex;gap:0.35rem;padding:0.5rem 0.85rem 0;background:#0e1219}',
      '.g-support-tabs button{flex:1;padding:0.35rem;border-radius:8px;border:1px solid rgba(255,255,255,0.08);background:transparent;color:#94a3b8;font-size:0.75rem;cursor:pointer}',
      '.g-support-tabs button.on{background:rgba(37,99,235,0.2);color:#bfdbfe;border-color:rgba(37,99,235,0.45)}',
      '.g-canned{display:flex;flex-wrap:wrap;gap:0.3rem;padding:0.35rem 0.7rem 0}',
      '.g-canned button{border:1px solid rgba(255,255,255,0.1);background:#161b26;color:#cbd5e1;border-radius:999px;padding:0.25rem 0.55rem;font-size:0.7rem;cursor:pointer}',
      '.g-ticket{display:flex;flex-direction:column;align-items:stretch;gap:0.35rem;padding:0.45rem 0;margin-bottom:0.6rem;border-bottom:1px solid rgba(255,255,255,0.06)}',
      '.g-mini{display:flex;gap:0.3rem;margin-top:0.3rem}',
      '.g-mini button{border:0;background:#1e293b;color:#e2e8f0;border-radius:8px;padding:0.28rem 0.5rem;font-size:0.72rem;cursor:pointer}',
      '#g-support-toast{position:fixed;right:16px;bottom:78px;z-index:2147483645;background:#12141c;color:#e4e4e7;border:1px solid rgba(37,99,235,0.45);border-radius:12px;padding:0.7rem 0.85rem;max-width:280px;box-shadow:0 12px 30px rgba(0,0,0,0.4);display:none}',
      '@media(max-width:720px){.g-ai-bar{padding:0.45rem 0.65rem}.g-support-btn{right:0.75rem;bottom:0.75rem}.g-support-panel{width:calc(100vw - 1rem);right:0.5rem}}'
    ].join('');
    document.head.appendChild(s);
  }

  function mountTopAI() {
    if (!isOrgPage()) return;
    if (document.getElementById('g-ai-bar')) return;
    var bar = document.createElement('div');
    bar.id = 'g-ai-bar';
    bar.className = 'g-ai-bar';
    bar.innerHTML =
      '<span style="color:#93c5fd;font-size:0.72rem;font-weight:800;letter-spacing:0.06em">AI</span>' +
      '<div class="g-ai-wrap"><input id="g-ai-input" type="text" placeholder="Sync ranks, show roles, or find a tab" autocomplete="off" />' +
      '<div class="g-ai-suggest" id="g-ai-suggest"></div></div>' +
      '<button type="button" id="g-ai-go">Ask</button>';
    document.body.appendChild(bar);
    document.body.style.paddingTop = '56px';

    var input = document.getElementById('g-ai-input');
    var sug = document.getElementById('g-ai-suggest');
    function paint() {
      var hits = findTabs(input.value);
      if (!hits.length || !input.value.trim()) {
        sug.classList.remove('show');
        sug.innerHTML = '';
        return;
      }
      sug.innerHTML = hits.map(function (h) {
        var shown = (typeof guildoraPretty === 'function' && guildoraPretty(h.tab.href)) || h.tab.href;
        return '<a href="' + shown + '" data-page="' + h.tab.href + '"><strong>' + h.tab.name + '</strong><span style="color:#64748b;font-size:0.75rem;margin-left:auto">Open</span></a>';
      }).join('');
      sug.classList.add('show');
    }
    input.addEventListener('input', paint);
    function goAsk() {
      var q = input.value;
      handleRankAI(q).then(function (rankAns) {
        if (rankAns) {
          openSupport();
          pushMe(q);
          pushBot(rankAns.text, rankAns.href, rankAns.label);
          sug.classList.remove('show');
          return;
        }
        var hits = findTabs(q);
        if (hits.length) location.href = (typeof guildoraPretty === 'function' && guildoraPretty(hits[0].tab.href)) || hits[0].tab.href;
        else {
          openSupport();
          pushBot('I could not match that. Try “sync ranks”, “show roles”, or a tab name.');
        }
      });
    }
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); goAsk(); }
      if (e.key === 'Escape') sug.classList.remove('show');
    });
    document.getElementById('g-ai-go').onclick = goAsk;
    document.addEventListener('click', function (e) {
      if (!bar.contains(e.target)) sug.classList.remove('show');
    });
  }

  var bodyEl;
  function pushBot(text, href, label) {
    if (!bodyEl) return;
    var d = document.createElement('div');
    d.className = 'g-msg bot';
    var safe = String(text || '').replace(/[&<>]/g, function (c) { return { '&': '&', '<': '<', '>': '>' }[c]; }).replace(/\n/g, '<br>');
    d.innerHTML = safe + (href && label ? ' <a href="' + href + '">' + label + ' →</a>' : '');
    bodyEl.appendChild(d);
    bodyEl.scrollTop = bodyEl.scrollHeight;
  }
  function pushMe(text) {
    if (!bodyEl) return;
    var d = document.createElement('div');
    d.className = 'g-msg me';
    d.textContent = text;
    bodyEl.appendChild(d);
    bodyEl.scrollTop = bodyEl.scrollHeight;
  }

  function openSupport() {
    var panel = document.getElementById('g-support-panel');
    if (panel) panel.classList.add('open');
  }

  function mountSupport() {
    if (document.getElementById('g-support-btn') && document.getElementById('g-support-panel')) return;
    var stale = document.getElementById('g-support-btn');
    if (stale) stale.remove();
    var stalePanel = document.getElementById('g-support-panel');
    if (stalePanel) stalePanel.remove();
    var btn = document.createElement('button');
    btn.id = 'g-support-btn';
    btn.className = 'g-support-btn';
    btn.type = 'button';
    btn.title = 'Support';
    btn.setAttribute('aria-label', 'Support');
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
    document.body.appendChild(btn);

    var panel = document.createElement('div');
    panel.id = 'g-support-panel';
    panel.className = 'g-support-panel';
    panel.innerHTML =
      '<div class="g-support-hd"><div><strong>Guildora Support</strong><div style="font-size:0.72rem;color:#94a3b8;margin-top:0.15rem">Owners · <span style="color:#93c5fd">GSDobie</span> · <span style="color:#fbbf24">Bixqen</span>' +
      (isPlatformAdmin() ? ' · <span style="color:#4ade80">You</span>' : '') +
      '</div></div><div class="hd-actions">' +
      '<button type="button" id="g-support-full" title="Full screen">Full</button>' +
      '<button type="button" id="g-support-x" title="Close">×</button></div></div>' +
      '<div class="g-support-tabs">' +
      '<button type="button" class="on" data-tab="ai">Assistant</button>' +
      '<button type="button" data-tab="human">Messages</button>' +
      (isPlatformAdmin() ? '<button type="button" data-tab="inbox">Inbox</button>' : '') +
      '</div>' +
      '<div class="g-canned" id="g-canned" style="display:none"></div>' +
      '<div class="g-support-body" id="g-support-body"></div>' +
      '<div class="g-support-ft">' +
      '<input id="g-support-input" type="text" placeholder="Message…" autocomplete="off" />' +
      '<button type="button" id="g-support-send">Send</button></div>';
    document.body.appendChild(panel);
    bodyEl = document.getElementById('g-support-body');

    var mode = 'ai';
    var activeTicket = null;
    pushBot('Hey. I can find a tab, explain a feature, or you can switch to Messages and talk to a person. What do you need?');

    function mineTickets() {
      return loadTickets().filter(function (t) {
        return String(t.from || '').toLowerCase() === String(getUserName() || 'Guest').toLowerCase();
      });
    }
    function paintCanned() {
      var box = document.getElementById('g-canned');
      if (!box) return;
      if (!isPlatformAdmin() || mode !== 'inbox') { box.style.display = 'none'; return; }
      box.style.display = 'flex';
      box.innerHTML = '';
      cannedList().forEach(function (line) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = line.slice(0, 42);
        b.title = line;
        b.onclick = function () {
          var input = document.getElementById('g-support-input');
          if (input) input.value = line;
        };
        box.appendChild(b);
      });
      var add = document.createElement('button');
      add.type = 'button';
      add.textContent = '+ Custom';
      add.onclick = function () {
        askText('Custom reply', 'Saved starter').then(function (text) {
          if (!text) return;
          saveCustomCanned(text);
          paintCanned();
        });
      };
      box.appendChild(add);
    }
    function paintHuman() {
      bodyEl.innerHTML = '';
      var mine = mineTickets();
      if (!mine.length) {
        pushBot('No messages yet. Tell us what broke and an admin will reply. You will also get it in your mailbox.');
        return;
      }
      mine.slice().reverse().forEach(function (t) {
        pushMe(t.text || '');
        (t.replies || []).forEach(function (r) { pushBot((r.from ? r.from + ': ' : '') + (r.text || '')); });
      });
    }
    function renderInbox() {
      bodyEl.innerHTML = '';
      activeTicket = null;
      var list = loadTickets();
      if (!list.length) { pushBot('No support tickets yet.'); return; }
      list.forEach(function (t) {
        var wrap = document.createElement('div');
        wrap.className = 'g-ticket';
        var userBubble = document.createElement('div');
        userBubble.className = 'g-msg them';
        userBubble.textContent = '@' + (t.from || 'user') + ': ' + (t.text || '');
        wrap.appendChild(userBubble);
        (t.replies || []).forEach(function (r) {
          var mine = String(r.from || '').toLowerCase() === String(getUserName() || '').toLowerCase();
          var b = document.createElement('div');
          b.className = 'g-msg ' + (mine ? 'me' : 'them');
          b.textContent = (r.text || '');
          wrap.appendChild(b);
        });
        var row = document.createElement('div');
        row.className = 'g-mini';
        function mini(label, fn) {
          var b = document.createElement('button');
          b.type = 'button';
          b.textContent = label;
          b.onclick = fn;
          row.appendChild(b);
        }
        mini('Copy', function () {
          var blob = '@' + (t.from || '') + ': ' + (t.text || '');
          if (navigator.clipboard) navigator.clipboard.writeText(blob).then(function () { toast('Copied'); });
        });
        mini('Copy user', function () {
          if (navigator.clipboard) navigator.clipboard.writeText(t.from || '').then(function () { toast('Copied @' + (t.from || '')); });
        });
        mini('Reply', function () { activeTicket = t.id; document.getElementById('g-support-input').focus(); });
        mini('Starter', function () {
          var line = cannedList()[0] || 'Thanks for writing in.';
          var input = document.getElementById('g-support-input');
          if (input) input.value = line;
          activeTicket = t.id;
        });
        mini('Close', function () {
          var all = loadTickets();
          all.forEach(function (x) { if (x.id === t.id) x.status = 'closed'; });
          saveTickets(all);
          renderInbox();
        });
        wrap.appendChild(row);
        bodyEl.appendChild(wrap);
      });
      try { localStorage.setItem('guildora_support_unread', '0'); } catch (e) {}
    }

    panel.querySelectorAll('.g-support-tabs button').forEach(function (b) {
      b.onclick = function () {
        panel.querySelectorAll('.g-support-tabs button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        mode = b.getAttribute('data-tab');
        bodyEl.innerHTML = '';
        paintCanned();
        if (mode === 'ai') pushBot('I can sync Roblox ranks, show roles, and set permissions. Try “sync ranks”, “show roles”, “set MR to staff”, or “give staff host sessions”.');
        else if (mode === 'human') paintHuman();
        else renderInbox();
      };
    });

    function send() {
      var input = document.getElementById('g-support-input');
      var text = (input.value || '').trim();
      if (!text) return;
      input.value = '';
      if (mode === 'inbox' && isPlatformAdmin()) {
        if (!activeTicket) {
          var open = loadTickets().filter(function (t) { return t.status !== 'closed'; })[0];
          activeTicket = open ? open.id : null;
        }
        if (!activeTicket) { pushBot('Pick Reply here on a ticket first.'); return; }
        replyTicket(activeTicket, text);
        pushMe(text);
        return;
      }
      pushMe(text);
      if (mode === 'human') {
        addTicket(text);
        pushBot('Sent. When someone replies it shows here and in your mailbox.');
        return;
      }
      handleRankAI(text).then(function (rankAns) {
        var ans = rankAns || answerLocal(text);
        pushBot(ans.text, ans.href, ans.label);
      });
    }

    document.getElementById('g-support-send').onclick = send;
    document.getElementById('g-support-input').onkeydown = function (e) {
      if (e.key === 'Enter') { e.preventDefault(); send(); }
    };
    document.getElementById('g-support-x').onclick = function () { panel.classList.remove('open'); panel.classList.remove('full'); };
    document.getElementById('g-support-full').onclick = function () {
      panel.classList.toggle('full');
      this.textContent = panel.classList.contains('full') ? 'Exit' : 'Full';
    };
    btn.onclick = function () {
      panel.classList.toggle('open');
      if (panel.classList.contains('open')) {
        try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {}
        if (mode === 'human') paintHuman();
      }
    };
    checkMailNotice();
  }

  window.GuildoraSupport = { open: openSupport, mount: mountSupport };
  function boot() {
    if (!document.body) return;
    css();
    mountTopAI();
    mountSupport();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  setTimeout(boot, 200);
  setTimeout(boot, 800);
  setTimeout(boot, 1800);
})();
