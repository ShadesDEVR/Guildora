/* Session alert card. The roster and stage are drawn into the picture Discord posts. */
(function () {
  function escName(n) {
    return String(n || '').trim().replace(/^@/, '').slice(0, 32);
  }
  function uniq(list) {
    var out = [];
    (list || []).forEach(function (n) {
      var u = escName(n);
      if (!u) return;
      if (!out.some(function (x) { return x.toLowerCase() === u.toLowerCase(); })) out.push(u);
    });
    return out;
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
    var name = 'Not started';
    if (sess.status === 'ended') name = 'Ended';
    else if (active >= 0 && work[active]) name = work[active].name || 'Live';
    else if (sess.status === 'live') name = 'Live';
    else if (sess.status === 'ready') name = 'Ready to start';
    var pct = !work.length ? 0 : (active < 0 ? 0.06 : (active + 1) / work.length);
    return { name: name, pct: Math.max(0, Math.min(1, pct)) };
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
  function groupsOf(sess) {
    var adm = (sess && sess.admin) || {};
    return {
      host: uniq([sess && sess.host]),
      co: uniq(adm.cohosts),
      help: uniq(adm.helpers),
      sup: uniq(adm.supervisors),
      rank: uniq(adm.rankers),
      att: uniq(((sess && sess.attendees) || []).map(function (p) { return (p && (p.username || p.name)) || p; }))
    };
  }
  function fetchShots(names) {
    var clean = uniq(names).slice(0, 30);
    if (!clean.length) return Promise.resolve({});
    return fetch('/api/faces?names=' + encodeURIComponent(clean.join(',')))
      .then(function (r) { return r.json(); })
      .then(function (data) { return (data && data.shots) || {}; })
      .catch(function () { return {}; });
  }
  function loadImage(src) {
    return new Promise(function (resolve) {
      if (!src) { resolve(null); return; }
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }
  function roundRect(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
  function drawAvatar(ctx, img, x, y, r, letter) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#172033';
    ctx.fill();
    ctx.clip();
    if (img) ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
    else {
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.fillStyle = '#fff';
      ctx.font = '700 ' + Math.round(r * 0.85) + 'px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((letter || '?').slice(0, 1).toUpperCase(), x, y + 1);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  function shortName(name) {
    var n = String(name || '');
    return n.length > 12 ? n.slice(0, 11) + '…' : n;
  }
  function drawCard(sess) {
    var g = groupsOf(sess || {});
    var phase = phaseInfo(sess || {});
    var everyone = g.host.concat(g.co, g.rank, g.help, g.sup, g.att);
    return fetchShots(everyone).then(function (shots) {
      var urls = {};
      Object.keys(shots).forEach(function (k) { urls[k] = shots[k]; });
      var jobs = Object.keys(urls).map(function (k) {
        return loadImage(urls[k]).then(function (img) { urls[k] = img; });
      });
      return Promise.all(jobs).then(function () {
        return paint(g, phase, urls);
      });
    });
  }
  function paint(g, phase, imgs) {
    var cols = [
      { label: 'HOST', people: g.host },
      { label: 'CO-HOST', people: g.co },
      { label: 'RANKER', people: g.rank },
      { label: 'SUPERVISOR', people: g.sup },
      { label: 'HELPER', people: g.help }
    ];
    cols.forEach(function (col) { col.shown = (col.people || []).slice(0, 4); });
    var maxN = 1;
    cols.forEach(function (col) { if (col.shown.length > maxN) maxN = col.shown.length; });
    var W = 1400;
    var top = 86;
    var rowH = 74;
    var staffBottom = top + maxN * rowH + 8;
    var att = (g.att || []).slice(0, 16);
    var per = att.length > 8 ? Math.ceil(att.length / 2) : att.length;
    var attRows = att.length ? (att.length > 8 ? 2 : 1) : 0;
    var H = staffBottom + (attRows ? 18 + attRows * 58 : 10) + 128;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    var bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#2a2110');
    bg.addColorStop(0.42, '#14120e');
    bg.addColorStop(1, '#070b16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, 0, W, 10);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 10, W, 4);

    var colW = (W - 40) / 5;
    ctx.textBaseline = 'middle';
    cols.forEach(function (col, i) {
      var x = 20 + i * colW;
      ctx.textAlign = 'center';
      ctx.fillStyle = i === 0 ? '#fbbf24' : '#e2e8f0';
      ctx.font = '800 16px Inter, Arial, sans-serif';
      ctx.fillText(col.label, x + colW / 2, 46);
      if (!col.shown.length) {
        ctx.fillStyle = '#64748b';
        ctx.font = '600 14px Inter, Arial, sans-serif';
        ctx.fillText('None', x + colW / 2, top + 24);
        return;
      }
      col.shown.forEach(function (name, n) {
        var cy = top + n * rowH + 26;
        var img = imgs[name.toLowerCase()] || null;
        drawAvatar(ctx, img, x + 34, cy, 22, name);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 15px Inter, Arial, sans-serif';
        var label = name.length > 16 ? name.slice(0, 15) + '…' : name;
        ctx.fillText(label, x + 64, cy);
      });
      if (col.people.length > col.shown.length) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 12px Inter, Arial, sans-serif';
        ctx.fillText('+' + (col.people.length - col.shown.length) + ' more', x + 64, top + col.shown.length * rowH + 8);
      }
    });

    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(28, staffBottom);
    ctx.lineTo(W - 28, staffBottom);
    ctx.stroke();

    var y = staffBottom + 36;
    if (att.length) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 11px Inter, Arial, sans-serif';
      ctx.fillText('ATTENDEES', W / 2, staffBottom + 16);
      var r2 = 18;
      for (var row = 0; row < attRows; row++) {
        var slice = att.slice(row * per, (row + 1) * per);
        var gap2 = 14;
        var totalW = slice.length * (r2 * 2 + 36) + Math.max(0, slice.length - 1) * gap2;
        var sx = Math.max(24, (W - totalW) / 2);
        slice.forEach(function (name, n) {
          var cx = sx + n * (r2 * 2 + 36 + gap2) + r2;
          drawAvatar(ctx, imgs[name.toLowerCase()] || null, cx, y, r2, name);
        });
        y += 52;
      }
    }

    y += 6;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#93c5fd';
    ctx.font = '700 12px Inter, Arial, sans-serif';
    ctx.fillText('CURRENT STAGE', W / 2, y);
    var barW = 520;
    var barH = 12;
    var barX = (W - barW) / 2;
    var barY = y + 18;
    ctx.fillStyle = '#111827';
    roundRect(ctx, barX, barY, barW, barH, 6);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    roundRect(ctx, barX, barY, Math.max(12, barW * phase.pct), barH, 6);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 26px Inter, Arial, sans-serif';
    ctx.fillText(phase.name, W / 2, barY + 40);
    ctx.fillStyle = '#64748b';
    ctx.font = '600 11px Inter, Arial, sans-serif';
    ctx.fillText('GuildoraTools', W / 2, H - 16);
    try { return canvas.toDataURL('image/png'); } catch (e) { return ''; }
  }
  function sessionPayload(sess, hook) {
    var host = escName(sess && sess.host) || 'Host';
    var color = (sess && sess.status === 'ended') ? 0x64748b : ((sess && sess.status === 'live') ? 0xfbbf24 : 0x3b82f6);
    var origin = (typeof GUILDORA_ORIGIN === 'string' && GUILDORA_ORIGIN) || 'https://guildora.online';
    var desc = '**Session hosted by @' + host + '**\nClick [HERE](' + joinUrl(sess) + ') to join.';
    var username = (hook && hook.username) || 'Guildora';
    var avatar = (hook && hook.avatarUrl) || (origin.replace(/\/$/, '') + '/logo.png');
    var payload = {
      username: String(username).slice(0, 80),
      avatar_url: /^https:\/\//.test(avatar) ? avatar : undefined,
      embeds: [{
        title: 'SESSION ALERT',
        description: desc,
        color: color,
        footer: { text: 'GuildoraTools' },
        timestamp: new Date().toISOString()
      }]
    };
    var content = hook && hook.content ? String(hook.content).slice(0, 1800) : '';
    if (content) payload.content = content;
    return { payload: payload };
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
  function postDiscord(webhook, payload, messageId, image) {
    var body = { webhook: webhook, payload: payload, messageId: messageId || '' };
    if (image && String(image).indexOf('base64,') > 0) body.image = image;
    return fetch('/api/discord', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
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
    return hook;
  }
  function concludedPayload(sess, hook) {
    var origin = (typeof GUILDORA_ORIGIN === 'string' && GUILDORA_ORIGIN) || 'https://guildora.online';
    var username = (hook && hook.username) || 'Guildora';
    var avatar = (hook && hook.avatarUrl) || (origin.replace(/\/$/, '') + '/logo.png');
    var line = 'SESSION CONCLUDED REMOVING IN 3';
    var payload = {
      content: line,
      username: String(username).slice(0, 80),
      embeds: [{
        title: 'SESSION CONCLUDED',
        description: line,
        color: 0x64748b,
        footer: { text: 'GuildoraTools' },
        timestamp: new Date().toISOString()
      }]
    };
    if (/^https:\/\//.test(avatar)) payload.avatar_url = avatar;
    return payload;
  }
  function deleteDiscord(webhook, messageId) {
    return fetch('/api/discord', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ webhook: webhook, delete: true, messageId: messageId || '' })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        data = data || {};
        data.ok = !!(data.ok || r.ok);
        return data;
      });
    });
  }
  function pushEnded(hook, sess) {
    var payload = concludedPayload(sess, hook);
    var id = sess.discordMessageId || '';
    function drop(data) {
      var mid = (data && data.id) || id;
      if (!data || !data.ok || !mid) return Promise.resolve(sess);
      sess.discordMessageId = mid;
      return new Promise(function (resolve) {
        setTimeout(function () {
          deleteDiscord(hook.webhook, mid).then(function () {
            sess.discordMessageId = '';
            sess.discordRemoved = true;
            resolve(sess);
          }).catch(function () { resolve(sess); });
        }, 3000);
      });
    }
    return postDiscord(hook.webhook, payload, id, '').then(function (data) {
      if (data && data.ok) return drop(data);
      if (!id) return sess;
      return postDiscord(hook.webhook, payload, '', '').then(drop);
    });
  }
  function pushSession(org, sess) {
    var ready = (typeof window.guildoraBotEnsureSessionHook === 'function')
      ? window.guildoraBotEnsureSessionHook(org, sess)
      : Promise.resolve(null);
    return ready.then(function (made) {
      var hook = (made && made.url)
        ? { webhook: made.url, username: made.name || 'Guildora', sessionAlerts: true }
        : alertsOn(org);
      if (!hook || !hook.webhook || !sess) return sess;
      if (sess.status === 'ended') return pushEnded(hook, sess).catch(function () { return sess; });
      var built = sessionPayload(sess, hook);
      return drawCard(sess).then(function (image) {
        if (image) built.payload.embeds[0].image = { url: 'attachment://session-card.png' };
        return postDiscord(hook.webhook, built.payload, sess.discordMessageId || '', image);
      }).then(function (data) {
        if (data && data.id) sess.discordMessageId = data.id;
        if (made && made.url) sess.discordWebhook = made.url;
        return sess;
      }).catch(function () { return sess; });
    });
  }
  window.guildoraDrawSessionCard = drawCard;
  window.guildoraSessionPayload = sessionPayload;
  window.guildoraCustomHookPayload = customPayload;
  window.guildoraPostDiscord = postDiscord;
  window.guildoraDeleteDiscord = deleteDiscord;
  window.guildoraPushSessionHook = pushSession;
  window.guildoraJoinUrl = joinUrl;
})();
