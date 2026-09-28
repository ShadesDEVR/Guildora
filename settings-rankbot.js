/* Rewrite Rank bot panel: Enable toggle, correct save, tutorial + YouTube */
(function () {
  if (!/org-settings\.html/i.test((location.pathname || '').split('/').pop() || '')) return;

  function run() {
    var panel = document.getElementById('panel-roblox');
    if (!panel || panel.getAttribute('data-rb-fixed') === '1') return;
    panel.setAttribute('data-rb-fixed', '1');

    var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
    var user = typeof getUser === 'function' ? getUser() : '';
    if (!org) return;

    panel.innerHTML =
      '<div class="set-card">' +
      '<h2>Rank bot</h2>' +
      '<p class="sub">Ranks people in your Roblox group from Guildora. Check <strong>Turn rank bot ON</strong>, paste your Open Cloud key, then Save.</p>' +
      '<label style="display:flex;align-items:center;gap:0.55rem;margin:0.85rem 0;padding:0.75rem 0.9rem;border-radius:12px;border:1px solid rgba(59,130,246,0.35);background:rgba(59,130,246,0.08);cursor:pointer">' +
      '<input type="checkbox" id="rb-enabled" style="width:18px;height:18px">' +
      '<span><strong>Turn rank bot ON</strong><br><span class="text-muted" style="font-size:0.82rem">Must be checked, then click Save</span></span></label>' +
      '<div class="set-row"><label>User Open Cloud API key</label>' +
      '<input type="password" id="rb-apikey" placeholder="Paste your Roblox Open Cloud API key" autocomplete="off"></div>' +
      '<div class="set-row"><label>Group ID</label>' +
      '<input type="text" id="rb-groupid" placeholder="Roblox group ID"></div>' +
      '<label style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.75rem">' +
      '<input type="checkbox" id="rb-auto" checked> Auto-rank from Sessions when Pro/Guild+</label>' +
      '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.75rem">' +
      '<button type="button" class="btn btn-primary" id="rb-save">Save &amp; turn on</button>' +
      '<button type="button" class="btn btn-ghost" id="rb-test">Test rank (yourself → Member)</button></div>' +
      '<p id="rb-msg" class="text-muted" style="margin:0 0 0.75rem;font-size:0.85rem"></p>' +
      '<p id="rb-status" style="font-size:0.85rem;margin:0 0 1.25rem"></p>' +
      '<div style="border-top:1px solid rgba(255,255,255,0.08);padding-top:1rem">' +
      '<h3 style="margin:0 0 0.5rem;font-size:1rem">Setup tutorial</h3>' +
      '<ol style="margin:0 0 0.85rem;padding-left:1.2rem;color:#9aa3b5;font-size:0.9rem;line-height:1.55">' +
      '<li>Open <a href="https://create.roblox.com/dashboard/credentials" target="_blank" rel="noopener" style="color:#93c5fd">Roblox Creator Dashboard → Credentials</a></li>' +
      '<li>Create an <strong>API key</strong> on your <strong>user</strong> account (not only the group)</li>' +
      '<li>Add access: <strong>Groups</strong> → your group → permission to write ranks / memberships</li>' +
      '<li>Copy the key → paste above → check <strong>Turn rank bot ON</strong> → <strong>Save &amp; turn on</strong></li>' +
      '<li>Your Roblox account must be allowed to rank people in that group</li>' +
      '<li>Press <strong>Test rank</strong>. Success means the bot is live</li></ol>' +
      '<p style="margin:0 0 0.5rem;font-size:0.88rem;color:#9aa3b5">Video walkthrough:</p>' +
      '<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px;border:1px solid rgba(255,255,255,0.1);max-width:560px">' +
      '<iframe src="https://www.youtube.com/embed/rOVGhczDJGU" title="Roblox Open Cloud API key" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0" allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture" allowfullscreen loading="lazy"></iframe></div>' +
      '<p style="margin:0.65rem 0 0;font-size:0.8rem"><a href="https://youtu.be/rOVGhczDJGU" target="_blank" rel="noopener" style="color:#93c5fd">Open on YouTube</a></p>' +
      '</div></div>';

    function paintStatus() {
      var bot = typeof loadRankBotSettings === 'function' ? loadRankBotSettings(org.id) : {};
      var st = document.getElementById('rb-status');
      if (!st) return;
      if (bot.enabled && (bot.apiKey || bot.openCloudKey) && bot.groupId) {
        st.innerHTML = '<span style="color:#4ade80">● Rank bot ON</span> · Group ' + bot.groupId;
      } else if (bot.enabled) {
        st.innerHTML = '<span style="color:#fbbf24">● ON but missing API key or group ID</span>';
      } else {
        st.innerHTML = '<span style="color:#f87171">● Rank bot OFF</span> — check Turn ON and Save';
      }
    }

    var bot = typeof loadRankBotSettings === 'function' ? loadRankBotSettings(org.id) : {};
    var en = document.getElementById('rb-enabled');
    if (en) en.checked = !!bot.enabled;
    var gid = document.getElementById('rb-groupid');
    if (gid) gid.value = bot.groupId || org.groupId || org.robloxGroupId || '';
    var auto = document.getElementById('rb-auto');
    if (auto) auto.checked = bot.autoFromSessions !== false;
    var keyEl = document.getElementById('rb-apikey');
    if (keyEl && (bot.apiKey || bot.openCloudKey)) keyEl.placeholder = 'Key saved — paste a new one to replace';
    paintStatus();

    document.getElementById('rb-save').onclick = async function () {
      var msg = document.getElementById('rb-msg');
      var key = document.getElementById('rb-apikey').value.trim();
      var groupId = (document.getElementById('rb-groupid').value || '').replace(/\D/g, '');
      var enabled = !!(document.getElementById('rb-enabled') && document.getElementById('rb-enabled').checked);
      var autoOn = !!(document.getElementById('rb-auto') && document.getElementById('rb-auto').checked);
      if (!groupId) groupId = String(org.groupId || org.robloxGroupId || '').replace(/\D/g, '');
      if (!groupId) {
        msg.style.color = '#f87171';
        msg.textContent = 'Group ID is required.';
        return;
      }
      if (!key && typeof loadRankBotSettings === 'function') {
        var prev = loadRankBotSettings(org.id) || {};
        key = prev.apiKey || prev.openCloudKey || '';
      }
      try {
        if (typeof saveRankBotSettings === 'function') {
          await saveRankBotSettings(org.id, {
            enabled: enabled,
            apiKey: key,
            groupId: groupId,
            autoFromSessions: autoOn,
            auto: autoOn
          });
        } else {
          var payload = { enabled: enabled, apiKey: key, groupId: groupId, autoFromSessions: autoOn };
          localStorage.setItem('guildora_rankbot_' + org.id, JSON.stringify(payload));
          var s = {};
          try { s = JSON.parse(localStorage.getItem('guildora_org_settings_' + org.id) || '{}'); } catch (e) {}
          s.rankBot = payload;
          localStorage.setItem('guildora_org_settings_' + org.id, JSON.stringify(s));
          if (typeof orgStorePut === 'function') {
            await orgStorePut(org.id, 'rankbot', payload);
            await orgStorePut(org.id, 'settings', s);
          }
        }
        if (key && typeof setUserOpenCloudKey === 'function') setUserOpenCloudKey(key);
        msg.style.color = '#4ade80';
        msg.textContent = enabled ? 'Saved. Rank bot is ON.' : 'Saved. Rank bot is OFF.';
        paintStatus();
      } catch (e) {
        msg.style.color = '#f87171';
        msg.textContent = e.message || String(e);
      }
    };

    document.getElementById('rb-test').onclick = async function () {
      var msg = document.getElementById('rb-msg');
      msg.style.color = '#9aa3b5';
      msg.textContent = 'Testing…';
      var b = typeof loadRankBotSettings === 'function' ? loadRankBotSettings(org.id) : {};
      if (!b.enabled) {
        msg.style.color = '#f87171';
        msg.textContent = 'Turn rank bot ON, then click Save & turn on first.';
        return;
      }
      if (!b.groupId) {
        msg.style.color = '#f87171';
        msg.textContent = 'Save a Group ID first.';
        return;
      }
      if (!(b.apiKey || b.openCloudKey)) {
        msg.style.color = '#f87171';
        msg.textContent = 'Paste an Open Cloud API key and Save first.';
        return;
      }
      try {
        if (typeof executeOrgRank === 'function') {
          await executeOrgRank(org.id, {
            username: user,
            toRank: 'Member',
            apiKey: b.apiKey || b.openCloudKey
          });
          msg.style.color = '#4ade80';
          msg.textContent = 'Test rank request sent for @' + user + ' → Member.';
        } else {
          msg.textContent = 'Rank API not available.';
        }
      } catch (e) {
        msg.style.color = '#f87171';
        msg.textContent = e.message || String(e);
      }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(run, 150); });
  } else {
    setTimeout(run, 150);
  }
  setTimeout(run, 500);
  setTimeout(run, 1200);
})();
