/* Rank bot panel - live ranks dropdown, you pick test target */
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
      '<p class="sub">Check <strong>Turn rank bot ON</strong>, paste Open Cloud key, Save. Pick a rank below to test.</p>' +
      '<label style="display:flex;align-items:center;gap:0.55rem;margin:0.85rem 0;padding:0.75rem 0.9rem;border-radius:12px;border:1px solid rgba(59,130,246,0.35);background:rgba(59,130,246,0.08);cursor:pointer">' +
      '<input type="checkbox" id="rb-enabled" style="width:18px;height:18px">' +
      '<span><strong>Turn rank bot ON</strong></span></label>' +
      '<div class="set-row" style="margin-bottom:0.85rem"><label style="display:block;font-size:0.8rem;color:#a1a1aa;margin-bottom:0.3rem">User Open Cloud API key</label>' +
      '<input type="password" id="rb-apikey" placeholder="Paste API key" autocomplete="off" style="width:100%;padding:0.55rem 0.75rem;border-radius:12px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5;box-sizing:border-box"></div>' +
      '<div class="set-row" style="margin-bottom:0.85rem"><label style="display:block;font-size:0.8rem;color:#a1a1aa;margin-bottom:0.3rem">Group ID</label>' +
      '<input type="text" id="rb-groupid" placeholder="Roblox group ID" style="width:100%;padding:0.55rem 0.75rem;border-radius:12px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5;box-sizing:border-box"></div>' +
      '<label style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.75rem"><input type="checkbox" id="rb-auto" checked> Auto-rank from Sessions when Pro/Guild+</label>' +
      '<div class="set-row" style="margin-bottom:0.75rem"><label style="display:block;font-size:0.8rem;color:#a1a1aa;margin-bottom:0.3rem">Test rank target (all live ranks from Roblox)</label>' +
      '<select id="rb-test-rank" style="width:100%;padding:0.55rem 0.75rem;border-radius:12px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5;box-sizing:border-box"><option value="">Loading\u2026</option></select></div>' +
      '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.75rem">' +
      '<button type="button" class="btn btn-primary" id="rb-save">Save &amp; turn on</button>' +
      '<button type="button" class="btn btn-ghost" id="rb-test">Test rank</button>' +
      '<button type="button" class="btn btn-ghost" id="rb-refresh-ranks">Refresh ranks</button></div>' +
      '<p id="rb-msg" style="margin:0 0 0.75rem;font-size:0.85rem;color:#9aa3b5"></p>' +
      '<p id="rb-status" style="font-size:0.85rem;margin:0 0 1.25rem"></p>' +
      '<div style="border-top:1px solid rgba(255,255,255,0.08);padding-top:1rem">' +
      '<h3 style="margin:0 0 0.5rem;font-size:1rem">Setup</h3>' +
      '<ol style="margin:0;padding-left:1.2rem;color:#9aa3b5;font-size:0.9rem;line-height:1.55">' +
      '<li>Open Cloud user API key with group rank write</li>' +
      '<li>Save with rank bot ON</li>' +
      '<li>Refresh ranks, pick a rank that exists, Test rank</li></ol>' +
      '<div style="position:relative;padding-bottom:56.25%;height:0;margin-top:0.75rem;overflow:hidden;border-radius:12px;max-width:560px">' +
      '<iframe src="https://www.youtube.com/embed/rOVGhczDJGU" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0" allowfullscreen loading="lazy"></iframe></div>' +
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
      st.innerHTML = '<span style="color:#fbbf24">\u25cf ON but missing key/group</span>';
    } else {
      st.innerHTML = '<span style="color:#f87171">\u25cf Rank bot OFF</span>';
    }
  }

  function isBad(name) {
    var n = String(name || '').toLowerCase().trim();
    return !n || n === 'guest';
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
    if (keyEl && bot && (bot.apiKey || bot.openCloudKey)) keyEl.placeholder = 'Key saved';
    paintStatus(org);

    async function fillTestRankSelect() {
      var sel = document.getElementById('rb-test-rank');
      if (!sel || !org) return;
      sel.innerHTML = '<option value="">Loading live ranks\u2026</option>';
      var names = [];
      try {
        if (typeof fetchGroupRoles === 'function') {
          var roles = await fetchGroupRoles(org.id) || [];
          var withRank = roles.map(function (r) {
            return {
              name: String(r.name || r.displayName || r.roleName || '').trim(),
              rank: r.rank != null ? Number(r.rank) : 999
            };
          }).filter(function (r) { return r.name && !isBad(r.name); });
          withRank.sort(function (a, b) { return a.rank - b.rank; });
          names = withRank.map(function (r) { return r.name; });
        }
      } catch (e2) {}
      if (!names.length && typeof getPromotableRanks === 'function') {
        try { names = getPromotableRanks(org.id) || []; } catch (e1) {}
      }
      var seen = {};
      names = names.filter(function (n) {
        if (isBad(n)) return false;
        var k = n.toLowerCase();
        if (seen[k]) return false;
        seen[k] = true;
        return true;
      });
      sel.innerHTML = '';
      if (!names.length) {
        var o = document.createElement('option');
        o.value = '';
        o.textContent = 'No ranks loaded \u2014 check API key / group ID';
        sel.appendChild(o);
        return;
      }
      var o0 = document.createElement('option');
      o0.value = '';
      o0.textContent = 'Select rank (' + names.length + ' found)\u2026';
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
    var refBtn = document.getElementById('rb-refresh-ranks');
    if (refBtn) refBtn.onclick = function () { fillTestRankSelect(); };
    if (saveBtn) {
      saveBtn.onclick = async function () {
        var msg = document.getElementById('rb-msg');
        if (!org) { msg.style.color = '#f87171'; msg.textContent = 'Open an org first.'; return; }
        var key = document.getElementById('rb-apikey').value.trim();
        var groupId = (document.getElementById('rb-groupid').value || '').replace(/\D/g, '');
        var enabled = !!(document.getElementById('rb-enabled') && document.getElementById('rb-enabled').checked);
        var autoOn = !!(document.getElementById('rb-auto') && document.getElementById('rb-auto').checked);
        if (!groupId) groupId = String(org.groupId || org.robloxGroupId || '').replace(/\D/g, '');
        if (!groupId) { msg.style.color = '#f87171'; msg.textContent = 'Group ID required.'; return; }
        if (!key && typeof loadRankBotSettings === 'function') {
          var prev = loadRankBotSettings(org.id) || {};
          key = prev.apiKey || prev.openCloudKey || '';
        }
        try {
          if (typeof saveRankBotSettings === 'function') {
            await saveRankBotSettings(org.id, { enabled: enabled, apiKey: key, groupId: groupId, autoFromSessions: autoOn, auto: autoOn });
          }
          if (key && typeof setUserOpenCloudKey === 'function') setUserOpenCloudKey(key);
          msg.style.color = '#4ade80';
          msg.textContent = enabled ? 'Saved. Rank bot ON.' : 'Saved. Rank bot OFF.';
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
        if (!org) { msg.style.color = '#f87171'; msg.textContent = 'Open an org first.'; return; }
        var b = typeof loadRankBotSettings === 'function' ? loadRankBotSettings(org.id) : {};
        if (!b.enabled) { msg.style.color = '#f87171'; msg.textContent = 'Turn ON and Save first.'; return; }
        if (!b.groupId) { msg.style.color = '#f87171'; msg.textContent = 'Save Group ID first.'; return; }
        if (!(b.apiKey || b.openCloudKey)) { msg.style.color = '#f87171'; msg.textContent = 'Save API key first.'; return; }
        var sel = document.getElementById('rb-test-rank');
        var pickName = sel && sel.value ? sel.value.trim() : '';
        if (!pickName) {
          msg.style.color = '#f87171';
          msg.textContent = 'Pick a rank from the list first.';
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
            if (r && r.alreadyAtRank) {
              msg.textContent = 'Roblox already has you as ' + pickName + '. Pick a DIFFERENT rank to move to.';
            } else {
              msg.textContent = 'OK \u2014 @' + user + ' \u2192 ' + pickName;
            }
          } else msg.textContent = 'Rank API missing.';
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
    if (!document.getElementById('rb-enabled') || panel.getAttribute('data-rb-v') !== '7') {
      panel.innerHTML = htmlPanel();
      panel.setAttribute('data-rb-v', '7');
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
      setTimeout(boot, 50); setTimeout(boot, 300); setTimeout(boot, 800);
    });
  } else {
    setTimeout(boot, 50); setTimeout(boot, 300); setTimeout(boot, 800);
  }
})();
