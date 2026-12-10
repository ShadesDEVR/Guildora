/* Platform admin hub */
(function () {
  var FEATURES = [
    ['sessions', 'Sessions'],
    ['modcalls', 'Mod calls'],
    ['wall', 'Wall'],
    ['quotas', 'Quotas'],
    ['leaderboard', 'Leaderboard'],
    ['servers', 'Servers'],
    ['notices', 'Notices'],
    ['users', 'Staff list'],
    ['lookup', 'Player lookup'],
    ['alliances', 'Alliances'],
    ['appeals', 'Appeals'],
    ['badges', 'Badges'],
    ['staffhub', 'Staff hub'],
    ['themes', 'Custom themes'],
    ['easyhook', 'Easy Hook'],
    ['youtube', 'YouTube + Social']
  ];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return '&#' + c.charCodeAt(0) + ';';
    });
  }
  function actor() {
    return (typeof getUser === 'function' && getUser()) || 'admin';
  }
  function ask(title, placeholder) {
    return new Promise(function (resolve) {
      var bg = document.createElement('div');
      bg.className = 'g-ask';
      bg.innerHTML = '<div class="g-ask-card"><h3>' + esc(title) + '</h3><textarea placeholder="' + esc(placeholder || '') + '"></textarea><div class="g-ask-row"><button type="button" class="btn btn-primary" data-ok>Save</button><button type="button" class="btn btn-ghost" data-no>Cancel</button></div></div>';
      document.body.appendChild(bg);
      var box = bg.querySelector('textarea');
      box.focus();
      bg.querySelector('[data-no]').onclick = function () { bg.remove(); resolve(null); };
      bg.querySelector('[data-ok]').onclick = function () { var v = box.value; bg.remove(); resolve(v); };
    });
  }

  function loadState() {
    var base = (typeof GUILDORA_API === 'string' && GUILDORA_API) || '';
    if (!base) return Promise.resolve({});
    return fetch(String(base).replace(/\/$/, '') + '/orgs/platform/store/guildora_platform_state', { headers: { 'Content-Type': 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (d) { return (d && d.value) || {}; })
      .catch(function () { return {}; });
  }
  function saveState(state) {
    var base = (typeof GUILDORA_API === 'string' && GUILDORA_API) || '';
    if (!base || typeof api !== 'function') return Promise.reject(new Error('API is not connected'));
    return api('/orgs/platform/store/guildora_platform_state', {
      method: 'PUT',
      body: JSON.stringify({ value: state })
    }).then(function () {
      try { sessionStorage.setItem('guildora_platform_state_cache', JSON.stringify(state)); } catch (e) {}
      if (typeof guildoraApplyPlatformState === 'function') guildoraApplyPlatformState(state);
      return state;
    });
  }
  function logGift(state, to, what) {
    state.gifts = state.gifts || [];
    state.gifts.unshift({ at: Date.now(), by: actor(), to: to, what: what });
    state.gifts = state.gifts.slice(0, 40);
  }

  var state = {};

  function paintStatus() {
    var el = document.getElementById('hub-status');
    if (!el) return;
    var down = !!state.lockdown;
    var ann = state.announcement && state.announcement.active;
    el.innerHTML =
      '<div class="hub-pill ' + (down ? 'bad' : 'ok') + '">' + (down ? 'Servers shut down' : 'Servers online') + '</div>' +
      '<div class="hub-pill ' + (ann ? 'info' : '') + '">' + (ann ? 'Announcement live' : 'No announcement') + '</div>' +
      '<div class="hub-pill">Bypass code 0929</div>';
  }

  function show(sec) {
    document.querySelectorAll('.pa-section').forEach(function (s) { s.classList.remove('active'); });
    document.querySelectorAll('.pa-tile').forEach(function (t) { t.classList.toggle('on', t.getAttribute('data-sec') === sec); });
    var box = document.getElementById('sec-' + sec);
    if (box) box.classList.add('active');
    if (sec === 'accounts') renderAccounts();
    if (sec === 'communities') renderOrgs();
    if (sec === 'features') renderFeatures();
    if (sec === 'gifts') renderGifts();
    if (sec === 'announce') renderAnnounce();
    if (sec === 'shutdown') renderShutdown();
    if (sec === 'appeals') renderAppeals();
    if (sec === 'users') renderBadgeUsers();
    if (sec === 'support') renderSupport();
    if (sec === 'stats') renderStats();
  }

  function renderOrgs() {
    var q = ((document.getElementById('org-search') || {}).value || '').toLowerCase();
    var orgs = (typeof loadPlatformOrgs === 'function' ? loadPlatformOrgs() : []).slice();
    if (q) orgs = orgs.filter(function (o) {
      return (o.name || '').toLowerCase().indexOf(q) >= 0 || (o.ownerUsername || '').toLowerCase().indexOf(q) >= 0;
    });
    var box = document.getElementById('org-list');
    if (!box) return;
    if (!orgs.length) { box.innerHTML = '<p class="text-muted">No communities found.</p>'; return; }
    box.innerHTML = orgs.map(function (o) {
      var flags = (o.banned ? '<span class="tag bad">Banned</span>' : '') + (o.removed ? '<span class="tag bad">Removed</span>' : '');
      return '<article class="hub-card">' +
        '<div><h4>' + esc(o.name || 'Org') + ' ' + (typeof orgBadgeHtml === 'function' ? orgBadgeHtml(o) : '') + '</h4>' +
        '<p>@' + esc(o.ownerUsername || '?') + ' · ' + esc(o.plan || 'Free') + ' ' + flags + '</p>' +
        (o.banReason ? '<p class="text-muted">' + esc(o.banReason) + '</p>' : '') +
        '</div><div class="hub-actions">' +
        '<button type="button" class="btn btn-primary" data-act="open" data-id="' + esc(o.id) + '">Open</button>' +
        '<button type="button" class="btn btn-primary" data-act="verify" data-id="' + esc(o.id) + '">' + (o.verified ? 'Unverify' : 'Verify') + '</button>' +
        '<button type="button" class="btn btn-ghost" data-act="biz" data-id="' + esc(o.id) + '">' + (o.business ? 'Remove business' : 'Business') + '</button>' +
        '<button type="button" class="btn btn-ghost" data-act="ban" data-id="' + esc(o.id) + '">' + (o.banned ? 'Unban' : 'Ban') + '</button>' +
        '<button type="button" class="btn btn-ghost" data-act="restore" data-id="' + esc(o.id) + '">Restore</button>' +
        '<button type="button" class="btn btn-ghost" data-act="feat" data-id="' + esc(o.id) + '">Features</button>' +
        '<button type="button" class="btn btn-ghost" data-act="gift" data-id="' + esc(o.id) + '">Gift plan</button>' +
        '<button type="button" class="btn btn-danger" data-act="remove" data-id="' + esc(o.id) + '">Remove</button>' +
        '<button type="button" class="btn btn-danger" data-act="delete" data-id="' + esc(o.id) + '">Delete</button>' +
        '</div></article>';
    }).join('');
  }

  function orgById(id) {
    return (loadPlatformOrgs() || []).filter(function (o) { return String(o.id) === String(id); })[0];
  }

  function accountRows() {
    var map = {};
    function add(name, extra) {
      var raw = String(name || '').replace(/^@/, '').trim();
      var key = raw.toLowerCase();
      if (!key) return;
      map[key] = Object.assign({ username: raw }, map[key] || {}, extra || {});
    }
    var mem = state.members || {};
    Object.keys(mem).forEach(function (k) { add((mem[k] && mem[k].username) || k, mem[k]); });
    try {
      var local = typeof guildoraMemberDir === 'function' ? guildoraMemberDir() : {};
      Object.keys(local || {}).forEach(function (k) { add((local[k] && local[k].username) || k, local[k]); });
    } catch (e) {}
    (typeof loadPlatformOrgs === 'function' ? loadPlatformOrgs() : []).forEach(function (o) {
      add(o.ownerUsername, {});
      (o.members || []).forEach(function (m) { add(typeof m === 'string' ? m : (m && (m.username || m.name)), {}); });
    });
    try {
      var badges = (loadPlatformMeta().userBadges) || {};
      Object.keys(badges).forEach(function (k) {
        if (!map[k] || !map[k].badges) add(k, { badges: badges[k] });
      });
    } catch (e2) {}
    Object.keys(mem).forEach(function (k) {
      if (map[k] && mem[k]) map[k] = Object.assign(map[k], mem[k]);
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {
      return (b.lastSeen || b.createdAt || 0) - (a.lastSeen || a.createdAt || 0);
    });
  }
  function saveMember(name, patch) {
    var key = String(name || '').replace(/^@/, '').trim().toLowerCase();
    state.members = state.members || {};
    var prev = state.members[key] || { username: name, createdAt: Date.now() };
    state.members[key] = Object.assign({}, prev, patch || {}, { username: prev.username || name });
    if (Array.isArray(state.members[key].badges) && typeof setUserBadges === 'function') setUserBadges(name, state.members[key].badges);
    return saveState(state);
  }
  function whenDate(n) {
    n = Number(n) || 0;
    if (!n) return 'Not yet';
    try { return new Date(n).toLocaleString(); } catch (e) { return 'Not yet'; }
  }
  function renderAccounts() {
    var q = ((document.getElementById('account-search') || {}).value || '').toLowerCase().replace(/^@/, '');
    var rows = accountRows().filter(function (a) {
      return !q || String(a.username || '').toLowerCase().indexOf(q) >= 0;
    });
    var box = document.getElementById('account-list');
    if (!box) return;
    if (!rows.length) {
      box.innerHTML = '<p class="text-muted">No accounts yet. They show up after someone signs in.</p>';
      return;
    }
    box.innerHTML = rows.map(function (a) {
      var name = a.username || '?';
      var owned = (typeof loadPlatformOrgs === 'function' ? loadPlatformOrgs() : []).filter(function (o) {
        return String(o.ownerUsername || '').toLowerCase() === String(name).toLowerCase();
      }).map(function (o) { return o.name || 'Org'; });
      var badges = (a.badges || []).join(', ');
      return '<article class="hub-card"><div><h4>@' + esc(name) + ' ' + (typeof userBadgeHtml === 'function' ? userBadgeHtml(name) : '') + (a.banned ? ' <span class="tag bad">Banned</span>' : '') + '</h4>' +
        '<p>Joined ' + esc(whenDate(a.createdAt)) + ' · Last seen ' + esc(whenDate(a.lastSeen)) + '</p>' +
        '<p class="text-muted">' + esc(a.place || a.timezone || 'Timezone shows after they visit') + (a.lastPage ? ' · ' + esc(a.lastPage) : '') + '</p>' +
        '<p>User plan ' + esc(a.userPlan || 'Free') + ' · Org plan ' + esc(a.orgPlan || 'Free') + (badges ? ' · ' + esc(badges) : '') + '</p>' +
        (owned.length ? '<p>Owns ' + esc(owned.join(', ')) + '</p>' : '') +
        (a.note ? '<p>' + esc(a.note) + '</p>' : '') +
        (a.banReason ? '<p class="text-muted">' + esc(a.banReason) + '</p>' : '') +
        '</div><div class="hub-actions">' +
        '<button type="button" class="btn btn-primary" data-acc="pro" data-user="' + esc(name) + '">Gift Pro</button>' +
        '<button type="button" class="btn btn-ghost" data-acc="premium" data-user="' + esc(name) + '">Premium</button>' +
        '<button type="button" class="btn btn-ghost" data-acc="guild" data-user="' + esc(name) + '">Guild Plus</button>' +
        '<button type="button" class="btn btn-ghost" data-acc="ultimate" data-user="' + esc(name) + '">Ultimate</button>' +
        '<button type="button" class="btn btn-ghost" data-acc="revoke" data-user="' + esc(name) + '">Revoke</button>' +
        '<button type="button" class="btn btn-primary" data-acc="verify" data-user="' + esc(name) + '">Verify</button>' +
        '<button type="button" class="btn btn-ghost" data-acc="clear" data-user="' + esc(name) + '">Clear badges</button>' +
        '<button type="button" class="btn btn-ghost" data-acc="note" data-user="' + esc(name) + '">Note</button>' +
        '<button type="button" class="btn btn-danger" data-acc="ban" data-user="' + esc(name) + '">' + (a.banned ? 'Unban' : 'Ban') + '</button>' +
        '</div></article>';
    }).join('');
  }

  function renderFeatures() {
    var sel = document.getElementById('feat-org');
    var box = document.getElementById('feat-list');
    if (!sel || !box) return;
    var orgs = loadPlatformOrgs();
    var current = sel.value;
    sel.innerHTML = orgs.map(function (o) {
      return '<option value="' + esc(o.id) + '">' + esc(o.name || 'Org') + '</option>';
    }).join('');
    if (current) sel.value = current;
    var org = orgById(sel.value);
    if (!org) { box.innerHTML = '<p class="text-muted">Create a community first.</p>'; return; }
    var feats = org.features || {};
    box.innerHTML = FEATURES.map(function (f) {
      var on = feats[f[0]] !== false;
      return '<label class="hub-check"><input type="checkbox" data-feat="' + f[0] + '"' + (on ? ' checked' : '') + '> ' + esc(f[1]) + '</label>';
    }).join('');
  }

  function renderGifts() {
    var box = document.getElementById('gift-log');
    if (!box) return;
    var rows = state.gifts || [];
    box.innerHTML = rows.length ? rows.map(function (g) {
      return '<div class="hub-line"><strong>' + esc(g.what) + '</strong> to ' + esc(g.to) + '<span> by @' + esc(g.by) + '</span></div>';
    }).join('') : '<p class="text-muted">No gifts yet.</p>';
  }

  function renderAnnounce() {
    var a = state.announcement || {};
    var title = document.getElementById('ann-title');
    var text = document.getElementById('ann-text');
    var live = document.getElementById('ann-live');
    if (title && document.activeElement !== title) title.value = a.title || '';
    if (text && document.activeElement !== text) text.value = a.text || '';
    if (live) live.textContent = a.active ? 'Live on every page.' : 'Not showing.';
  }

  function renderShutdown() {
    var el = document.getElementById('shut-state');
    var msg = document.getElementById('shut-msg');
    if (el) el.textContent = state.lockdown ? 'Servers are shut down. Members see a 404 until you bring them back.' : 'Servers are online.';
    if (msg && document.activeElement !== msg && !msg.value) msg.value = state.lockdownMessage || '';
  }

  function renderBadgeUsers() {
    var meta = loadPlatformMeta();
    var map = meta.userBadges || {};
    var keys = Object.keys(map);
    var box = document.getElementById('verified-users-list');
    if (!box) return;
    box.innerHTML = keys.length ? keys.map(function (k) {
      return '<div class="hub-line"><strong>@' + esc(k) + '</strong> ' + (typeof userBadgeHtml === 'function' ? userBadgeHtml(k) : '') + '<span>' + esc((map[k] || []).join(', ')) + '</span></div>';
    }).join('') : '<p class="text-muted">No badge holders yet.</p>';
  }

  function renderAppeals() {
    var open = (typeof loadAppeals === 'function' ? loadAppeals() : []).filter(function (a) { return a.status === 'open'; });
    var box = document.getElementById('appeal-list');
    if (!box) return;
    if (!open.length) { box.innerHTML = '<p class="text-muted">No open appeals.</p>'; return; }
    box.innerHTML = open.map(function (a) {
      return '<article class="hub-card"><div><strong>' + esc(a.orgName || 'Org') + '</strong> · @' + esc(a.by) +
        '<p>' + esc(a.message || a.reason || '') + '</p></div><div class="hub-actions">' +
        '<button type="button" class="btn btn-primary" data-ap="' + esc(a.id) + '">Approve</button>' +
        '<button type="button" class="btn btn-danger" data-dn="' + esc(a.id) + '">Deny</button></div></article>';
    }).join('');
  }

  function renderSupport() {
    var box = document.getElementById('support-admin-list');
    if (!box) return;
    var list = [];
    try { list = JSON.parse(localStorage.getItem('guildora_support_tickets') || '[]'); } catch (e) {}
    if (!list.length) { box.innerHTML = '<p class="text-muted">No tickets yet.</p>'; return; }
    box.innerHTML = list.map(function (t) {
      var replies = (t.replies || []).map(function (r) {
        return '<div class="hub-line">@' + esc(r.from || 'admin') + ': ' + esc(r.text || '') + '</div>';
      }).join('');
      return '<article class="hub-card" data-id="' + esc(t.id) + '"><div><strong>@' + esc(t.from || '?') + '</strong><p>' + esc(t.text || '') + '</p>' + replies +
        '<input data-reply placeholder="Reply"></div><div class="hub-actions"><button type="button" class="btn btn-primary" data-send>Send reply</button></div></article>';
    }).join('');
  }

  function renderStats() {
    var orgs = loadPlatformOrgs();
    var set = function (id, n) { var el = document.getElementById(id); if (el) el.textContent = n; };
    set('st-orgs', orgs.length);
    set('st-vorgs', orgs.filter(function (o) { return o.verified; }).length);
    set('st-biz', orgs.filter(function (o) { return o.business; }).length);
    set('st-ban', orgs.filter(function (o) { return o.banned || o.removed; }).length);
    set('st-appeals', (loadAppeals() || []).filter(function (a) { return a.status === 'open'; }).length);
    set('st-gifts', (state.gifts || []).length);
    set('st-accounts', accountRows().length);
  }

  document.addEventListener('click', function (e) {
    var tile = e.target.closest && e.target.closest('.pa-tile');
    if (tile && tile.getAttribute('data-sec')) show(tile.getAttribute('data-sec'));

    var accBtn = e.target.closest && e.target.closest('[data-acc]');
    if (accBtn) {
      var who = accBtn.getAttribute('data-user');
      var kind = accBtn.getAttribute('data-acc');
      var key = String(who || '').toLowerCase();
      var current = (state.members && state.members[key]) || { username: who, badges: [] };
      function mailed(title, body) {
        if (typeof pushMail === 'function') pushMail(who, { title: title, body: body, type: 'announce' });
      }
      if (kind === 'pro') {
        setUserPerk(who, { plan: 'Pro', active: true, billing: 'gifted', source: 'gifted' });
        logGift(state, '@' + who, 'User Pro');
        mailed('User Pro', 'A platform admin gifted you User Pro.');
        saveMember(who, { userPlan: 'Pro' }).then(renderAccounts);
      }
      if (kind === 'premium' || kind === 'guild' || kind === 'ultimate') {
        var plan = kind === 'premium' ? 'Premium' : kind === 'guild' ? 'Guild+' : 'Ultimate';
        try { grantAccountPlan(who, plan, { billing: 'gifted' }); } catch (err) {}
        logGift(state, '@' + who, plan);
        mailed(plan, 'A platform admin gifted ' + plan + ' onto the organizations you own.');
        saveMember(who, { orgPlan: plan }).then(renderAccounts);
      }
      if (kind === 'revoke') {
        setUserPerk(who, { plan: 'Free', active: false, source: 'free' });
        try { setAccountPlan(who, { plan: 'Free', active: true, source: 'free', billing: 'none' }); } catch (err2) {}
        logGift(state, '@' + who, 'Revoked plans');
        saveMember(who, { userPlan: 'Free', orgPlan: 'Free' }).then(renderAccounts);
      }
      if (kind === 'verify') {
        var badges = (current.badges || []).slice();
        if (badges.indexOf('verified') < 0) badges.push('verified');
        if (typeof grantUserBadge === 'function') grantUserBadge(who, 'verified');
        logGift(state, '@' + who, 'Verified');
        mailed('Verified', 'Your Guildora account is verified.');
        saveMember(who, { badges: badges }).then(renderAccounts);
      }
      if (kind === 'clear') {
        if (typeof setUserBadges === 'function') setUserBadges(who, []);
        saveMember(who, { badges: [] }).then(renderAccounts);
      }
      if (kind === 'note') {
        ask('Note on @' + who, 'Only platform admins see this').then(function (text) {
          if (text == null) return;
          saveMember(who, { note: text.trim() }).then(renderAccounts);
        });
      }
      if (kind === 'ban') {
        if (current.banned) {
          saveMember(who, { banned: false, banReason: '' }).then(renderAccounts);
          return;
        }
        ask('Ban @' + who, 'They see this reason').then(function (reason) {
          if (reason == null) return;
          reason = reason.trim() || 'Violated platform rules';
          mailed('Account banned', reason);
          saveMember(who, { banned: true, banReason: reason, bannedAt: Date.now() }).then(renderAccounts);
        });
      }
      return;
    }

    var act = e.target.closest && e.target.closest('[data-act]');
    if (act) {
      var id = act.getAttribute('data-id');
      var kind = act.getAttribute('data-act');
      var o = orgById(id);
      if (!o) return;
      if (kind === 'open') {
        if (typeof setCurrentOrgId === 'function') setCurrentOrgId(id);
        var slug = typeof guildoraSlug === 'function' ? guildoraSlug(o) : '';
        location.href = slug ? '/' + slug + '/home' : 'org-home.html';
        return;
      }
      if (kind === 'verify') {
        setOrgFlags(id, { verified: !o.verified });
        if (!o.verified && typeof pushMail === 'function') pushMail(o.ownerUsername, { title: 'Community verified', body: (o.name || 'Your community') + ' is verified on Guildora.', type: 'verify' });
        renderOrgs();
      }
      if (kind === 'biz') {
        setOrgFlags(id, { business: !o.business });
        if (!o.business && typeof pushMail === 'function') pushMail(o.ownerUsername, { title: 'Business status', body: (o.name || 'Your community') + ' received Business status.', type: 'business' });
        renderOrgs();
      }
      if (kind === 'ban') {
        if (o.banned) { unbanOrg(id); renderOrgs(); return; }
        ask('Ban reason', 'Shown to the owner').then(function (reason) {
          if (reason == null) return;
          reason = reason.trim() || 'Violated platform rules';
          banOrg(id, reason, actor());
          if (typeof pushMail === 'function') pushMail(o.ownerUsername, { title: 'Organization banned', body: 'Taken down for: ' + reason + '. You can appeal from your dashboard.', type: 'ban', orgId: id, reason: reason });
          renderOrgs();
        });
      }
      if (kind === 'restore') {
        unbanOrg(id);
        setOrgFlags(id, { banned: false, removed: false, banReason: '' });
        if (typeof pushMail === 'function') pushMail(o.ownerUsername, { title: 'Organization restored', body: (o.name || 'Your community') + ' is back.', type: 'restore' });
        renderOrgs();
        guildoraAlert('Restored.', 'Communities');
      }
      if (kind === 'remove') {
        guildoraConfirm('Remove this community? The owner can still see that it was taken down and appeal.', 'Remove').then(function (ok) {
          if (!ok) return;
          ask('Removal reason', 'Shown to the owner').then(function (reason) {
            if (reason == null) return;
            reason = reason.trim() || 'Removed by platform staff';
            setOrgFlags(id, { removed: true, banned: true, banReason: reason });
            if (typeof pushMail === 'function') pushMail(o.ownerUsername, { title: 'Organization removed', body: 'Taken down for: ' + reason, type: 'remove', orgId: id, reason: reason });
            renderOrgs();
          });
        });
      }
      if (kind === 'delete') {
        guildoraConfirm('Delete this community from Guildora? This does not delete the Roblox group. It cannot be appealed.', 'Delete').then(function (ok) {
          if (!ok) return;
          removeOrgHard(id);
          renderOrgs();
          renderFeatures();
        });
      }
      if (kind === 'feat') {
        var sel = document.getElementById('feat-org');
        if (sel) sel.value = String(id);
        show('features');
      }
      if (kind === 'gift') {
        var planSel = document.getElementById('grant-plan');
        var name = document.getElementById('grant-user');
        if (name) name.value = o.ownerUsername || '';
        if (planSel) planSel.value = 'Guild+';
        show('gifts');
      }
    }

    var ap = e.target.closest && e.target.closest('[data-ap]');
    if (ap) {
      var list = loadAppeals();
      var a = list.filter(function (x) { return String(x.id) === ap.getAttribute('data-ap'); })[0];
      if (!a) return;
      a.status = 'approved'; a.reviewedBy = actor(); a.reviewedAt = Date.now();
      saveAppeals(list);
      unbanOrg(a.orgId);
      setOrgFlags(a.orgId, { banned: false, removed: false, banReason: '' });
      if (typeof pushMail === 'function') pushMail(a.by, { title: 'Appeal approved', body: (a.orgName || 'Your community') + ' is restored.', type: 'appeal_ok' });
      renderAppeals();
    }
    var dn = e.target.closest && e.target.closest('[data-dn]');
    if (dn) {
      var list2 = loadAppeals();
      var a2 = list2.filter(function (x) { return String(x.id) === dn.getAttribute('data-dn'); })[0];
      if (!a2) return;
      a2.status = 'denied'; a2.reviewedBy = actor(); a2.reviewedAt = Date.now();
      saveAppeals(list2);
      if (typeof pushMail === 'function') pushMail(a2.by, { title: 'Appeal denied', body: 'The appeal for ' + (a2.orgName || 'your community') + ' was denied.', type: 'appeal_no' });
      renderAppeals();
    }
    var send = e.target.closest && e.target.closest('[data-send]');
    if (send) {
      var card = send.closest('[data-id]');
      var text = (card.querySelector('[data-reply]').value || '').trim();
      if (!text) return;
      var tickets = [];
      try { tickets = JSON.parse(localStorage.getItem('guildora_support_tickets') || '[]'); } catch (err) {}
      tickets.forEach(function (t) {
        if (t.id === card.getAttribute('data-id')) {
          t.replies = t.replies || [];
          t.replies.push({ from: actor(), text: text, at: Date.now() });
          t.status = 'replied';
          if (t.from && typeof pushMail === 'function') pushMail(t.from, { type: 'support', title: 'Support replied', body: text, from: actor() });
        }
      });
      localStorage.setItem('guildora_support_tickets', JSON.stringify(tickets));
      renderSupport();
    }
  });

  var search = document.getElementById('org-search');
  if (search) search.oninput = renderOrgs;
  var accountSearch = document.getElementById('account-search');
  if (accountSearch) accountSearch.oninput = renderAccounts;
  var featOrg = document.getElementById('feat-org');
  if (featOrg) featOrg.onchange = renderFeatures;

  var saveFeat = document.getElementById('btn-save-features');
  if (saveFeat) saveFeat.onclick = function () {
    var id = document.getElementById('feat-org').value;
    var org = orgById(id);
    if (!org) return;
    var features = {};
    document.querySelectorAll('#feat-list [data-feat]').forEach(function (box) {
      features[box.getAttribute('data-feat')] = !!box.checked;
    });
    setOrgFlags(id, { features: features });
    guildoraAlert('Features saved for ' + (org.name || 'that community') + '.', 'Features');
  };

  var grantBtn = document.getElementById('btn-grant-plan');
  if (grantBtn) grantBtn.onclick = function () {
    var name = (document.getElementById('grant-user').value || '').trim().replace(/^@/, '');
    var plan = document.getElementById('grant-plan').value;
    if (!name) return guildoraAlert('Type a username.', 'Gifts');
    if (plan === 'UserPro') {
      setUserPerk(name, { plan: 'Pro', active: true, billing: 'gifted', source: 'gifted' });
      logGift(state, '@' + name, 'User Pro');
    } else if (plan === 'Free') {
      setUserPerk(name, { plan: 'Free', active: false, source: 'free' });
      setAccountPlan(name, { plan: 'Free', active: true, source: 'free', billing: 'none', foreverOrgId: null });
      var owned = loadPlatformOrgs();
      owned.forEach(function (o) {
        if (String(o.ownerUsername || '').toLowerCase() === name.toLowerCase()) {
          o.plan = 'Free';
          o.planSource = 'free';
          o.planBilling = 'none';
          try { apiPatchOrg(o.id, { plan: 'Free', planBilling: 'none', planSource: 'free' }); } catch (e2) {}
        }
      });
      savePlatformOrgs(owned);
      logGift(state, '@' + name, 'Revoked plans');
    } else {
      var label = plan === 'Ultimate' ? 'Guild Ultimate' : plan;
      grantAccountPlan(name, plan === 'Ultimate' ? 'Ultimate' : plan, { billing: 'gifted' });
      if (plan === 'Ultimate' && typeof pushMail === 'function') {
        pushMail(name, { title: 'Guild Ultimate', body: 'A platform admin gifted Guild Ultimate. It is on every organization you own. Staff hub, themes, and the YouTube bot are included. This plan is not sold.', type: 'announce' });
      }
      logGift(state, '@' + name, label);
    }
    saveState(state).then(function () { renderGifts(); paintStatus(); });
    guildoraAlert('Saved for @' + name + '.', 'Gifts');
  };

  document.querySelectorAll('[data-grant]').forEach(function (btn) {
    btn.onclick = function () {
      var n = (document.getElementById('vu-name').value || '').trim().replace(/^@/, '');
      if (!n) return guildoraAlert('Enter a username.', 'Badges');
      grantUserBadge(n, btn.getAttribute('data-grant'));
      logGift(state, '@' + n, 'Badge ' + btn.getAttribute('data-grant'));
      saveState(state);
      var prev = document.getElementById('badge-preview');
      if (prev) prev.innerHTML = '@' + esc(n) + ' ' + userBadgeHtml(n);
      renderBadgeUsers();
    };
  });
  var clearBadges = document.getElementById('btn-clear-badges');
  if (clearBadges) clearBadges.onclick = function () {
    var n = (document.getElementById('vu-name').value || '').trim().replace(/^@/, '');
    if (!n) return guildoraAlert('Enter a username.', 'Badges');
    setUserBadges(n, []);
    renderBadgeUsers();
  };

  var annBtn = document.getElementById('btn-announce');
  if (annBtn) annBtn.onclick = function () {
    var title = (document.getElementById('ann-title').value || '').trim();
    var text = (document.getElementById('ann-text').value || '').trim();
    if (!text && !title) return guildoraAlert('Write the announcement first.', 'Announcement');
    state.announcement = { active: true, title: title || 'Guildora', text: text, by: actor(), at: Date.now() };
    var seen = {};
    loadPlatformOrgs().forEach(function (o) {
      var who = o.ownerUsername;
      if (!who || seen[who.toLowerCase()]) return;
      seen[who.toLowerCase()] = 1;
      if (typeof pushMail === 'function') pushMail(who, { title: title || 'Announcement', body: text, type: 'announce' });
    });
    saveState(state).then(function () {
      renderAnnounce();
      paintStatus();
      guildoraAlert('Announcement is live.', 'Announcement');
    }).catch(function (err) { guildoraAlert(String(err.message || err), 'Announcement'); });
  };
  var annClear = document.getElementById('btn-announce-clear');
  if (annClear) annClear.onclick = function () {
    state.announcement = { active: false, title: '', text: '' };
    saveState(state).then(function () { renderAnnounce(); paintStatus(); });
  };

  var shutBtn = document.getElementById('btn-shutdown');
  if (shutBtn) shutBtn.onclick = function () {
    guildoraConfirm('Shut the servers down? Everyone except platform admins will see a 404 with error 9060, then your reason. Code 0929 only lets that one browser in.', 'Shut down').then(function (ok) {
      if (!ok) return;
      state.lockdown = true;
      state.lockdownMessage = (document.getElementById('shut-msg').value || '').trim() || 'Guildora is unavailable right now.';
      state.lockdownAt = Date.now();
      state.lockdownBy = actor();
      saveState(state).then(function () {
        renderShutdown();
        paintStatus();
        guildoraAlert('Servers are shut down.', 'Shutdown');
      }).catch(function (err) { guildoraAlert(String(err.message || err), 'Shutdown'); });
    });
  };
  var upBtn = document.getElementById('btn-online');
  if (upBtn) upBtn.onclick = function () {
    state.lockdown = false;
    saveState(state).then(function () {
      try { sessionStorage.removeItem('guildora_lock_bypass'); } catch (e) {}
      renderShutdown();
      paintStatus();
      guildoraAlert('Servers are back.', 'Shutdown');
    }).catch(function (err) { guildoraAlert(String(err.message || err), 'Shutdown'); });
  };

  (async function billing() {
    var statusEl = document.getElementById('free-mode-status');
    var btn = document.getElementById('btn-free-mode');
    if (!btn || typeof fetchBillingSettings !== 'function') return;
    var freeMode = false;
    async function refresh() {
      try {
        var s = await fetchBillingSettings();
        freeMode = !!(s && s.freeMode);
        if (statusEl) statusEl.innerHTML = freeMode
          ? '<strong style="color:#4ade80">Free mode is on.</strong> Plans apply with no Stripe charge.'
          : '<strong>Free mode is off.</strong> People pay through Stripe.';
        btn.textContent = freeMode ? 'Require payment' : 'Turn on free mode';
      } catch (e) {
        if (statusEl) statusEl.textContent = 'Billing settings did not load.';
      }
    }
    btn.onclick = async function () {
      try {
        await setBillingSettings({ freeMode: !freeMode });
        await refresh();
      } catch (e) {
        guildoraAlert(String(e && e.message ? e.message : e), 'Payments');
      }
    };
    refresh();
  })();

  loadState().then(function (s) {
    state = s || {};
    paintStatus();
    renderOrgs();
    renderStats();
    renderShutdown();
    renderAnnounce();
  });

  document.querySelectorAll('.pa-tile').forEach(function (t) {
    if (t.getAttribute('data-sec') === 'communities') t.classList.add('on');
  });
})();
