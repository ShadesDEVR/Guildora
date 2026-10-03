/* Rank bot panel - Test rank: YOU pick the rank */
(function () {
  function isSettings() {
    var p = ((location.pathname || '') + (location.href || '')).toLowerCase();
    return p.indexOf('org-settings') !== -1;
  }
  if (!isSettings()) return;

  function htmlPanel() {
    return (
      '<div class="set-card">' +
      '<h2>Rank bot</h2>' +
      '<p class="sub">Ranks people in your Roblox group from Guildora. Check <strong>Turn rank bot ON</strong>, paste your Open Cloud key, then Save.</p>' +
      '<label style="display:flex;align-items:center;gap:0.55rem;margin:0.85rem 0;padding:0.75rem 0.9rem;border-radius:12px;border:1px solid rgba(59,130,246,0.35);background:rgba(59,130,246,0.08);cursor:pointer">' +
      '<input type="checkbox" id="rb-enabled" style="width:18px;height:18px">' +
      '<span><strong>Turn rank bot ON</strong><br><span style="font-size:0.82rem;color:#9aa3b5">Must be checked, then click Save</span></span></label>' +
      '<div class="set-row" style="margin-bottom:0.85rem"><label style="display:block;font-size:0.8rem;color:#a1a1aa;margin-bottom:0.3rem">User Open Cloud API key</label>' +
      '<input type="password" id="rb-apikey" placeholder="Paste your Roblox Open Cloud API key" autocomplete="off" style="width:100%;padding:0.55rem 0.75rem;border-radius:12px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5;box-sizing:border-box"></div>' +
      '<div class="set-row" style="margin-bottom:0.85rem"><label style="display:block;font-size:0.8rem;color:#a1a1aa;margin-bottom:0.3rem">Group ID</label>' +
      '<input type="text" id="rb-groupid" placeholder="Roblox group ID" style="width:100%;padding:0.55rem 0.75rem;border-radius:12px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5;box-sizing:border-box"></div>' +
      '<label style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.75rem">' +
      '<input type="checkbox" id="rb-auto" checked> Auto-rank from Sessions when Pro/Guild+</label>' +
      '<div class="set-row" style="margin-bottom:0.75rem"><label style="display:block;font-size:0.8rem;color:#a1a1aa;margin-bottom:0.3rem">Test rank target (pick a real rank from YOUR group)</label>' +
      '<select id="rb-test-rank" style="width:100%;padding:0.55rem 0.75rem;border-radius:12px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5;box-sizing:border-box"><option value="">Loading ranks\u2026</option></select></div>' +
      '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.75rem">' +
      '<button type="button" class="btn btn-primary" id="rb-save">Save &amp; turn on</button>' +
      '<button type="button" class="btn btn-ghost" id="rb-test">Test rank (yourself \u2192 selected rank)</button></div>' +
      '<p id="rb-msg" style="margin:0 0 0.75rem;font-size:0.85rem;color:#9aa3b5"></p>' +
      '<p id="rb-status" style="font-size:0.85rem;margin:0 0 1.25rem"></p>' +
      '<div style="border-top:1px solid rgba(255,255,255,0.08);padding-top:1rem">' +
      '<h3 style="margin:0 0 0.5rem;font-size:1rem">Setup tutorial</h3>' +
      '<ol style="margin:0 0 0.85rem;padding-left:1.2rem;color:#9aa3b5;font-size:0.9rem;line-height:1.55">' +
      '<li>Open Ranking page and press <strong>Sync ranks from Roblox</strong></li>' +
      '<li>Come back here, pick the rank from the dropdown (only ranks that exist in your group)</li>' +
      '<li>Press Test rank</li></ol>' +
      '<p style="margin:0 0 0.5rem;font-size:0.88rem;color:#9aa3b5">Video:</p>' +
      '<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px;border:1px solid rgba(255,255,255,0.1);max-width:560px">' +
      '<iframe src="https://www.youtube.com/embed/rOVGhczDJGU" title="Roblox Open Cloud" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0" allowfullscreen loading="lazy"></iframe></div>' +
      '</div></div>'
    );
  }

  function paintStatus(org) {
    var st = document.getElementById('rb-status');
    if (!st || !org) return;
    var bot = typeof loadRankBotSettings === 'function' ? loadRankBotSettings(org.id) : {};
    if (bot.enabled && (bot.apiKey || bot.openCloudKey) && bot.groupId) {
      st.innerHTML = '<span style="color:#4ade80">\u25cf Rank bot ON</span> \u00b7 Group ' + bot.groupId;
    } else if (bot.enabled) {
      st.innerHTML = '<span style="color:#fbbf24">\u25cf ON but missing API key or group ID</span>';
    } else {
      st.innerHTML = '<span style="color:#f87171">\u25cf Rank bot OFF</span>';
    }
  }

  function isBadRank(name) {
    var n = String(name || '').toLowerCase().trim();
    return !n || n === 'guest' || n === 'tester' || n === 'developer' || n === 'dev' || n === 'test' || n === 'owner';
  }

  function wire(org) {
    var user = typeof getUser === 'function' ? getUser() : '';
    var bot = typeof loadRankBotSettings === 'function' && org ? loadRankBotSettings(org.id) : {};
    var en = document.getElementById('rb-enabled');
    if (en) en.checked = !!(bot && bot.enabled);
    var gid = document.getElementById('rb-groupid');
    if (gid && org) gid.value = (bot && bot.groupId) || org.groupId || org.robloxGroupId || '';
    var auto = document.getElementById('rb-auto');
    if (auto) auto.checked = !bot || bot.autoFromSessions !== false;
    var keyEl = document.getElementById('rb-apikey');
    if (keyEl && bot && (bot.apiKey || bot.openCloudKey)) keyEl.placeholder = 'Key saved \u2014 paste a new one to replace';
    paintStatus(org);

    async function fillTestRankSelect() {
      var sel = document.getElementById('rb-test-rank');
      if (!sel || !org) return;
      var names = [];
      try {
        if (typeof getPromotableRanks === 'function') names = getPromotableRanks(org.id) || [];
      } catch (e1) {}
      if (!names.length && typeof fetchGroupRoles === 'function') {
        try {
          var roles = await fetchGroupRoles(org.id) || [];
          names = roles.map(function (r) { return r.name || r.displayName || r.roleName || ''; }).filter(function (n) { return n && !isBadRank(n); });
        } catch (e2) {}
      }
      names = names.filter(function (n) { return !isBadRank(n); });
      var seen = {};
      names = names.filter(function (n) {
        var k = n.toLowerCase();
        if (seen[k]) return false;
        seen[k] = true;
        return true;
      });
      sel.innerHTML = '';
      if (!names.length) {
        var o = document.createElement('option');
        o.value = '';
        o.textContent = 'No ranks \u2014 open Ranking and press Sync first';
        sel.appendChild(o);
        return;
      }
      var o0 = document.createElement('option');
      o0.value = '';
      o0.textContent = 'Select a rank to test\u2026';
      sel.appendChild(o0);
      names.forEach(function (n) {
        var o = document.createElement('option');
        o.value = n;
        o.textContent = n;
        sel.appendChild(o);
      });
    }
    fillTestRankSelect();

    var saveBtn = document.getElementById('rb-save');
    var testBtn = document.getElementById('rb-test');
    if (saveBtn) {
      saveBtn.onclick = async function () {
        var msg = document.getElementById('rb-msg');
        if (!org) { msg.style.color = '#f87171'; msg.textContent = 'Open an organization first.'; return; }
        var key = document.getElementById('rb-apikey').value.trim();
        var groupId = (document.getElementById('rb-groupid').value || '').replace(/\D/g, '');
        var enabled = !!(document.getElementById('rb-enabled') && document.getElementById('rb-enabled').checked);
        var autoOn = !!(document.getElementById('rb-auto') && document.getElementById('rb-auto').checked);
        if (!groupId) groupId = String(org.groupId || org.robloxGroupId || '').replace(/\D/g, '');
        if (!groupId) { msg.style.color = '#f87171'; msg.textContent = 'Group ID is required.'; return; }
        if (!key && typeof loadRankBotSettings === 'function') {
          var prev = loadRankBotSettings(org.id) || {};
          key = prev.apiKey || prev.openCloudKey || '';
        }
        try {
          if (typeof saveRankBotSettings === 'function') {
            await saveRankBotSettings(org.id, { enabled: enabled, apiKey: key, groupId: groupId, autoFromSessions: autoOn, auto: autoOn });
          } else {
            var payload = { enabled: enabled, apiKey: key, groupId: groupId, autoFromSessions: autoOn };
            localStorage.setItem('guildora_rankbot_' + org.id, JSON.stringify(payload));
            if (typeof orgStorePut === 'function') await orgStorePut(org.id, 'rankbot', payload);
          }
          if (key && typeof setUserOpenCloudKey === 'function') setUserOpenCloudKey(key);
          msg.style.color = '#4ade80';
          msg.textContent = enabled ? 'Saved. Rank bot is ON.' : 'Saved. Rank bot is OFF.';
          paintStatus(org);
          fillTestRankSelect();
        } catch (e) {
          msg.style.color = '#f87171';
          msg.textContent = e.message || String(e);
        }
      };
    }
    if (testBtn) {
      testBtn.onclick = async function () {
        var msg = document.getElementById('rb-msg');
        msg.style.color = '#9aa3b5';
        msg.textContent = 'Testing\u2026';
        if (!org) { msg.style.color = '#f87171'; msg.textContent = 'Open an organization first.'; return; }
        var b = typeof loadRankBotSettings === 'function' ? loadRankBotSettings(org.id) : {};
        if (!b.enabled) { msg.style.color = '#f87171'; msg.textContent = 'Turn rank bot ON, then Save first.'; return; }
        if (!b.groupId) { msg.style.color = '#f87171'; msg.textContent = 'Save a Group ID first.'; return; }
        if (!(b.apiKey || b.openCloudKey)) { msg.style.color = '#f87171'; msg.textContent = 'Paste an Open Cloud API key and Save first.'; return; }
        var sel = document.getElementById('rb-test-rank');
        var pickName = sel && sel.value ? sel.value.trim() : '';
        if (!pickName) {
          msg.style.color = '#f87171';
          msg.textContent = 'Pick a rank from the dropdown (Ranking \u2192 Sync if empty).';
          return;
        }
        if (isBadRank(pickName)) {
          msg.style.color = '#f87171';
          msg.textContent = 'Pick a real staff rank, not ' + pickName + '.';
          return;
        }
        try {
          if (typeof executeOrgRank === 'function') {
            var r = await executeOrgRank(org.id, {
              username: user,
              toRank: pickName,
              apiKey: b.apiKey || b.openCloudKey
            });
            msg.style.color = '#4ade80';
            if (r && r.alreadyAtRank) msg.textContent = 'Already at ' + pickName + '.';
            else msg.textContent = 'Test rank OK \u2014 @' + user + ' \u2192 ' + pickName;
          } else {
            msg.textContent = 'Rank API not available.';
          }
        } catch (e) {
          msg.style.color = '#f87171';
          msg.textContent = e.message || String(e);
        }
      };
    }
  }

  function run() {
    var panel = document.getElementById('panel-roblox');
    if (!panel) return false;
    if (!document.getElementById('rb-enabled') || panel.getAttribute('data-rb-v') !== '6') {
      panel.innerHTML = htmlPanel();
      panel.setAttribute('data-rb-v', '6');
      panel.setAttribute('data-rb-fixed', '1');
    }
    var org = null;
    try { org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null; } catch (e) {}
    wire(org);
    return true;
  }

  function boot() {
    run();
    document.querySelectorAll('[data-panel="roblox"]').forEach(function (a) {
      a.addEventListener('click', function () { setTimeout(run, 50); });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      setTimeout(boot, 50); setTimeout(boot, 300); setTimeout(boot, 800); setTimeout(boot, 1500);
    });
  } else {
    setTimeout(boot, 50); setTimeout(boot, 300); setTimeout(boot, 800);
  }
})();
