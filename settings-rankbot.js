/* Rank bot panel - Test rank skips Tester/Developer */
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
      '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.75rem">' +
      '<button type="button" class="btn btn-primary" id="rb-save">Save & turn on</button>' +
      '<button type="button" class="btn btn-ghost" id="rb-test">Test rank (yourself \u2192 lowest real rank)</button></div>' +
      '<p id="rb-msg" style="margin:0 0 0.75rem;font-size:0.85rem;color:#9aa3b5"></p>' +
      '<p id="rb-status" style="font-size:0.85rem;margin:0 0 1.25rem"></p>' +
      '<div style="border-top:1px solid rgba(255,255,255,0.08);padding-top:1rem">' +
      '<h3 style="margin:0 0 0.5rem;font-size:1rem">Setup tutorial</h3>' +
      '<ol style="margin:0 0 0.85rem;padding-left:1.2rem;color:#9aa3b5;font-size:0.9rem;line-height:1.55">' +
      '<li>Open <a href="https://create.roblox.com/dashboard/credentials" target="_blank" rel="noopener" style="color:#93c5fd">Roblox Creator Dashboard \u2192 Credentials</a></li>' +
      '<li>Create an <strong>API key</strong> on your <strong>user</strong> account</li>' +
      '<li>Add access: <strong>Groups</strong> \u2192 your group \u2192 write ranks / memberships</li>' +
      '<li>Paste key \u2192 check <strong>Turn rank bot ON</strong> \u2192 <strong>Save & turn on</strong></li>' +
      '<li>Test rank uses the lowest <strong>real</strong> rank (never Tester / Developer)</li></ol>' +
      '<p style="margin:0 0 0.5rem;font-size:0.88rem;color:#9aa3b5">Video walkthrough:</p>' +
      '<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px;border:1px solid rgba(255,255,255,0.1);max-width:560px">' +
      '<iframe src="https://www.youtube.com/embed/rOVGhczDJGU" title="Roblox Open Cloud API key" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0" allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture" allowfullscreen loading="lazy"></iframe></div>' +
      '<p style="margin:0.65rem 0 0;font-size:0.8rem"><a href="https://youtu.be/rOVGhczDJGU" target="_blank" rel="noopener" style="color:#93c5fd">Open on YouTube</a></p>' +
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
        try {
          function isBadRank(name) {
            var n = String(name || '').toLowerCase().trim();
            return !n || n === 'guest' || n === 'tester' || n === 'developer' || n === 'dev' || n === 'test' || n === 'owner' || n === 'member';
          }
          var pickName = null;
          var pickId = null;
          try {
            if (typeof fetchGroupRoles === 'function') {
              var roles = await fetchGroupRoles(org.id) || [];
              roles = (roles || []).map(function (r) {
                return {
                  id: r.id || r.roleId || '',
                  name: r.name || r.displayName || r.roleName || '',
                  rank: Number(r.rank != null ? r.rank : r.rankNumber != null ? r.rankNumber : 999)
                };
              }).filter(function (r) { return r.name && !isBadRank(r.name); });
              roles.sort(function (a, b) { return a.rank - b.rank; });
              var good = roles.filter(function (r) { return r.rank > 0 && r.rank < 255; });
              var pick = (good.length ? good : roles)[0];
              if (pick) {
                pickName = pick.name;
                pickId = pick.id || null;
              }
            }
          } catch (er) {}
          if (!pickName) {
            msg.style.color = '#f87171';
            msg.textContent = 'No real ranks found (skipped Tester/Developer). Open Ranking and Sync first.';
            return;
          }
          if (typeof executeOrgRank === 'function') {
            await executeOrgRank(org.id, {
              username: user,
              toRank: pickName,
              rankId: pickId || undefined,
              apiKey: b.apiKey || b.openCloudKey
            });
            msg.style.color = '#4ade80';
            msg.textContent = 'Test rank sent for @' + user + ' \u2192 ' + pickName + ' (not Tester).';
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
    if (!document.getElementById('rb-enabled') || panel.getAttribute('data-rb-v') !== '5') {
      panel.innerHTML = htmlPanel();
      panel.setAttribute('data-rb-v', '5');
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
