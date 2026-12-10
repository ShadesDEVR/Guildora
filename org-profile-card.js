(function () {
  if (typeof requireAuth === 'function' && !requireAuth()) return;
  var me = (typeof getUser === 'function' && getUser()) || '';
  var org = (typeof getCurrentOrg === 'function' && getCurrentOrg()) || null;
  if (!org) { location.href = '/orgs'; return; }
  var nameEl = document.getElementById('user-name');
  if (nameEl) nameEl.textContent = '@' + me;
  if (typeof refreshUserAvatarFromServer === 'function') refreshUserAvatarFromServer();
  if (typeof applyOrgTheme === 'function') applyOrgTheme(org);

  var viewing = me;
  var mode = 'all';
  var COLORS = ['#64748b', '#eab308', '#f97316', '#22c55e', '#16a34a', '#3b82f6', '#2563eb', '#1d4ed8', '#ef4444', '#ec4899', '#06b6d4', '#8b5cf6', '#a3a3a3'];

  function esc(s) {
    return String(s || '').replace(/[&<>"]/g, function (c) {
      return '&#' + c.charCodeAt(0) + ';';
    });
  }
  function read(k, fallback) {
    try { var v = JSON.parse(localStorage.getItem(k) || ''); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function key(name) { return String(name || '').toLowerCase(); }
  function cards() { return read('guildora_org_cards_' + org.id, {}); }
  function saveCards(map) { localStorage.setItem('guildora_org_cards_' + org.id, JSON.stringify(map)); }
  function card(name) {
    return Object.assign({ pronouns: '', about: '', banner: '' }, cards()[key(name)] || {});
  }
  function reps() { return read('guildora_org_rep_' + org.id, {}); }
  function saveReps(map) { localStorage.setItem('guildora_org_rep_' + org.id, JSON.stringify(map)); }
  function comments(name) {
    var list = (reps()[key(name)] || {}).comments;
    return Array.isArray(list) ? list : [];
  }
  function ranks() {
    var list = typeof loadOrgRanks === 'function' ? loadOrgRanks(org.id) : [];
    return list.slice().sort(function (a, b) { return (b.rank || 0) - (a.rank || 0); });
  }
  function roleName(name) {
    var id = typeof getOrgMemberRole === 'function' ? getOrgMemberRole(org, name) : 'member';
    var found = ranks().filter(function (r) { return r.id === id || String(r.name || '').toLowerCase() === String(id).toLowerCase(); })[0];
    if (found) return found.name || id;
    if (String(org.ownerUsername || '').toLowerCase() === key(name)) return 'Owner';
    return id || 'Member';
  }
  function canEditRep() {
    if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(me)) return true;
    var role = typeof getOrgMemberRole === 'function' ? getOrgMemberRole(org, me) : '';
    return role === 'owner' || role === 'admin' || String(org.ownerUsername || '').toLowerCase() === key(me);
  }
  function members() {
    var set = {};
    set[key(me)] = me;
    if (org.ownerUsername) set[key(org.ownerUsername)] = org.ownerUsername;
    (org.members || []).forEach(function (m) {
      var n = m && (m.username || m.name || m);
      if (n) set[key(n)] = String(n);
    });
    Object.keys(cards()).forEach(function (k) { if (!set[k]) set[k] = k; });
    return set;
  }

  function chart(list) {
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var now = new Date();
    var bars = [];
    for (var i = 5; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      var score = 0;
      list.forEach(function (c) {
        var t = new Date(c.at || 0);
        if (t.getMonth() === d.getMonth() && t.getFullYear() === d.getFullYear()) score += Number(c.score) || 0;
      });
      bars.push({ label: months[d.getMonth()], score: score });
    }
    var max = 1;
    bars.forEach(function (b) { max = Math.max(max, Math.abs(b.score)); });
    return '<div class="rep-chart">' + bars.map(function (b) {
      var h = Math.round((Math.abs(b.score) / max) * 92);
      return '<div class="rep-col"><div class="rep-bar" style="height:' + Math.max(h, b.score ? 8 : 2) + 'px"></div><span>' + b.label + '</span></div>';
    }).join('') + '</div>';
  }

  function paint() {
    var root = document.getElementById('profile-app');
    if (!root) return;
    var people = members();
    var q = ((document.getElementById('prof-q') || {}).value || '').toLowerCase();
    var c = card(viewing);
    var role = roleName(viewing);
    var list = comments(viewing);
    var total = list.reduce(function (n, cmt) { return n + (Number(cmt.score) || 0); }, 0);
    var roleList = ranks().filter(function (r) {
      if (mode === 'dept') return true;
      return true;
    });
    if (mode === 'dept') {
      roleList = roleList.filter(function (r) { return (r.department || r.dept || 'General') === (card(viewing).department || roleDepartment(role) || 'General'); });
    }
    var pills = roleList.map(function (r, i) {
      var on = String(r.name || '').toLowerCase() === String(role).toLowerCase();
      return '<span class="role-pill' + (on ? ' on' : '') + '" style="--dot:' + COLORS[i % COLORS.length] + '">' + esc(r.name || 'Role') + '</span>';
    }).join('');
    var self = key(viewing) === key(me);
    root.innerHTML =
      '<div class="pcard-wrap">' +
        '<h1 class="pcard-title">User Profiles</h1>' +
        '<div class="pcard search-card"><input id="prof-q" placeholder="Search for a user..." value="' + esc(q) + '"></div>' +
        (q ? '<div class="pcard suggest">' + Object.keys(people).filter(function (k) { return k.indexOf(q) >= 0; }).map(function (k) {
          return '<button type="button" data-user="' + esc(people[k]) + '">@' + esc(people[k]) + '</button>';
        }).join('') + '</div>' : '') +
        '<div class="pcard">' +
          '<div class="pcard-banner">' + esc(c.banner || org.name || 'Guildora') + '</div>' +
          '<div class="pcard-id">' +
            '<div class="pcard-av" id="pcard-av"></div>' +
            '<div><div class="pcard-display" id="pcard-display">' + esc(viewing) + '</div><div class="pcard-role">' + esc(role) + '</div>' +
            (c.pronouns ? '<span class="pcard-pronouns">' + esc(c.pronouns) + '</span>' : '') +
            '</div><div class="pcard-score">' + (total > 0 ? '+' : '') + total + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pcard pcard-block"><h2>About</h2><p>' + esc(c.about || 'No about yet.') + '</p>' +
          (self ? '<label>Pronouns</label><input id="edit-pronouns" value="' + esc(c.pronouns) + '"><label>About</label><textarea id="edit-about">' + esc(c.about || '') + '</textarea><label>Banner text</label><input id="edit-banner" value="' + esc(c.banner || '') + '"><button class="pcard-btn" type="button" id="save-card">Save</button>' : '') +
        '</div>' +
        '<div class="pcard pcard-block"><h2>Roles in this org</h2><div class="pcard-switch"><button type="button" id="mode-all" class="' + (mode === 'all' ? 'on' : '') + '">All Roles</button><button type="button" id="mode-dept" class="' + (mode === 'dept' ? 'on' : '') + '">By Department</button></div><div class="role-row">' + (pills || '<span class="muted">No roles in this organization yet.</span>') + '</div><p class="fine">These roles belong to ' + esc(org.name || 'this organization') + '. Their current role is highlighted.</p></div>' +
        '<div class="pcard pcard-block"><h2>Reputation</h2>' + chart(list) +
          (canEditRep() ? '<div class="rep-form"><input id="rep-text" placeholder="Leave a note"><button type="button" id="rep-plus">+1</button><button type="button" id="rep-minus">-1</button></div>' : '<div class="rep-lock">Cannot modify reputation</div>') +
          list.slice().reverse().map(function (cmt) {
            var s = Number(cmt.score) || 0;
            return '<div class="rep-row"><div><div class="rep-quote">"' + esc(cmt.text || 'No comment') + '"</div><div class="fine">@' + esc(cmt.by || '') + '</div></div><div class="rep-meta">' + new Date(cmt.at || Date.now()).toLocaleDateString() + ' <b class="' + (s < 0 ? 'down' : 'up') + '">' + (s > 0 ? '+' : '') + s + '</b></div></div>';
          }).join('') +
        '</div></div>';

    var av = document.getElementById('pcard-av');
    if (av && typeof applyRobloxAvatar === 'function') applyRobloxAvatar(av, viewing, 72);
    if (typeof fetchRobloxUser === 'function') {
      fetchRobloxUser(viewing).then(function (ru) {
        var el = document.getElementById('pcard-display');
        if (ru && el) el.textContent = ru.displayName || ru.name || viewing;
      }).catch(function () {});
    }
    var search = document.getElementById('prof-q');
    if (search) search.oninput = function () { paint(); };
    root.querySelectorAll('[data-user]').forEach(function (b) {
      b.onclick = function () { viewing = b.getAttribute('data-user'); var box = document.getElementById('prof-q'); if (box) box.value = ''; paint(); };
    });
    var all = document.getElementById('mode-all');
    var dept = document.getElementById('mode-dept');
    if (all) all.onclick = function () { mode = 'all'; paint(); };
    if (dept) dept.onclick = function () { mode = 'dept'; paint(); };
    var save = document.getElementById('save-card');
    if (save) save.onclick = function () {
      var map = cards();
      map[key(me)] = {
        pronouns: document.getElementById('edit-pronouns').value.trim().slice(0, 32),
        about: document.getElementById('edit-about').value.trim().slice(0, 240),
        banner: document.getElementById('edit-banner').value.trim().slice(0, 32)
      };
      saveCards(map);
      paint();
    };
    function give(score) {
      var text = (document.getElementById('rep-text').value || '').trim();
      var map = reps();
      var row = map[key(viewing)] || { comments: [] };
      row.comments = row.comments || [];
      row.comments.push({ by: me, text: text || 'No comment', score: score, at: Date.now() });
      map[key(viewing)] = row;
      saveReps(map);
      paint();
    }
    var plus = document.getElementById('rep-plus');
    var minus = document.getElementById('rep-minus');
    if (plus) plus.onclick = function () { give(1); };
    if (minus) minus.onclick = function () { give(-1); };
  }

  function roleDepartment(role) {
    var found = ranks().filter(function (r) { return String(r.name || '').toLowerCase() === String(role).toLowerCase(); })[0];
    return found && (found.department || found.dept) || 'General';
  }

  var style = document.createElement('style');
  style.textContent = [
    '.pcard-wrap{max-width:760px}',
    '.pcard-title{color:#eef0f6 !important;font-size:1.35rem;letter-spacing:-0.03em;margin:0 0 0.8rem}',
    '.pcard{background:#14161e !important;color:#e8eaef !important;border:1px solid rgba(255,255,255,0.08);border-radius:16px;margin-bottom:0.75rem;overflow:hidden}',
    '.search-card{padding:0.7rem 0.85rem}',
    '.search-card input,.pcard-block input,.pcard-block textarea{width:100%;border:1px solid rgba(255,255,255,0.1);border-radius:12px;padding:0.7rem 0.8rem;font:inherit;background:#0c0e14;color:#e8eaef}',
    '.pcard-banner{background:#1c2030 !important;color:#e8eaef !important;text-align:center;font-weight:700;font-size:clamp(1.35rem,4vw,2rem);letter-spacing:-0.03em;padding:1rem 1rem}',
    '.pcard-id{display:flex;gap:0.85rem;align-items:center;padding:0.9rem 1rem 1rem}',
    '.pcard-av{width:64px;height:64px;border-radius:50%;background:#1c1f2a center/cover;flex:none}',
    '.pcard-display{color:#c4b5fd;font-weight:800;font-size:1.15rem}',
    '.pcard-role{color:#9aa3b5;font-size:0.92rem}',
    '.pcard-pronouns{display:inline-block;margin-top:0.25rem;background:#1c1f2a;border-radius:999px;padding:0.1rem 0.45rem;font-size:0.75rem;color:#d4d4d8}',
    '.pcard-score{margin-left:auto;font-weight:800;color:#60a5fa}',
    '.pcard-block{padding:0.9rem 1rem 1rem}',
    '.pcard-block h2{margin:0 0 0.45rem;font-size:1rem;color:#eef0f6}',
    '.pcard-switch{display:flex;gap:0.35rem;margin-bottom:0.7rem}',
    '.pcard-switch button,.pcard-btn,.rep-form button,.suggest button{border:0;border-radius:10px;padding:0.4rem 0.7rem;background:#1c1f2a;color:#e8eaef;font-weight:700;cursor:pointer}',
    '.pcard-switch button.on{background:#3b82f6;color:#fff}',
    '.role-row{display:flex;flex-wrap:wrap;gap:0.4rem}',
    '.role-pill{display:inline-flex;align-items:center;gap:0.35rem;background:#1c1f2a;border-radius:999px;padding:0.28rem 0.65rem;font-size:0.82rem;font-weight:650;color:#e8eaef}',
    '.role-pill:before{content:"";width:8px;height:8px;border-radius:50%;background:var(--dot)}',
    '.role-pill.on{outline:2px solid #a78bfa}',
    '.fine{color:#9aa3b5;font-size:0.78rem;margin-top:0.55rem}',
    '.rep-chart{display:flex;align-items:flex-end;gap:0.7rem;height:130px;padding:0.4rem 0.2rem 0;border-bottom:1px solid rgba(255,255,255,0.08)}',
    '.rep-col{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;color:#9aa3b5;font-size:0.72rem}',
    '.rep-bar{width:70%;background:#3b82f6;border-radius:6px 6px 0 0;min-height:2px}',
    '.rep-lock{margin:0.8rem 0;background:#4c1d95;color:#fff;text-align:center;border-radius:12px;padding:0.55rem;font-weight:700}',
    '.rep-form{display:flex;gap:0.4rem;margin:0.8rem 0}',
    '.rep-form input{flex:1}',
    '.rep-row{display:flex;justify-content:space-between;gap:0.8rem;padding:0.7rem 0;border-top:1px solid rgba(255,255,255,0.06)}',
    '.rep-quote{font-weight:650}',
    '.rep-meta{color:#9aa3b5;white-space:nowrap}',
    '.up{color:#60a5fa}.down{color:#f87171}',
    '.suggest{display:flex;gap:0.35rem;flex-wrap:wrap;padding:0.7rem}',
    '.pcard-btn{margin-top:0.55rem;background:#3b82f6;color:#fff}',
    'body.theme-white .pcard,body.theme-white .pcard-title{background:#fff;color:#0f172a}',
    'body.theme-white .pcard-block h2,body.theme-white .pcard-display{color:#0f172a}',
    'body.theme-white .search-card input,body.theme-white .pcard-block input,body.theme-white .pcard-block textarea{background:#fff;color:#0f172a;border-color:#cbd5e1}'
  ].join('');
  document.head.appendChild(style);
  paint();
})();
