(function () {
  if (typeof requireAuth === 'function' && !requireAuth()) return;
  var me = (typeof getUser === 'function' && getUser()) || '';
  var org = (typeof getCurrentOrg === 'function' && getCurrentOrg()) || null;
  if (!org) { location.href = '/orgs'; return; }
  var nameEl = document.getElementById('user-name');
  if (nameEl) nameEl.textContent = '@' + me;
  var key = 'guildora_sports_' + org.id;
  var view = 'board';

  function esc(s) {
    return String(s || '').replace(/[&<>"]/g, function (c) {
      return '&#' + c.charCodeAt(0) + ';';
    });
  }
  function blankGame(n) {
    return {
      id: String(Date.now()) + n,
      title: 'Game ' + (n || 1),
      sport: 'Hockey',
      live: true,
      period: 1,
      periodLabel: 'Period',
      clock: 1200,
      running: false,
      timeout: false,
      home: { name: 'Home', score: 0, logo: '', color: '#2563eb' },
      away: { name: 'Away', score: 0, logo: '', color: '#f59e0b' },
      box: [],
      banner: '',
      officials: 'Referee on the ice'
    };
  }
  function load() {
    var data = { games: [], watch: '' };
    try { data = Object.assign(data, JSON.parse(localStorage.getItem(key) || '{}')); } catch (e) {}
    if (!data.games.length) data.games = [blankGame(1)];
    if (!data.watch) data.watch = data.games[0].id;
    return data;
  }
  function save(data, push) {
    localStorage.setItem(key, JSON.stringify(data));
    if (push !== false && typeof orgStorePut === 'function') orgStorePut(org.id, 'sports', data);
  }
  function staff() {
    var role = typeof getOrgMemberRole === 'function' ? getOrgMemberRole(org, me) : '';
    return role === 'owner' || role === 'admin' || String(org.ownerUsername || '').toLowerCase() === String(me).toLowerCase() || (typeof isPlatformAdmin === 'function' && isPlatformAdmin(me));
  }
  function paid() {
    var plan = String(org.plan || '');
    return org.kind === 'Sport' || org.sportsOn || plan === 'Premium' || plan === 'Guild+' || plan === 'Ultimate' || (typeof orgHasPro === 'function' && orgHasPro(org, me)) || (typeof isPlatformAdmin === 'function' && isPlatformAdmin(me));
  }
  function fmt(sec) {
    sec = Math.max(0, sec | 0);
    return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  }
  function mark(team) {
    if (team.logo) return '<img alt="" src="' + esc(team.logo) + '">';
    return '<b>' + esc((team.name || '?').slice(0, 2).toUpperCase()) + '</b>';
  }
  function current(data) {
    return data.games.filter(function (g) { return g.id === data.watch; })[0] || data.games[0];
  }

  function paint() {
    var root = document.getElementById('sports-root');
    if (!root) return;
    if (org.kind !== 'Sport' && !org.sportsOn) {
      root.innerHTML = '<div class="panel-card"><h1>Sports</h1><p>Turn this on under Settings, Organization type, then Features. Sport communities get it included. Other types need Premium.</p><a class="btn btn-primary" href="org-settings.html">Open settings</a></div>';
      return;
    }
    var data = load();
    var game = current(data);
    var list = data.games.map(function (g) {
      return '<button type="button" class="game-tab' + (g.id === game.id ? ' on' : '') + '" data-id="' + g.id + '"><span class="' + (g.live ? 'live' : 'off') + '"></span><strong>' + esc(g.title) + '</strong><small>' + esc(g.home.name) + ' ' + g.home.score + ' · ' + g.away.score + ' ' + esc(g.away.name) + '</small></button>';
    }).join('');
    root.innerHTML =
      '<div class="sports-head"><div><h1>Live board</h1><p>' + data.games.filter(function (g) { return g.live; }).length + ' live · watch more than one game from the list</p></div>' +
      (staff() ? '<button class="btn btn-primary" type="button" id="new-game">New game</button>' : '') + '</div>' +
      '<div class="sports-layout"><aside class="game-list">' + list + '</aside><section class="panel-card score-card">' +
      '<div class="live-banner">' + esc(game.banner || (game.sport + ' · ' + game.periodLabel + ' ' + game.period + (game.live ? ' · Live' : ' · Final'))) + '</div>' +
      '<div class="match"><div class="club"><div class="team-mark" style="background:' + esc(game.home.color) + '">' + mark(game.home) + '</div><div>' + esc(game.home.name) + '</div><b>' + game.home.score + '</b></div>' +
      '<div class="mid"><div class="clock" id="clock">' + fmt(game.clock) + '</div><div>' + esc(game.periodLabel) + ' ' + game.period + (game.timeout ? ' · Timeout' : '') + '</div><div class="muted">' + esc(game.officials || '') + '</div></div>' +
      '<div class="club"><div class="team-mark" style="background:' + esc(game.away.color) + '">' + mark(game.away) + '</div><div>' + esc(game.away.name) + '</div><b>' + game.away.score + '</b></div></div>' +
      '<p class="box-line">Penalty box: ' + ((game.box || []).map(esc).join(', ') || 'empty') + '</p>' +
      (staff() ? refForm(game) : '<p class="muted">You are watching. Refs and owners control the clock, score, logos, and announcements.</p>') +
      '</section></div>';
    root.querySelectorAll('.game-tab').forEach(function (b) {
      b.onclick = function () { var d = load(); d.watch = b.getAttribute('data-id'); save(d); paint(); };
    });
    var add = document.getElementById('new-game');
    if (add) add.onclick = function () {
      var d = load();
      var g = blankGame(d.games.length + 1);
      d.games.unshift(g);
      d.watch = g.id;
      save(d);
      paint();
    };
    if (!staff()) return;
    document.getElementById('toggle-clock').onclick = function () { edit(function (g) { g.running = !g.running; g.timeout = false; }); };
    document.getElementById('timeout').onclick = function () { edit(function (g) { g.timeout = !g.timeout; g.running = false; }); };
    document.getElementById('next-period').onclick = function () { edit(function (g) { g.period += 1; g.running = false; }); };
    document.getElementById('end-game').onclick = function () { edit(function (g) { g.live = false; g.running = false; g.banner = 'Final'; }); };
    root.querySelectorAll('[data-score]').forEach(function (b) {
      b.onclick = function () {
        edit(function (g) {
          var side = b.getAttribute('data-score');
          g[side].score = Math.max(0, g[side].score + Number(b.getAttribute('data-d')));
        });
      };
    });
    document.getElementById('save-game').onclick = function () {
      edit(function (g) {
        g.title = document.getElementById('g-title').value || g.title;
        g.sport = document.getElementById('g-sport').value || g.sport;
        g.periodLabel = document.getElementById('g-label').value || 'Period';
        g.clock = Math.max(0, parseInt(document.getElementById('g-clock').value, 10) || 0);
        g.home.name = document.getElementById('h-name').value || 'Home';
        g.away.name = document.getElementById('a-name').value || 'Away';
        g.home.logo = document.getElementById('h-logo').value.trim();
        g.away.logo = document.getElementById('a-logo').value.trim();
        g.home.color = document.getElementById('h-color').value;
        g.away.color = document.getElementById('a-color').value;
        g.officials = document.getElementById('g-refs').value;
        g.banner = document.getElementById('g-banner').value;
        var pen = document.getElementById('g-pen').value.trim();
        if (pen) g.box = (g.box || []).concat([pen]);
      });
    };
  }
  function refForm(g) {
    return '<div class="ref-grid"><input id="g-title" value="' + esc(g.title) + '" placeholder="Game name"><input id="g-sport" value="' + esc(g.sport) + '" placeholder="Sport"><input id="g-label" value="' + esc(g.periodLabel) + '" placeholder="Quarter, period, half"><input id="g-clock" type="number" value="' + (g.clock | 0) + '">' +
      '<input id="h-name" value="' + esc(g.home.name) + '" placeholder="Home"><input id="h-logo" value="' + esc(g.home.logo) + '" placeholder="Home logo URL"><input id="h-color" type="color" value="' + esc(g.home.color) + '">' +
      '<input id="a-name" value="' + esc(g.away.name) + '" placeholder="Away"><input id="a-logo" value="' + esc(g.away.logo) + '" placeholder="Away logo URL"><input id="a-color" type="color" value="' + esc(g.away.color) + '">' +
      '<input id="g-refs" value="' + esc(g.officials) + '" placeholder="Ref, linesman, announcer"><input id="g-banner" value="' + esc(g.banner) + '" placeholder="Announcement"><input id="g-pen" placeholder="Send player to penalty box"></div>' +
      '<div class="row"><button class="btn btn-primary" type="button" id="toggle-clock">' + (g.running ? 'Stop clock' : 'Start clock') + '</button><button class="btn btn-ghost" type="button" id="timeout">Timeout</button><button class="btn btn-ghost" type="button" id="next-period">Next period</button><button class="btn btn-ghost" type="button" data-score="home" data-d="1">Home +</button><button class="btn btn-ghost" type="button" data-score="home" data-d="-1">Home -</button><button class="btn btn-ghost" type="button" data-score="away" data-d="1">Away +</button><button class="btn btn-ghost" type="button" data-score="away" data-d="-1">Away -</button><button class="btn btn-ghost" type="button" id="end-game">End game</button><button class="btn btn-primary" type="button" id="save-game">Save</button></div>';
  }
  function edit(fn) {
    var data = load();
    var game = current(data);
    fn(game);
    save(data);
    paint();
  }
  setInterval(function () {
    var data = load();
    var changed = false;
    data.games.forEach(function (g) {
      if (!g.running) return;
      g.clock = Math.max(0, (g.clock | 0) - 1);
      if (!g.clock) g.running = false;
      changed = true;
    });
    if (changed) save(data, false);
    var el = document.getElementById('clock');
    var game = current(load());
    if (el && game) el.textContent = fmt(game.clock);
  }, 1000);
  if (typeof orgStoreGet === 'function') {
    orgStoreGet(org.id, 'sports').then(function (remote) {
      if (remote && remote.games && remote.games.length) {
        localStorage.setItem(key, JSON.stringify(remote));
        paint();
      }
    }).catch(function () {});
    setInterval(function () {
      orgStoreGet(org.id, 'sports').then(function (remote) {
        if (!remote || !remote.games) return;
        var local = load();
        if (JSON.stringify(remote.games) !== JSON.stringify(local.games)) {
          local.games = remote.games;
          save(local);
          if (!document.activeElement || document.activeElement.tagName !== 'INPUT') paint();
        }
      }).catch(function () {});
    }, 4000);
  }
  var css = document.createElement('style');
  css.textContent = '.sports-head{display:flex;justify-content:space-between;gap:1rem;align-items:flex-end;margin-bottom:0.8rem}.sports-head h1{margin:0}.sports-head p,.muted{color:#a1a1aa}.sports-layout{display:grid;grid-template-columns:240px 1fr;gap:0.8rem}.game-list{display:flex;flex-direction:column;gap:0.45rem}.game-tab{text-align:left;background:#12141c;color:#fff;border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:0.7rem}.game-tab.on{border-color:#3b82f6}.game-tab small{display:block;color:#a1a1aa}.live,.off{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:0.35rem;background:#22c55e}.off{background:#71717a}.match{display:grid;grid-template-columns:1fr auto 1fr;gap:0.8rem;align-items:center;text-align:center}.club b{font-size:2.6rem}.team-mark{width:72px;height:72px;border-radius:16px;margin:0 auto 0.4rem;display:grid;place-items:center;overflow:hidden}.team-mark img{width:100%;height:100%;object-fit:cover}.clock{font-size:2.4rem;font-weight:800}.live-banner{background:#111;border-radius:12px;padding:0.7rem 0.9rem;font-weight:700;margin-bottom:0.8rem}.ref-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0.4rem;margin-top:0.8rem}.ref-grid input{background:#0c0e16;color:#fff;border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:0.5rem}.row{display:flex;flex-wrap:wrap;gap:0.4rem;margin-top:0.7rem}@media(max-width:900px){.sports-layout,.match,.ref-grid{grid-template-columns:1fr}}';
  document.head.appendChild(css);
  paint();
})();
