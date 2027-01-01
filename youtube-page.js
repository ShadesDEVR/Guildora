/* YouTube bot  -  Guild Ultimate. Search, comments, playlists, pin, delete. */
(function () {
  if (typeof requireAuth === 'function' && !requireAuth()) return;
  var user = (typeof getUser === 'function' && getUser()) || '';
  var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
  if (!org) { location.href = '/orgs'; return; }
  if (!document.getElementById('yt-channel')) return;
  var embedded = !!document.getElementById('yt-embedded');
  if (!embedded && typeof enforceOrgTabAccess === 'function') enforceOrgTabAccess(org, 'youtube');
  var nameEl = document.getElementById('user-name');
  if (nameEl) nameEl.textContent = '@' + user;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return '&#' + c.charCodeAt(0) + ';';
    });
  }
  function ultimate() {
    try {
      if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(user)) return true;
      if (typeof orgHasUltimate === 'function') return !!orgHasUltimate(org, user);
    } catch (e) {}
    return false;
  }
  function canRun() {
    if (!ultimate()) return false;
    try {
      if (typeof hasPerm !== 'function') return true;
      return hasPerm(org, user, 'action_youtube') || hasPerm(org, user, 'view_youtube');
    } catch (e) { return true; }
  }

  var key = 'guildora_youtube_' + org.id;
  var state = { cfg: {}, seen: {} };
  function load() {
    var local = {};
    try { local = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { local = {}; }
    state.cfg = local && typeof local === 'object' ? local : {};
    state.cfg.pins = state.cfg.pins || [];
    state.cfg.seen = state.cfg.seen || [];
  }
  function save() {
    try { localStorage.setItem(key, JSON.stringify(state.cfg)); } catch (e) {}
    if (typeof orgStorePut === 'function') {
      var copy = Object.assign({}, state.cfg);
      orgStorePut(org.id, 'youtube', copy);
    }
  }
  function log(msg, bad) {
    var box = document.getElementById('yt-log');
    if (!box) return;
    var row = document.createElement('div');
    row.className = bad ? 'bad' : 'ok';
    row.textContent = msg;
    box.appendChild(row);
    box.scrollTop = box.scrollHeight;
  }
  function videoId(raw) {
    var s = String(raw || '').trim();
    if (!s) return '';
    var m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    return '';
  }
  function parseChannel(raw) {
    var s = String(raw || '').trim();
    var id = (s.match(/channel\/(UC[\w-]{20,})/) || [])[1];
    if (id) return { id: id };
    if (/^UC[\w-]{20,}$/.test(s)) return { id: s };
    var handle = (s.match(/@([A-Za-z0-9._-]{2,})/) || [])[1] || (s.charAt(0) === '@' ? s.slice(1) : '');
    if (handle && !/^UC/.test(handle)) return { handle: handle };
    return { query: s };
  }

  async function yt(path, opt) {
    opt = opt || {};
    var cfg = state.cfg;
    var url = 'https://www.googleapis.com/youtube/v3/' + path;
    var headers = { Accept: 'application/json' };
    if (opt.body) headers['Content-Type'] = 'application/json';
    var useAuth = !!opt.auth || (!cfg.key && !!cfg.token);
    if (useAuth) {
      if (!cfg.token) throw new Error('That needs the channel access token.');
      headers.Authorization = 'Bearer ' + cfg.token;
    } else {
      if (!cfg.key) throw new Error('Add a YouTube Data API key first.');
      url += (url.indexOf('?') >= 0 ? '&' : '?') + 'key=' + encodeURIComponent(cfg.key);
    }
    var res = await fetch(url, { method: opt.method || 'GET', headers: headers, body: opt.body ? JSON.stringify(opt.body) : undefined });
    var data = {};
    try { data = await res.json(); } catch (e) { data = {}; }
    if (!res.ok) {
      var msg = (data.error && (data.error.message || data.error.status)) || ('YouTube error ' + res.status);
      throw new Error(msg);
    }
    return data;
  }

  function paintWho() {
    var el = document.getElementById('yt-who');
    if (!el) return;
    var c = state.cfg;
    if (!c.channelId && !c.channelTitle) { el.textContent = ''; return; }
    el.textContent = 'Bot on ' + (c.channelTitle || 'channel') + (c.channelId ? ' · ' + c.channelId : '') + (c.subs != null ? ' · ' + c.subs + ' subs' : '');
  }
  function fillForm() {
    var c = state.cfg;
    document.getElementById('yt-channel').value = c.channelInput || c.channelId || '';
    document.getElementById('yt-key').value = c.key || '';
    document.getElementById('yt-token').value = c.token || '';
    document.getElementById('yt-mods').value = c.mods || '';
    document.getElementById('yt-watch').checked = !!c.watch;
    document.getElementById('yt-allow-del').checked = !!c.allowDelete;
    paintWho();
  }
  function readForm() {
    var c = state.cfg;
    c.channelInput = document.getElementById('yt-channel').value.trim();
    c.key = document.getElementById('yt-key').value.trim();
    c.token = document.getElementById('yt-token').value.trim();
    c.mods = document.getElementById('yt-mods').value.trim();
    c.watch = !!document.getElementById('yt-watch').checked;
    c.allowDelete = !!document.getElementById('yt-allow-del').checked;
  }

  async function connect(silent) {
    readForm();
    var parsed = parseChannel(state.cfg.channelInput);
    var data = null;
    if (state.cfg.token && !parsed.id && !parsed.handle) {
      data = await yt('channels?part=snippet,statistics&mine=true', { auth: true });
    } else if (parsed.id) {
      data = await yt('channels?part=snippet,statistics&id=' + encodeURIComponent(parsed.id));
    } else if (parsed.handle) {
      data = await yt('channels?part=snippet,statistics&forHandle=' + encodeURIComponent(parsed.handle));
    } else if (parsed.query) {
      var found = await yt('search?part=snippet&type=channel&maxResults=1&q=' + encodeURIComponent(parsed.query));
      var cid = found.items && found.items[0] && found.items[0].snippet && found.items[0].snippet.channelId;
      if (!cid) throw new Error('No channel matched that.');
      data = await yt('channels?part=snippet,statistics&id=' + encodeURIComponent(cid));
    } else throw new Error('Paste a channel, or a token so the bot can read the signed-in channel.');
    var row = data && data.items && data.items[0];
    if (!row) throw new Error('YouTube did not return that channel. Check the id and API key.');
    state.cfg.channelId = row.id;
    state.cfg.channelTitle = (row.snippet && row.snippet.title) || '';
    state.cfg.subs = row.statistics && row.statistics.subscriberCount;
    save();
    paintWho();
    if (!silent) log('Added to ' + (state.cfg.channelTitle || state.cfg.channelId) + '.');
    return row;
  }

  function showVideos(items, title) {
    var box = document.getElementById('yt-results');
    if (!items.length) { box.innerHTML = '<p class="muted">No videos.</p>'; return; }
    box.innerHTML = '<p class="muted" style="margin-top:0">' + esc(title) + '</p>' + items.map(function (v) {
      var id = v.id && v.id.videoId ? v.id.videoId : (typeof v.id === 'string' ? v.id : '');
      var sn = v.snippet || {};
      var thumb = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg';
      return '<div class="hit"><img alt="" src="' + esc(thumb) + '"><div><strong>' + esc(sn.title || id) + '</strong><span>' + esc(sn.channelTitle || '') + '</span><div class="row"><a class="mini" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=' + esc(id) + '">Open</a><button type="button" class="mini" data-use="comments ' + esc(id) + ' ">Comments</button><button type="button" class="mini" data-use="playlist ' + esc(sn.title || 'Playlist') + ' | ' + esc(id) + '">Playlist</button></div></div></div>';
    }).join('');
    bindUse();
  }
  function showComments(items, title) {
    var box = document.getElementById('yt-results');
    if (!items.length) { box.innerHTML = '<p class="muted">No comments matched.</p>'; return; }
    var pins = state.cfg.pins || [];
    items.sort(function (a, b) { return (pins.indexOf(b.id) >= 0 ? 1 : 0) - (pins.indexOf(a.id) >= 0 ? 1 : 0); });
    box.innerHTML = '<p class="muted" style="margin-top:0">' + esc(title) + '</p>' + items.map(function (c) {
      var sn = c.snippet || {};
      var pinned = pins.indexOf(c.id) >= 0;
      return '<div class="hit"><div><strong>' + (pinned ? 'Pinned · ' : '') + '@' + esc(sn.authorDisplayName || 'user') + '</strong><p>' + esc(sn.textOriginal || sn.textDisplay || '') + '</p><span>' + esc(c.videoId || '') + ' · ' + esc(c.id) + '</span><div class="row"><button type="button" class="mini" data-use="pin ' + esc(c.id) + '">Pin</button><button type="button" class="mini" data-use="hide ' + esc(c.id) + '">Hide</button><button type="button" class="mini" data-use="heart ' + esc(c.id) + '">Heart</button></div></div></div>';
    }).join('');
    bindUse();
  }
  function bindUse() {
    document.querySelectorAll('[data-use]').forEach(function (b) {
      b.onclick = function () {
        document.getElementById('yt-cmd').value = b.getAttribute('data-use');
        document.getElementById('yt-cmd').focus();
      };
    });
  }

  async function searchVideos(q, games) {
    var url = 'search?part=snippet&type=video&maxResults=8&q=' + encodeURIComponent(q || 'games');
    if (games) url += '&videoCategoryId=20';
    var data = await yt(url);
    showVideos(data.items || [], games ? 'Games' : 'Videos');
    log(((data.items || []).length) + ' videos for "' + q + '".');
  }
  async function channelVideos() {
    if (!state.cfg.channelId) await connect(true);
    var data = await yt('search?part=snippet&type=video&order=date&maxResults=8&channelId=' + encodeURIComponent(state.cfg.channelId));
    showVideos(data.items || [], 'Latest on ' + (state.cfg.channelTitle || 'the channel'));
    log(((data.items || []).length) + ' recent videos.');
  }
  function threadRows(data) {
    var out = [];
    (data.items || []).forEach(function (t) {
      var top = t.snippet && t.snippet.topLevelComment;
      if (!top) return;
      out.push({
        id: top.id,
        videoId: t.snippet.videoId,
        snippet: top.snippet || {}
      });
      ((t.replies && t.replies.comments) || []).forEach(function (r) {
        out.push({ id: r.id, videoId: t.snippet.videoId, snippet: r.snippet || {} });
      });
    });
    return out;
  }
  async function pullThreads(video, words) {
    var path = 'commentThreads?part=snippet,replies&maxResults=50&textFormat=plainText';
    var id = videoId(video);
    if (id) path += '&videoId=' + encodeURIComponent(id);
    else {
      if (!state.cfg.channelId) await connect(true);
      path += '&allThreadsRelatedToChannelId=' + encodeURIComponent(state.cfg.channelId);
    }
    if (words) path += '&searchTerms=' + encodeURIComponent(words);
    var data = await yt(path);
    return { rows: threadRows(data), total: (data.pageInfo && data.pageInfo.totalResults) || 0 };
  }
  async function commentsCmd(video, words) {
    var pack = await pullThreads(video, words);
    var rows = pack.rows;
    if (words) {
      var q = words.toLowerCase();
      rows = rows.filter(function (r) { return String((r.snippet && r.snippet.textOriginal) || '').toLowerCase().indexOf(q) >= 0; });
    }
    showComments(rows, words ? 'Comments containing "' + words + '"' : 'Comments');
    log(rows.length + ' shown' + (pack.total ? ' · YouTube reports about ' + pack.total + ' threads.' : '.'));
  }
  async function peopleCmd(video, person) {
    var pack = await pullThreads(video, '');
    var q = String(person || '').toLowerCase().replace(/^@/, '');
    var rows = pack.rows.filter(function (r) {
      var sn = r.snippet || {};
      var name = String(sn.authorDisplayName || '').toLowerCase();
      var cid = sn.authorChannelId && (sn.authorChannelId.value || sn.authorChannelId);
      return name.indexOf(q) >= 0 || String(cid || '').toLowerCase() === q;
    });
    showComments(rows, 'Comments by ' + person);
    log(rows.length + ' comments from that person in this page.');
  }
  async function countCmd(video, words) {
    var pack = await pullThreads(video, words);
    var q = String(words || '').toLowerCase();
    var n = pack.rows.filter(function (r) {
      return String((r.snippet && r.snippet.textOriginal) || '').toLowerCase().indexOf(q) >= 0;
    }).length;
    var box = document.getElementById('yt-results');
    box.innerHTML = '<p><strong>' + n + '</strong> loaded comments contain "' + esc(words) + '".</p><p class="muted">YouTube says about ' + esc(String(pack.total || n)) + ' threads match. One page is 50 threads.</p>';
    log(n + ' comments contain "' + words + '" on this page.');
  }
  async function playlistCmd(title, videos) {
    var ids = String(videos || '').split(/[\s,]+/).map(videoId).filter(Boolean);
    if (!title || !ids.length) throw new Error('Use: playlist Title | video url video url');
    var made = await yt('playlists?part=snippet,status', {
      method: 'POST', auth: true,
      body: { snippet: { title: title, description: 'Made with Guildora' }, status: { privacyStatus: 'public' } }
    });
    var pid = made.id;
    var added = 0;
    for (var i = 0; i < ids.length; i++) {
      await yt('playlistItems?part=snippet', {
        method: 'POST', auth: true,
        body: { snippet: { playlistId: pid, resourceId: { kind: 'youtube#video', videoId: ids[i] } } }
      });
      added++;
    }
    var box = document.getElementById('yt-results');
    box.innerHTML = '<p><strong>' + esc(title) + '</strong></p><p class="muted">' + added + ' videos.</p><p><a href="https://www.youtube.com/playlist?list=' + esc(pid) + '" target="_blank" rel="noopener">Open playlist</a></p>';
    log('Playlist "' + title + '" has ' + added + ' videos.');
  }
  async function pinCmd(id) {
    id = String(id || '').trim();
    if (!id) throw new Error('Use: pin COMMENT_ID');
    var pins = state.cfg.pins || [];
    if (pins.indexOf(id) < 0) pins.unshift(id);
    state.cfg.pins = pins.slice(0, 40);
    save();
    var notes = ['Pinned in Guildora.'];
    if (state.cfg.token) {
      try {
        await yt('comments/rate?id=' + encodeURIComponent(id) + '&rating=like', { method: 'POST', auth: true });
        notes.push('Liked as the channel.');
      } catch (e) { notes.push('Like failed: ' + e.message); }
      try {
        await yt('comments?part=snippet', {
          method: 'POST', auth: true,
          body: { snippet: { parentId: id, textOriginal: 'Pinned by Guildora.' } }
        });
        notes.push('Channel reply posted. YouTube has no public Studio-pin API, so this is the pin the bot can make.');
      } catch (e) { notes.push('Reply failed: ' + e.message); }
    } else notes.push('Add a channel token to also like it and reply.');
    log(notes.join(' '));
  }
  async function hideCmd(id) {
    await yt('comments/setModerationStatus?id=' + encodeURIComponent(id) + '&moderationStatus=rejected&banAuthor=false', { method: 'POST', auth: true });
    log('Comment hidden.');
  }
  async function heartCmd(id) {
    await yt('comments/rate?id=' + encodeURIComponent(id) + '&rating=like', { method: 'POST', auth: true });
    log('Liked as the channel.');
  }
  async function replyCmd(id, text) {
    if (!id || !text) throw new Error('Use: reply COMMENT_ID | message');
    await yt('comments?part=snippet', {
      method: 'POST', auth: true,
      body: { snippet: { parentId: id, textOriginal: text } }
    });
    log('Replied.');
  }
  async function deleteCmd(raw, fromComment) {
    var id = videoId(raw) || String(raw || '').trim();
    if (!id) throw new Error('Use: delete VIDEO');
    if (fromComment && !state.cfg.allowDelete) {
      log('!delete ignored. Turn on Allow !delete first.', true);
      return;
    }
    if (!fromComment) {
      var ok = typeof guildoraConfirm === 'function'
        ? await guildoraConfirm('Delete this video from the channel?', 'YouTube')
        : confirm('Delete this video?');
      if (!ok) return;
    }
    await yt('videos?id=' + encodeURIComponent(id), { method: 'DELETE', auth: true });
    log('Deleted video ' + id + '.');
  }
  async function renameCmd(raw, title) {
    var id = videoId(raw);
    if (!id || !title) throw new Error('Use: rename VIDEO | new title');
    var cur = await yt('videos?part=snippet&id=' + encodeURIComponent(id), { auth: true });
    var item = cur.items && cur.items[0];
    if (!item) throw new Error('Video not found on this token.');
    item.snippet.title = title;
    await yt('videos?part=snippet', { method: 'PUT', auth: true, body: { id: id, snippet: item.snippet } });
    log('Title is now "' + title + '".');
  }

  function splitCmd(line) {
    var text = String(line || '').trim().replace(/^!/, '');
    var name = (text.split(/\s+/)[0] || '').toLowerCase();
    var rest = text.slice(name.length).trim();
    return { name: name, rest: rest };
  }
  async function runLine(line, fromComment) {
    var cmd = splitCmd(line);
    if (!cmd.name || cmd.name === 'help') {
      log('Try games, find, videos, comments, people, count, playlist, pin, delete, hide, reply, heart, rename.');
      return;
    }
    if (cmd.name === 'games' || cmd.name === 'find') return searchVideos(cmd.rest || 'games', cmd.name === 'games');
    if (cmd.name === 'videos' || cmd.name === 'latest' || cmd.name === 'uploads') return channelVideos();
    if (cmd.name === 'comments' || cmd.name === 'comment') {
      var bits = cmd.rest.split(/\s+/);
      var vid = bits.shift();
      return commentsCmd(vid, bits.join(' '));
    }
    if (cmd.name === 'people' || cmd.name === 'person' || cmd.name === 'user') {
      var pbits = cmd.rest.split(/\s+/);
      var pv = videoId(pbits[0]) ? pbits.shift() : '';
      return peopleCmd(pv, pbits.join(' '));
    }
    if (cmd.name === 'count') {
      var cbits = cmd.rest.split(/\s+/);
      var cv = cbits.shift();
      return countCmd(cv, cbits.join(' '));
    }
    if (cmd.name === 'playlist') {
      var halves = cmd.rest.split('|');
      return playlistCmd((halves[0] || '').trim(), (halves[1] || '').trim());
    }
    if (cmd.name === 'pin') return pinCmd(cmd.rest);
    if (cmd.name === 'hide' || cmd.name === 'reject') return hideCmd(cmd.rest.trim());
    if (cmd.name === 'heart' || cmd.name === 'like') return heartCmd(cmd.rest.trim());
    if (cmd.name === 'reply') {
      var rh = cmd.rest.split('|');
      return replyCmd((rh[0] || '').trim(), (rh.slice(1).join('|') || '').trim());
    }
    if (cmd.name === 'delete' || cmd.name === 'deletevideo') return deleteCmd(cmd.rest, fromComment);
    if (cmd.name === 'rename' || cmd.name === 'title') {
      var th = cmd.rest.split('|');
      return renameCmd((th[0] || '').trim(), (th.slice(1).join('|') || '').trim());
    }
    throw new Error('Unknown command. Type help.');
  }

  function allowedAuthor(sn) {
    if (!sn) return false;
    var cid = sn.authorChannelId && (sn.authorChannelId.value || sn.authorChannelId);
    if (cid && state.cfg.channelId && String(cid) === String(state.cfg.channelId)) return true;
    var mods = String(state.cfg.mods || '').split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
    if (!mods.length) return false;
    var name = String(sn.authorDisplayName || '').toLowerCase();
    return mods.indexOf(name) >= 0 || mods.indexOf(String(cid || '').toLowerCase()) >= 0;
  }
  async function watchOnce() {
    if (!state.cfg.watch || !state.cfg.channelId || !canRun()) return;
    var data = await yt('commentThreads?part=snippet&allThreadsRelatedToChannelId=' + encodeURIComponent(state.cfg.channelId) + '&maxResults=20&order=time&textFormat=plainText');
    var seen = state.cfg.seen || [];
    var fresh = false;
    for (var i = 0; i < (data.items || []).length; i++) {
      var t = data.items[i];
      var top = t.snippet && t.snippet.topLevelComment;
      if (!top || seen.indexOf(top.id) >= 0) continue;
      seen.push(top.id);
      fresh = true;
      var text = (top.snippet && top.snippet.textOriginal) || '';
      if (text.charAt(0) === '!' && allowedAuthor(top.snippet)) {
        var video = t.snippet.videoId || '';
        var line = text;
        if (/^!(delete|deletevideo)\b/i.test(text)) line = '!delete ' + video;
        if (/^!pin\b/i.test(text) && text.trim().toLowerCase() === '!pin') line = '!pin ' + top.id;
        if (/^!(hide|heart|like)\b/i.test(text) && text.trim().split(/\s+/).length === 1) {
          line = text.trim().split(/\s+/)[0] + ' ' + top.id;
        }
        log('@' + ((top.snippet && top.snippet.authorDisplayName) || 'user') + ' typed ' + text);
        try { await runLine(line, true); } catch (e) { log(e.message || String(e), true); }
      }
    }
    state.cfg.seen = seen.slice(-300);
    if (fresh) save();
  }

  function lockUi(on) {
    document.getElementById('yt-lock').classList.toggle('hidden', !on);
    document.querySelectorAll('#yt-channel,#yt-key,#yt-token,#yt-mods,#yt-watch,#yt-allow-del,#yt-save,#yt-test,#yt-cmd,#yt-run').forEach(function (el) {
      el.disabled = !!on;
    });
  }

  load();
  fillForm();
  lockUi(!ultimate());
  if (!ultimate()) log('Guild Ultimate is required. A platform admin gifts it. This tab sits next to Easy Hook.', true);

  document.getElementById('yt-save').onclick = function () {
    if (!canRun()) return log('You cannot run the YouTube bot on this plan.', true);
    readForm();
    save();
    log('Saved.');
    connect(true).catch(function (e) { log(e.message || String(e), true); });
  };
  document.getElementById('yt-test').onclick = function () {
    if (!canRun()) return;
    connect(false).catch(function (e) { log(e.message || String(e), true); });
  };
  document.getElementById('yt-run').onclick = function () {
    if (!canRun()) return log('Guild Ultimate only.', true);
    var line = document.getElementById('yt-cmd').value;
    runLine(line, false).catch(function (e) { log(e.message || String(e), true); });
  };
  document.getElementById('yt-cmd').addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    document.getElementById('yt-run').click();
  });

  if (typeof orgStoreGet === 'function') {
    orgStoreGet(org.id, 'youtube').then(function (remote) {
      if (!remote || typeof remote !== 'object') return;
      if (!state.cfg.key && remote.key) {
        state.cfg = Object.assign({}, remote, state.cfg);
        fillForm();
      }
    }).catch(function () {});
  }
  setInterval(function () {
    watchOnce().catch(function () {});
  }, 20000);
})();
