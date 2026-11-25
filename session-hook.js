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
    var everyone = g.host.concat(g.co, g.help, g.sup, g.att);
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
    var W = 1200;
    var cols = [
      { label: 'HOST', people: g.host },
      { label: 'CO-HOST', people: g.co },
      { label: 'HELPER', people: g.help },
      { label: 'SUPERVISOR', people: g.sup }
    ];
    var att = g.att.slice(0, 24);
    var attRows = att.length ? Math.min(2, Math.ceil(att.length / 12)) : 0;
    var H = 250 + (attRows ? attRows * 58 + 18 : 8) + 118;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#2a2110');
    bg.addColorStop(0.34, '#14120e');
    bg.addColorStop(1, '#070b16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, 0, W, 10);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 10, W, 4);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var colW = (W - 48) / 4;
    cols.forEach(function (col, i) {
      var x = 24 + i * colW;
      ctx.fillStyle = i === 0 ? '#fbbf24' : '#e2e8f0';
      ctx.font = '800 18px Inter, Arial, sans-serif';
      ctx.fillText(col.label, x + colW / 2, 48);
      var shown = col.people.slice(0, 3);
      if (!shown.length) {
        ctx.fillStyle = '#64748b';
        ctx.font = '600 14px Inter, Arial, sans-serif';
        ctx.fillText('None', x + colW / 2, 128);
        return;
      }
      var r = shown.length > 2 ? 26 : 32;
      var gap = 14;
      var total = shown.length * (r * 2) + (shown.length - 1) * gap;
      var start = x + (colW - total) / 2;
      shown.forEach(function (name, n) {
        var cx = start + r + n * (r * 2 + gap);
        var cy = 118;
        var img = imgs[name.toLowerCase()] || null;
        drawAvatar(ctx, img, cx, cy, r, name);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '600 14px Inter, Arial, sans-serif';
        var slot = shown.length === 1 ? colW - 16 : (r * 2 + gap);
        ctx.save();
        ctx.beginPath();
        ctx.rect(cx - slot / 2, cy + r + 4, slot, 22);
        ctx.clip();
        ctx.fillText(name, cx, cy + r + 16);
        ctx.restore();
      });
      if (col.people.length > shown.length) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 12px Inter, Arial, sans-serif';
        ctx.fillText('+' + (col.people.length - shown.length), x + colW / 2, 196);
      }
    });

    var lineY = 214;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(36, lineY);
    ctx.lineTo(W - 36, lineY);
    ctx.stroke();

    var y = lineY + 36;
    if (att.length) {
      var per = att.length > 12 ? Math.ceil(att.length / 2) : att.length;
      var r2 = 20;
      for (var row = 0; row < attRows; row++) {
        var slice = att.slice(row * per, (row + 1) * per);
        var gap2 = 10;
        var totalW = slice.length * (r2 * 2) + (slice.length - 1) * gap2;
        var sx = (W - totalW) / 2;
        slice.forEach(function (name, n) {
          var cx = sx + r2 + n * (r2 * 2 + gap2);
          drawAvatar(ctx, imgs[name.toLowerCase()] || null, cx, y, r2, name);
        });
        y += 54;
      }
      if (g.att.length > att.length) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 12px Inter, Arial, sans-serif';
        ctx.fillText('+' + (g.att.length - att.length), W - 48, y - 28);
      }
    }

    y += 8;
    ctx.fillStyle = '#93c5fd';
    ctx.font = '700 12px Inter, Arial, sans-serif';
    ctx.fillText('CURRENT STAGE', W / 2, y);
    var barW = 460;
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
    return drawCard(sess).then(function (image) {
      if (image) built.payload.embeds[0].image = { url: 'attachment://session-card.png' };
      return postDiscord(hook.webhook, built.payload, sess.discordMessageId || '', image);
    }).then(function (data) {
      if (data && data.id) sess.discordMessageId = data.id;
      return sess;
    }).catch(function () { return sess; });
  }
  window.guildoraDrawSessionCard = drawCard;
  window.guildoraSessionPayload = sessionPayload;
  window.guildoraCustomHookPayload = customPayload;
  window.guildoraPostDiscord = postDiscord;
  window.guildoraPushSessionHook = pushSession;
  window.guildoraJoinUrl = joinUrl;
})();
