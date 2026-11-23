/* Session alert embeds + Easy Hook sender. Posts through /api/discord (same origin). */
(function () {
  function escName(n) {
    return String(n || '').trim().replace(/^@/, '').slice(0, 32);
  }
  function phaseInfo(sess) {
    var phases = (sess.phases || []).slice();
    var work = phases.filter(function (p) { return !p.outcome; });
    if (!work.length) work = phases;
    var active = -1;
    work.forEach(function (p, i) {
      if (p.status === 'done') active = i;
      if (p.status === 'running' || sess.activePhase === p.id) active = i;
    });
    if (sess.status === 'ended') active = Math.max(0, work.length - 1);
    if (sess.status === 'ready' || sess.status === 'reserved') active = -1;
    var bar = work.map(function (p, i) { return i <= active ? '▰' : '▱'; }).join('') || '▱▱▱▱';
    var name = 'Not started';
    if (sess.status === 'ended') name = 'Ended';
    else if (active >= 0 && work[active]) name = work[active].name || 'Live';
    else if (sess.status === 'live') name = 'Live';
    else if (sess.status === 'ready') name = 'Ready to start';
    return { bar: bar, name: name };
  }
  function joinUrl(sess) {
    var q = [];
    if (sess && sess.id) q.push('sid=' + encodeURIComponent(sess.id));
    var place = String((sess && sess.placeId) || '');
    var job = String((sess && sess.jobId) || '');
    if (place && place.indexOf('offline') !== 0) q.push('placeId=' + encodeURIComponent(place));
    if (job && job.indexOf('offline') !== 0 && job.indexOf('manual-') !== 0) q.push('jobId=' + encodeURIComponent(job));
    var origin = (typeof GUILDORA_ORIGIN === 'string' && GUILDORA_ORIGIN) || 'https://guildora.online';
    return origin.replace(/\/$/, '') + '/join' + (q.length ? '?' + q.join('&') : '');
  }
  function facesOf(sess) {
    var adm = (sess && sess.admin) || {};
    var host = escName(sess && sess.host);
    var faces = [];
    if (host) faces.push({ role: 'Host', username: host });
    (adm.cohosts || []).forEach(function (n) { var u = escName(n); if (u) faces.push({ role: 'Co-host', username: u }); });
    (adm.helpers || []).forEach(function (n) { var u = escName(n); if (u) faces.push({ role: 'Helper', username: u }); });
    (adm.supervisors || []).forEach(function (n) { var u = escName(n); if (u) faces.push({ role: 'Supervisor', username: u }); });
    var rankers = (adm.rankers && adm.rankers.length) ? adm.rankers : (host ? [host] : []);
    rankers.forEach(function (n) { var u = escName(n); if (u) faces.push({ role: 'Ranker', username: u }); });
    return faces.slice(0, 8);
  }
  function sessionPayload(sess, hook) {
    var host = escName(sess && sess.host) || 'Host';
    var phase = phaseInfo(sess || {});
    var atts = ((sess && sess.attendees) || []).map(function (p) { return escName(p.username || p.name || p); }).filter(Boolean);
    var color = (sess && sess.status === 'ended') ? 0x64748b : ((sess && sess.status === 'live') ? 0xfbbf24 : 0x3b82f6);
    var origin = (typeof GUILDORA_ORIGIN === 'string' && GUILDORA_ORIGIN) || 'https://guildora.online';
    var banner = origin.replace(/\/$/, '') + '/session-banner.png';
    var desc = '**Session hosted by @' + host + '**\nClick [HERE](' + joinUrl(sess) + ') to join.\n\n`' + phase.bar + '`  **' + phase.name + '**';
    var attText = atts.length ? atts.map(function (n) { return '@' + n; }).join(', ') : 'None yet';
    if (attText.length > 3900) attText = attText.slice(0, 3900) + '…';
    var username = (hook && hook.username) || 'Guildora';
    var avatar = (hook && hook.avatarUrl) || (origin.replace(/\/$/, '') + '/logo.png');
    var payload = {
      username: String(username).slice(0, 80),
      avatar_url: /^https:\/\//.test(avatar) ? avatar : undefined,
      embeds: [
        {
          title: 'SESSION ALERT',
          description: desc,
          color: color,
          image: { url: banner }
        },
        {
          title: 'Attendees · ' + atts.length,
          description: attText,
          color: 0x0f172a,
          footer: { text: 'GuildoraTools' },
          timestamp: new Date().toISOString()
        }
      ]
    };
    var content = hook && hook.content ? String(hook.content).slice(0, 1800) : '';
    if (content) payload.content = content;
    return { payload: payload, faces: facesOf(sess) };
  }
  function customPayload(form) {
    var origin = (typeof GUILDORA_ORIGIN === 'string' && GUILDORA_ORIGIN) || 'https://guildora.online';
    var color = parseInt(String(form.color || '3b82f6').replace('#', ''), 16);
    if (!isFinite(color)) color = 0x3b82f6;
    var embed = {
      title: (form.title || 'Guildora').slice(0, 250),
      description: (form.description || '').slice(0, 4000),
      color: color,
      footer: { text: 'GuildoraTools' }
    };
    if (form.image && /^https:\/\//.test(form.image)) embed.image = { url: form.image };
    if (form.thumb && /^https:\/\//.test(form.thumb)) embed.thumbnail = { url: form.thumb };
    if (form.when) {
      var d = new Date(form.when);
      if (!isNaN(d.getTime())) embed.timestamp = d.toISOString();
    }
    var payload = { embeds: [embed] };
    if (form.content) payload.content = String(form.content).slice(0, 1800);
    if (form.username) payload.username = String(form.username).slice(0, 80);
    var avatar = form.avatarUrl || (origin.replace(/\/$/, '') + '/logo.png');
    if (/^https:\/\//.test(avatar)) payload.avatar_url = avatar;
    return payload;
  }
  function postDiscord(webhook, payload, messageId, faces) {
    return fetch('/api/discord', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        webhook: webhook,
        payload: payload,
        messageId: messageId || '',
        faces: faces || []
      })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        data = data || {};
        data.ok = !!(data.ok || r.ok);
        data.status = r.status;
        return data;
      });
    });
  }
  function hookSettings(org) {
    if (!org || typeof loadOrgSettings !== 'function') return null;
    var s = loadOrgSettings(org.id) || {};
    return s.easyHook || null;
  }
  function alertsOn(org) {
    var hook = hookSettings(org);
    if (!hook || !hook.webhook || hook.sessionAlerts === false) return null;
    var pro = typeof orgHasPro === 'function' && orgHasPro(org);
    var admin = false;
    try { admin = typeof isPlatformAdmin === 'function' && isPlatformAdmin(); } catch (e) {}
    if (!pro && !admin) return null;
    return hook;
  }
  function pushSession(org, sess) {
    var hook = alertsOn(org);
    if (!hook || !sess) return Promise.resolve(sess);
    var built = sessionPayload(sess, hook);
    return postDiscord(hook.webhook, built.payload, sess.discordMessageId || '', built.faces).then(function (data) {
      if (data && data.id) sess.discordMessageId = data.id;
      return sess;
    }).catch(function () { return sess; });
  }
  window.guildoraSessionPayload = sessionPayload;
  window.guildoraCustomHookPayload = customPayload;
  window.guildoraPostDiscord = postDiscord;
  window.guildoraPushSessionHook = pushSession;
  window.guildoraJoinUrl = joinUrl;
})();
