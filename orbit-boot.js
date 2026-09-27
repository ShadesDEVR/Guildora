/* Force Orbit Sessions + Settings UI over legacy HTML */
(function () {
  function page() {
    return ((location.pathname || '').split('/').pop() || '').split('?')[0].toLowerCase();
  }
  function css() {
    if (document.getElementById('orbit-org-css')) return;
    var l = document.createElement('link');
    l.id = 'orbit-org-css';
    l.rel = 'stylesheet';
    l.href = 'orbit-org.css?v=7';
    document.head.appendChild(l);
  }
  function ensureShell() {
    document.body.classList.add('org-workspace');
    var d = document.querySelector('.dashboard, .app-shell');
    if (d) {
      d.classList.add('dashboard', 'org-workspace');
      d.classList.remove('app-shell');
    }
  }
  function bootSessions() {
    if (page() !== 'org-sessions.html') return;
    if (document.getElementById('orbit-sessions-boot')) return;
    var flag = document.createElement('div');
    flag.id = 'orbit-sessions-boot';
    flag.style.display = 'none';
    document.body.appendChild(flag);
    var main = document.querySelector('main.main');
    if (!main) return;
    document.querySelectorAll('.comm-header, .bc-top').forEach(function (el) { el.style.display = 'none'; });
    if (!document.querySelector('#view-cal .org-page-title')) {
      var head = document.createElement('div');
      head.className = 'org-page-head';
      head.innerHTML =
        '<div><p class="org-date-line">' +
        new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) +
        '</p><h1 class="org-page-title">Sessions</h1>' +
        '<p class="org-page-sub">Plan, schedule, and manage sessions for your staff</p></div>' +
        '<button type="button" class="btn btn-cyan" id="orbit-host-btn">+ New session</button>';
      var viewCal = document.getElementById('view-cal');
      if (viewCal) viewCal.insertBefore(head, viewCal.firstChild);
      else main.insertBefore(head, main.firstChild);
      var hb = document.getElementById('orbit-host-btn');
      if (hb) {
        hb.onclick = function () {
          var h = document.getElementById('btn-host');
          if (h) h.click();
          else {
            var ov = document.getElementById('host-overlay');
            if (ov) ov.classList.add('active');
          }
        };
      }
    }
    var host = document.getElementById('btn-host');
    if (host) {
      host.classList.add('btn-cyan');
      host.textContent = '+ New session';
    }
    var viewCal2 = document.getElementById('view-cal');
    var live = document.getElementById('live-sessions-panel');
    if (viewCal2 && live && !document.getElementById('sessions-layout-root')) {
      var layout = document.createElement('div');
      layout.id = 'sessions-layout-root';
      layout.className = 'sessions-layout';
      layout.style.cssText = 'display:grid;grid-template-columns:1fr minmax(280px,340px);gap:1.25rem;align-items:start';
      var left = document.createElement('div');
      var right = document.createElement('aside');
      right.style.cssText = 'position:sticky;top:1rem';
      var kids = Array.prototype.slice.call(viewCal2.children);
      kids.forEach(function (ch) {
        if (ch === live || ch.id === 'live-sessions-panel') return;
        left.appendChild(ch);
      });
      right.appendChild(live);
      live.style.marginTop = '0';
      layout.appendChild(left);
      layout.appendChild(right);
      viewCal2.appendChild(layout);
    }
    var st = document.createElement('style');
    st.id = 'orbit-sessions-style';
    st.textContent =
      '.org-workspace .bc-cal { display:flex; flex-direction:column; gap:0.5rem; }' +
      '.org-workspace .bc-day, .org-workspace .bc-slot { border-radius:12px !important; border-color:rgba(255,255,255,0.07) !important; background:#121212 !important; }' +
      '.org-workspace .btn-primary, .org-workspace .btn-cyan { background:#38bdf8 !important; color:#0c0c0c !important; border:none !important; border-radius:999px !important; font-weight:650 !important; }' +
      '.org-workspace .comm-header { display:none !important; }' +
      '.sessions-layout { display:grid; grid-template-columns:1fr minmax(280px,340px); gap:1.25rem; align-items:start; }' +
      '@media(max-width:960px){ .sessions-layout { grid-template-columns:1fr; } }';
    if (!document.getElementById('orbit-sessions-style')) document.head.appendChild(st);
  }
  function bootSettings() {
    if (page() !== 'org-settings.html') return;
    ensureShell();
    document.querySelectorAll('.comm-header').forEach(function (el) { el.style.display = 'none'; });
    if (!document.querySelector('.org-page-title')) {
      var main = document.querySelector('main.main');
      if (main) {
        var head = document.createElement('div');
        head.className = 'org-page-head';
        head.innerHTML =
          '<div><p class="org-date-line">' +
          new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) +
          '</p><h1 class="org-page-title">Settings</h1>' +
          '<p class="org-page-sub">Manage your workspace preferences</p></div>';
        main.insertBefore(head, main.firstChild);
      }
    }
    document.querySelectorAll('.btn-yellow').forEach(function (b) {
      b.classList.remove('btn-yellow');
      b.classList.add('btn-cyan');
    });
    if (!document.getElementById('api-optional-banner')) {
      var roblox = document.getElementById('panel-roblox');
      if (roblox) {
        var ban = document.createElement('div');
        ban.id = 'api-optional-banner';
        ban.className = 'set-card';
        ban.style.borderColor = 'rgba(56,189,248,0.25)';
        ban.innerHTML =
          '<h3 style="margin:0 0 0.35rem;font-size:1rem;color:#7dd3fc">Open Cloud API key is optional</h3>' +
          '<p class="sub" style="margin:0">You can use Guildora without a key. Add a User key anytime for auto-rank (Pro / Guild+).</p>';
        roblox.insertBefore(ban, roblox.firstChild);
      }
    }
    var side = document.getElementById('set-side');
    if (side && !side.querySelector('[data-panel="progression"]')) {
      var a = document.createElement('a');
      a.href = '#';
      a.setAttribute('data-panel', 'progression');
      a.innerHTML = 'Time promotions <span class="pill">Pro</span>';
      var robloxLink = side.querySelector('[data-panel="roblox"]');
      if (robloxLink && robloxLink.nextSibling) side.insertBefore(a, robloxLink.nextSibling);
      else side.appendChild(a);
      a.onclick = function (e) {
        e.preventDefault();
        side.querySelectorAll('[data-panel]').forEach(function (x) { x.classList.remove('active'); });
        a.classList.add('active');
        document.querySelectorAll('.set-panel').forEach(function (p) { p.classList.remove('active'); });
        var panel = document.getElementById('panel-progression');
        if (!panel) {
          panel = document.createElement('div');
          panel.id = 'panel-progression';
          panel.className = 'set-panel active';
          panel.innerHTML =
            '<div class="set-card"><h2>Time-based promotions</h2>' +
            '<p class="sub">Pro / Guild+ only. Example: New Player → Regular after 14 days.</p>' +
            '<div id="prog-rules-dyn"></div>' +
            '<button type="button" class="btn btn-ghost" id="prog-add-dyn" style="margin-top:0.5rem">+ Add rule</button> ' +
            '<button type="button" class="btn btn-cyan" id="prog-save-dyn" style="margin-top:0.5rem">Save rules</button> ' +
            '<button type="button" class="btn btn-ghost" id="prog-run-dyn" style="margin-top:0.5rem">Run check now</button>' +
            '<p id="prog-msg-dyn" class="text-muted" style="margin-top:0.75rem"></p></div>';
          var main2 = document.querySelector('.set-main') || document.querySelector('main.main');
          if (main2) main2.appendChild(panel);
          wireProg();
        } else panel.classList.add('active');
      };
    }
    var st = document.createElement('style');
    st.id = 'orbit-settings-style';
    st.textContent =
      '.org-workspace .set-side { background:#121212 !important; border:1px solid rgba(255,255,255,0.07) !important; }' +
      '.org-workspace .set-side a.active { background:rgba(56,189,248,0.15) !important; color:#7dd3fc !important; }' +
      '.org-workspace .set-card { background:#121212 !important; border:1px solid rgba(255,255,255,0.07) !important; border-radius:16px !important; }' +
      '.org-workspace .btn-cyan, .org-workspace .btn-primary { background:#38bdf8 !important; color:#0c0c0c !important; border-radius:999px !important; border:none !important; font-weight:650 !important; }' +
      '.org-workspace .sidebar .side-item.active { background:rgba(56,189,248,0.15) !important; color:#38bdf8 !important; }';
    if (!document.getElementById('orbit-settings-style')) document.head.appendChild(st);
    function wireProg() {
      function org() { return typeof getCurrentOrg === 'function' ? getCurrentOrg() : null; }
      function loadRules() {
        var o = org(); if (!o) return [];
        if (typeof loadRankProgression === 'function') return loadRankProgression(o.id) || [];
        try { return JSON.parse(localStorage.getItem('guildora_progression_' + o.id) || '[]'); } catch (e) { return []; }
      }
      function saveRules(rules) {
        var o = org(); if (!o) return;
        if (typeof saveRankProgression === 'function') saveRankProgression(o.id, rules);
        else localStorage.setItem('guildora_progression_' + o.id, JSON.stringify(rules));
      }
      function paint() {
        var box = document.getElementById('prog-rules-dyn');
        if (!box) return;
        var rules = loadRules();
        if (!rules.length) { box.innerHTML = '<p class="text-muted">No rules yet.</p>'; return; }
        box.innerHTML = rules.map(function (r, i) {
          return '<div style="margin-bottom:0.5rem;padding:0.75rem;border:1px solid rgba(255,255,255,0.08);border-radius:12px">' +
            '<input class="pf" value="' + (r.fromRank || '') + '" placeholder="From" style="width:30%;margin-right:0.35rem"> ' +
            '<input class="pt" value="' + (r.toRank || '') + '" placeholder="To" style="width:30%;margin-right:0.35rem"> ' +
            '<input class="pd" type="number" value="' + (r.afterDays || 14) + '" style="width:4rem"> days</div>';
        }).join('');
      }
      var add = document.getElementById('prog-add-dyn');
      if (add) add.onclick = function () {
        var rules = loadRules();
        rules.push({ fromRank: 'New Player', toRank: 'Regular', afterDays: 14 });
        saveRules(rules); paint();
      };
      var save = document.getElementById('prog-save-dyn');
      if (save) save.onclick = function () {
        var rules = [];
        document.querySelectorAll('#prog-rules-dyn > div').forEach(function (row) {
          var f = row.querySelector('.pf'); var t = row.querySelector('.pt'); var d = row.querySelector('.pd');
          if (f && t && f.value.trim() && t.value.trim()) {
            rules.push({ fromRank: f.value.trim(), toRank: t.value.trim(), afterDays: parseInt(d && d.value || '14', 10) });
          }
        });
        saveRules(rules);
        var msg = document.getElementById('prog-msg-dyn');
        if (msg) msg.textContent = 'Saved ' + rules.length + ' rule(s).';
        paint();
      };
      var runBtn = document.getElementById('prog-run-dyn');
      if (runBtn) runBtn.onclick = async function () {
        var msg = document.getElementById('prog-msg-dyn');
        var o = org();
        if (!o) return;
        if (msg) msg.textContent = 'Checking…';
        try {
          if (typeof runRankProgression === 'function') {
            var r = await runRankProgression(o.id);
            if (msg) msg.textContent = (r && r.message) || 'Done';
          } else if (msg) msg.textContent = 'Progression engine not loaded.';
        } catch (e) { if (msg) msg.textContent = e.message || String(e); }
      };
      paint();
    }
  }
  function run() {
    css();
    ensureShell();
    bootSessions();
    bootSettings();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      run();
      setTimeout(run, 300);
      setTimeout(run, 800);
    });
  } else {
    run();
    setTimeout(run, 300);
  }
})();
