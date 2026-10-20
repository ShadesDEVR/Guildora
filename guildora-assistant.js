/* Guildora Assistant — top AI tab finder + bottom-right support */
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

  function answerLocal(msg) {
    var q = String(msg || '').toLowerCase();
    var hits = findTabs(q);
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
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        list[i].replies = list[i].replies || [];
        list[i].replies.push({ from: getUserName() || 'admin', text: text, at: Date.now() });
        list[i].status = 'replied';
      }
    }
    saveTickets(list);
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
      '.g-support-panel{position:fixed !important;right:16px !important;bottom:78px !important;z-index:2147483646 !important;width:min(360px,calc(100vw - 1.5rem));max-height:min(480px,70vh);background:#0e1219;border:1px solid rgba(255,255,255,0.1);border-radius:16px;box-shadow:0 20px 50px rgba(0,0,0,0.5);display:none;flex-direction:column;overflow:hidden}',
      '.g-support-panel.open{display:flex}',
      '.g-support-hd{padding:0.85rem 1rem;border-bottom:1px solid rgba(255,255,255,0.06);display:flex;align-items:center;justify-content:space-between}',
      '.g-support-hd strong{color:#f1f5f9;font-size:0.92rem}',
      '.g-support-hd button{background:transparent;border:none;color:#94a3b8;cursor:pointer;font-size:1.1rem}',
      '.g-support-body{flex:1;overflow:auto;padding:0.85rem 1rem;display:flex;flex-direction:column;gap:0.55rem}',
      '.g-msg{padding:0.55rem 0.7rem;border-radius:12px;font-size:0.82rem;line-height:1.4;max-width:92%}',
      '.g-msg.bot{background:rgba(59,130,246,0.12);color:#cbd5e1;align-self:flex-start}',
      '.g-msg.me{background:rgba(34,197,94,0.15);color:#d1fae5;align-self:flex-end}',
      '.g-msg a{color:#93c5fd;font-weight:600}',
      '.g-support-ft{padding:0.65rem;border-top:1px solid rgba(255,255,255,0.06);display:flex;gap:0.4rem}',
      '.g-support-ft input{flex:1;padding:0.55rem 0.7rem;border-radius:10px;border:1px solid rgba(255,255,255,0.1);background:#12161f;color:#e2e8f0;font-size:0.84rem}',
      '.g-support-ft button{padding:0.55rem 0.75rem;border-radius:10px;border:none;background:#3b82f6;color:#fff;font-weight:600;cursor:pointer;font-size:0.8rem}',
      '.g-support-tabs{display:flex;gap:0.35rem;padding:0.5rem 0.85rem 0}',
      '.g-support-tabs button{flex:1;padding:0.35rem;border-radius:8px;border:1px solid rgba(255,255,255,0.08);background:transparent;color:#94a3b8;font-size:0.75rem;cursor:pointer}',
      '.g-support-tabs button.on{background:rgba(59,130,246,0.15);color:#93c5fd;border-color:rgba(59,130,246,0.3)}',
      '.g-ticket{padding:0.55rem 0.65rem;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);margin-bottom:0.4rem;font-size:0.78rem;color:#cbd5e1}',
      '.g-ticket strong{display:block;color:#e2e8f0;margin-bottom:0.2rem}',
      '@media(max-width:720px){.g-ai-bar{padding:0.45rem 0.65rem}.g-support-btn{right:0.75rem;bottom:0.75rem}}'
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
      '<span style="color:#93c5fd;font-size:0.72rem;font-weight:800;letter-spacing:0.06em">FIND TAB</span>' +
      '<div class="g-ai-wrap"><input id="g-ai-input" type="text" placeholder="Find a tab… sessions, modcalls, ranks" autocomplete="off" />' +
      '<div class="g-ai-suggest" id="g-ai-suggest"></div></div>' +
      '<button type="button" id="g-ai-go">Find</button>';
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
        return '<a href="' + h.tab.href + '"><strong>' + h.tab.name + '</strong><span style="color:#64748b;font-size:0.75rem;margin-left:auto">Open</span></a>';
      }).join('');
      sug.classList.add('show');
    }
    input.addEventListener('input', paint);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        var hits = findTabs(input.value);
        if (hits.length) location.href = hits[0].tab.href;
      }
      if (e.key === 'Escape') sug.classList.remove('show');
    });
    document.getElementById('g-ai-go').onclick = function () {
      var hits = findTabs(input.value);
      if (hits.length) location.href = hits[0].tab.href;
      else {
        openSupport();
        pushBot('I could not match a tab for that. Ask here or message a Guildora admin.');
      }
    };
    document.addEventListener('click', function (e) {
      if (!bar.contains(e.target)) sug.classList.remove('show');
    });
  }

  var bodyEl;
  function pushBot(text, href, label) {
    if (!bodyEl) return;
    var d = document.createElement('div');
    d.className = 'g-msg bot';
    d.innerHTML = text + (href && label ? ' <a href="' + href + '">' + label + ' →</a>' : '');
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
      '<div class="g-support-hd"><strong>Guildora Support</strong><button type="button" id="g-support-x">×</button></div>' +
      '<div class="g-support-tabs">' +
      '<button type="button" class="on" data-tab="ai">AI Assistant</button>' +
      '<button type="button" data-tab="human">Message Admins</button>' +
      (isPlatformAdmin() ? '<button type="button" data-tab="inbox">Admin Inbox</button>' : '') +
      '</div>' +
      '<div class="g-support-body" id="g-support-body"></div>' +
      '<div class="g-support-ft">' +
      '<input id="g-support-input" type="text" placeholder="Ask anything…" autocomplete="off" />' +
      '<button type="button" id="g-support-send">Send</button></div>';
    document.body.appendChild(panel);
    bodyEl = document.getElementById('g-support-body');

    var mode = 'ai';
    pushBot('Hi! Ask me where a feature is (sessions, ranks, modcalls…) or switch to Message Admins for human help.');

    panel.querySelectorAll('.g-support-tabs button').forEach(function (b) {
      b.onclick = function () {
        panel.querySelectorAll('.g-support-tabs button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        mode = b.getAttribute('data-tab');
        bodyEl.innerHTML = '';
        if (mode === 'ai') {
          pushBot('AI mode — ask to find a tab or how something works.');
        } else if (mode === 'human') {
          var mine = loadTickets().filter(function (t) {
            return String(t.from || '').toLowerCase() === String(getUserName() || 'Guest').toLowerCase();
          });
          if (!mine.length) pushBot('Describe your issue. GSDobie and Bixqen can reply from Platform Admin.');
          else {
            pushBot('Your tickets:');
            mine.slice(0, 6).forEach(function (t) {
              var reply = (t.replies && t.replies.length) ? ' Reply: ' + t.replies[t.replies.length - 1].text : ' Waiting on an admin.';
              pushBot((t.text || '') + ' — ' + reply);
            });
          }
        } else {
          renderInbox();
        }
      };
    });

    function renderInbox() {
      bodyEl.innerHTML = '';
      var list = loadTickets();
      if (!list.length) {
        pushBot('No support tickets yet.');
        return;
      }
      list.forEach(function (t) {
        var div = document.createElement('div');
        div.className = 'g-ticket';
        var replies = (t.replies || []).map(function (r) {
          return '<div style="margin-top:0.35rem;color:#86efac">@' + (r.from || 'admin') + ': ' + (r.text || '') + '</div>';
        }).join('');
        div.innerHTML = '<strong>@' + (t.from || '?') + (t.orgId ? ' · ' + t.orgId : '') + '</strong>' +
          (t.text || '') + replies +
          '<div style="margin-top:0.35rem;color:#64748b">' + new Date(t.createdAt).toLocaleString() + ' · ' + (t.status || 'open') + '</div>';
        if (isPlatformAdmin() && t.status !== 'closed') {
          var row = document.createElement('div');
          row.style.marginTop = '0.4rem';
          row.innerHTML = '<input data-reply style="width:100%;box-sizing:border-box;margin-bottom:0.35rem;padding:0.4rem 0.5rem;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:#0c0e14;color:#fff" placeholder="Reply to @' + (t.from || 'user') + '">';
          var send = document.createElement('button');
          send.type = 'button';
          send.textContent = 'Reply';
          send.style.cssText = 'border:0;background:#2563eb;color:#fff;border-radius:8px;padding:0.35rem 0.6rem;cursor:pointer;font-weight:700';
          send.onclick = function () {
            var text = (row.querySelector('[data-reply]').value || '').trim();
            if (!text) return;
            replyTicket(t.id, text);
            renderInbox();
          };
          row.appendChild(send);
          div.appendChild(row);
        }
        bodyEl.appendChild(div);
      });
      try { localStorage.setItem('guildora_support_unread', '0'); } catch (e) {}
    }

    function send() {
      var input = document.getElementById('g-support-input');
      var text = (input.value || '').trim();
      if (!text) return;
      input.value = '';
      pushMe(text);
      if (mode === 'human') {
        addTicket(text);
        pushBot('Sent to Guildora admins. They can open Support → Admin Inbox on any page.');
        return;
      }
      if (mode === 'inbox') {
        pushBot('Use AI or Message Admins to reply workflow — tickets are listed above.');
        return;
      }
      var ans = answerLocal(text);
      pushBot(ans.text, ans.href, ans.label);
      if (ans.openSupport) {
        // already in support
      }
    }

    document.getElementById('g-support-send').onclick = send;
    document.getElementById('g-support-input').onkeydown = function (e) {
      if (e.key === 'Enter') { e.preventDefault(); send(); }
    };
    document.getElementById('g-support-x').onclick = function () { panel.classList.remove('open'); };
    btn.onclick = function () { panel.classList.toggle('open'); };

    // badge if unread and admin
    if (isPlatformAdmin()) {
      try {
        if (localStorage.getItem('guildora_support_unread') === '1') {
          btn.style.boxShadow = '0 0 0 3px #fbbf24, 0 8px 28px rgba(59,130,246,0.4)';
        }
      } catch (e) {}
    }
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
