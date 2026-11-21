(function () {
  var LINKS = ['youtube', 'tiktok', 'x', 'facebook', 'instagram', 'snapchat', 'stripe', 'venmo', 'cashapp', 'kick', 'roblox', 'discord', 'custom'];
  var BADGES = [
    ['verified', 'Verified creator'],
    ['building', 'Building creator'],
    ['basic', 'Basic creator'],
    ['master', 'Master creator'],
    ['god', 'God creator']
  ];
  var me = (typeof getUser === 'function' && getUser()) || '';
  var tab = 'items';

  function read(k, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(k) || '');
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function write(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function esc(s) {
    return String(s || '').replace(/[&<>"]/g, function (c) {
      return { '&': '&', '<': '<', '>': '>', '"': '"' }[c];
    });
  }
  function admin() {
    return typeof isPlatformAdmin === 'function' && isPlatformAdmin(me);
  }
  var FEATURED = [
    { id: 'feat-lobby', name: 'Headquarters lobby', kind: 'Map', owner: 'Guildora', usd: 0, about: 'A starter spawn you can restyle for trainings and sessions.', featured: true },
    { id: 'feat-rank', name: 'Rank board UI', kind: 'Script', owner: 'Guildora', usd: 0, about: 'A clean rank list layout for group games.', featured: true },
    { id: 'feat-poster', name: 'Session poster', kind: 'Picture', owner: 'Guildora', usd: 0, about: 'A poster frame for hosting nights and tryouts.', featured: true },
    { id: 'feat-desk', name: 'Staff desk', kind: 'Model', owner: 'Guildora', usd: 0, about: 'A small desk set for briefings and mod-call rooms.', featured: true }
  ];
  function items() { var list = read('guildora_creator_items', []); return Array.isArray(list) ? list : []; }
  function catalog() { return FEATURED.concat(items()); }
  function saveItems(list) { write('guildora_creator_items', list); }
  function profiles() { return read('guildora_creator_profiles', {}); }
  function saveProfiles(map) { write('guildora_creator_profiles', map); }
  function profile(name) {
    var map = profiles();
    var key = String(name || '').toLowerCase();
    return Object.assign({ username: name || '', display: name || '', pronouns: '', bio: '', banner: '', private: false, links: {}, badges: [] }, map[key] || {});
  }
  function saveProfile(p) {
    var map = profiles();
    map[String(p.username || me).toLowerCase()] = p;
    saveProfiles(map);
  }
  function banned(name) {
    return read('guildora_creator_bans', []).some(function (n) { return String(n).toLowerCase() === String(name || '').toLowerCase(); });
  }
  function setBan(name, on) {
    var list = read('guildora_creator_bans', []).filter(function (n) { return String(n).toLowerCase() !== String(name).toLowerCase(); });
    if (on) list.push(name);
    write('guildora_creator_bans', list);
  }
  function owns(id) {
    var map = read('guildora_creator_buys', {});
    return ((map[String(me).toLowerCase()] || []).indexOf(id) >= 0);
  }
  function markOwned(id) {
    var map = read('guildora_creator_buys', {});
    var k = String(me).toLowerCase();
    map[k] = map[k] || [];
    if (map[k].indexOf(id) < 0) map[k].push(id);
    write('guildora_creator_buys', map);
  }
  function db() {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open('guildora-creator', 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('files'); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }
  function putFile(id, blob) {
    return db().then(function (d) {
      return new Promise(function (resolve, reject) {
        var tx = d.transaction('files', 'readwrite');
        tx.objectStore('files').put(blob, id);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  function getFile(id) {
    return db().then(function (d) {
      return new Promise(function (resolve) {
        var rq = d.transaction('files', 'readonly').objectStore('files').get(id);
        rq.onsuccess = function () { resolve(rq.result || null); };
        rq.onerror = function () { resolve(null); };
      });
    });
  }
  function split(cents) {
    var gsd = Math.round(cents * 0.15);
    var bix = Math.round(cents * 0.05);
    return { creator: cents - gsd - bix, gsd: gsd, bix: bix };
  }
  function money(cents) { return '$' + (cents / 100).toFixed(2); }
  function badgeHtml(list) {
    return (list || []).map(function (id) {
      var label = id;
      BADGES.forEach(function (b) { if (b[0] === id) label = b[1]; });
      return '<span class="badge">' + esc(label) + '</span>';
    }).join('');
  }
  function hidden(p) {
    return p.private && String(p.username).toLowerCase() !== String(me).toLowerCase() && !admin();
  }

  function paintTabs() {
    document.querySelectorAll('#tabs button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === tab);
    });
    ['items', 'people', 'profile', 'mail'].forEach(function (name) {
      document.getElementById('view-' + name).classList.toggle('hide', name !== tab);
    });
  }
  function paintItems() {
    var q = (document.getElementById('q').value || '').toLowerCase();
    var list = catalog().filter(function (it) {
      if (it.status === 'removed') return admin();
      if (banned(it.owner) && !admin()) return false;
      if (it.status === 'pending' && !admin() && String(it.owner).toLowerCase() !== String(me).toLowerCase()) return false;
      return !q || (it.name + ' ' + it.kind + ' ' + it.owner).toLowerCase().indexOf(q) >= 0;
    });
    document.getElementById('grid').innerHTML = list.length ? list.map(function (it) {
      var p = profile(it.owner);
      return '<article class="card"><div class="thumb"' + (it.pic ? ' style="background:url(' + esc(it.pic) + ') center/cover"' : '') + '><span>' + esc(it.kind) + '</span></div><div class="body"><h3>' + esc(it.name) + '</h3><div class="muted">@' + esc(it.owner) + (p.display && p.display !== p.username ? ' · ' + esc(p.display) : '') + '</div>' + badgeHtml(p.badges) +
        (it.status === 'pending' ? '<div class="muted">Waiting for an owner</div>' : '') +
        (it.status === 'removed' ? '<div class="muted">Removed</div>' : '') +
        '<div class="price">' + (it.featured ? 'Guildora pick' : (it.usd > 0 ? money(Math.round(it.usd * 100)) : 'Free')) + (it.passId ? ' · Pass ' + esc(it.passId) : '') + '</div>' +
        '<button class="btn btn-primary" type="button" data-open="' + it.id + '">Open</button></div></article>';
    }).join('') : '<div class="empty">No matches. Try another word, or upload something of your own.</div>';
    document.getElementById('grid').querySelectorAll('[data-open]').forEach(function (b) {
      b.onclick = function () { openItem(b.getAttribute('data-open')); };
    });
  }
  function paintPeople() {
    var q = (document.getElementById('q').value || '').toLowerCase();
    var names = {};
    items().forEach(function (it) { if (it.owner) names[String(it.owner).toLowerCase()] = it.owner; });
    Object.keys(profiles()).forEach(function (k) { names[k] = profiles()[k].username || k; });
    if (me) names[me.toLowerCase()] = me;
    var html = Object.keys(names).filter(function (k) {
      return !q || k.indexOf(q) >= 0 || String(profile(names[k]).display || '').toLowerCase().indexOf(q) >= 0;
    }).map(function (k) {
      var p = profile(names[k]);
      if (banned(p.username) && !admin()) return '';
      return '<article class="card" style="min-width:220px"><div class="body"><h3>@' + esc(p.username) + '</h3><div class="muted">' + esc(p.display || p.username) + (p.pronouns ? ' · ' + esc(p.pronouns) : '') + '</div>' + badgeHtml(p.badges) + '<p class="muted">' + esc(p.bio || 'Creator on Guildora.') + '</p><button class="btn btn-primary" type="button" data-user="' + esc(p.username) + '">View</button></div></article>';
    }).join('');
    document.getElementById('people').innerHTML = html || '<div class="empty">No accounts match that search.</div>';
    document.getElementById('people').querySelectorAll('[data-user]').forEach(function (b) {
      b.onclick = function () { openPerson(b.getAttribute('data-user')); };
    });
  }
  function paintProfile() {
    var box = document.getElementById('view-profile');
    if (!me) { box.innerHTML = '<div class="panel">Sign in to edit your creator profile.</div>'; return; }
    var p = profile(me);
    if (banned(me)) box.innerHTML = '<div class="panel">This account is banned from Creator Hub.</div>';
    var linkFields = LINKS.map(function (key) {
      return '<label>' + key + '</label><input class="field" data-link="' + key + '" value="' + esc((p.links || {})[key] || '') + '">';
    }).join('');
    box.innerHTML = '<div class="panel"><div class="banner" style="background:' + esc(p.banner || 'linear-gradient(90deg,#1d4ed8,#fbbf24)') + '"></div><div class="body">' +
      '<h2 style="margin:0.4rem 0">@' + esc(me) + '</h2>' + badgeHtml(p.badges) +
      '<label>Display name</label><input class="field" id="pf-display" value="' + esc(p.display || me) + '">' +
      '<label>Pronouns</label><input class="field" id="pf-pronouns" value="' + esc(p.pronouns || '') + '">' +
      '<label>Bio</label><textarea class="field" id="pf-bio" rows="3">' + esc(p.bio || '') + '</textarea>' +
      '<label>Banner color or gradient</label><input class="field" id="pf-banner" value="' + esc(p.banner || '') + '" placeholder="#1d4ed8 or a CSS gradient">' +
      '<label style="display:flex;align-items:center;gap:0.4rem;margin-top:0.6rem"><input type="checkbox" id="pf-private"' + (p.private ? ' checked' : '') + '> Private account</label>' +
      linkFields +
      '<div class="row-actions"><button class="btn btn-primary" type="button" id="pf-save">Save profile</button></div></div></div>';
    document.getElementById('pf-save').onclick = function () {
      var next = profile(me);
      next.username = me;
      next.display = document.getElementById('pf-display').value.trim() || me;
      next.pronouns = document.getElementById('pf-pronouns').value.trim();
      next.bio = document.getElementById('pf-bio').value.trim().slice(0, 400);
      next.banner = document.getElementById('pf-banner').value.trim();
      next.private = document.getElementById('pf-private').checked;
      next.links = {};
      document.querySelectorAll('[data-link]').forEach(function (input) {
        next.links[input.getAttribute('data-link')] = input.value.trim();
      });
      saveProfile(next);
      guildoraAlert('Profile saved on this browser.', 'Creator Hub');
    };
  }
  function paintMail() {
    var box = document.getElementById('view-mail');
    if (!me) { box.innerHTML = '<div class="panel">Sign in to send messages.</div>'; return; }
    var threads = read('guildora_creator_dms', []);
    var mine = threads.filter(function (m) {
      return String(m.from).toLowerCase() === me.toLowerCase() || String(m.to).toLowerCase() === me.toLowerCase();
    });
    box.innerHTML = '<div class="panel"><h2 style="margin-top:0">Messages</h2><label>Send to username</label><input class="field" id="dm-to" placeholder="Username"><label>Message</label><textarea class="field" id="dm-text" rows="3"></textarea><div class="row-actions"><button class="btn btn-primary" type="button" id="dm-send">Send</button></div><div id="dm-list"></div></div>';
    document.getElementById('dm-list').innerHTML = mine.slice().reverse().map(function (m) {
      return '<div style="padding:0.45rem 0;border-top:1px solid rgba(255,255,255,0.06)"><strong>@' + esc(m.from) + '</strong> to @' + esc(m.to) + '<div>' + esc(m.text) + '</div></div>';
    }).join('') || '<p class="muted">No messages yet.</p>';
    document.getElementById('dm-send').onclick = function () {
      var to = document.getElementById('dm-to').value.trim();
      var text = document.getElementById('dm-text').value.trim();
      if (!to || !text) return;
      if (profile(to).private && !admin()) return guildoraAlert('That account is private.', 'Creator Hub');
      var all = read('guildora_creator_dms', []);
      all.push({ from: me, to: to, text: text.slice(0, 500), at: Date.now() });
      write('guildora_creator_dms', all.slice(-300));
      paintMail();
    };
  }
  function paint() {
    var who = document.getElementById('who');
    if (who) who.textContent = me ? 'Signed in as @' + me + (admin() ? ' · owner tools on' : '') : 'Sign in to upload, buy, and message.';
    paintTabs();
    paintItems();
    paintPeople();
    if (tab === 'profile') paintProfile();
    if (tab === 'mail') paintMail();
  }

  function downloadItem(it) {
    getFile(it.id).then(function (blob) {
      if (!blob) return guildoraAlert('The file is saved on the browser that uploaded it.', 'Creator Hub');
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = it.fileName || 'guildora-file';
      a.click();
    });
  }
  function payLinks(it) {
    var cents = Math.round((Number(it.usd) || 0) * 100);
    if (!cents) return '';
    var cut = split(cents);
    var owner = profile(it.owner);
    var gsd = profile('GSDobie');
    var bix = profile('Bixqen');
    function venmo(handle, amount, note) {
      if (!handle) return '';
      var user = String(handle).replace(/^@/, '');
      return '<a class="btn btn-ghost" target="_blank" rel="noopener" href="https://venmo.com/?txn=pay&audience=private&recipients=' + encodeURIComponent(user) + '&amount=' + amount + '&note=' + encodeURIComponent(note) + '">Venmo ' + esc(user) + ' $' + amount + '</a>';
    }
    function cash(handle, amount) {
      if (!handle) return '';
      return '<a class="btn btn-ghost" target="_blank" rel="noopener" href="https://cash.app/' + encodeURIComponent(String(handle).replace(/^\$/, '')) + '/' + amount + '">Cash App ' + esc(handle) + '</a>';
    }
    return '<p class="muted">USD split: creator 80% (' + money(cut.creator) + '), GSDobie 15% (' + money(cut.gsd) + '), Bixqen 5% (' + money(cut.bix) + ').</p><div class="row-actions">' +
      venmo(owner.links && owner.links.venmo, (cut.creator / 100).toFixed(2), it.name) +
      venmo(gsd.links && gsd.links.venmo, (cut.gsd / 100).toFixed(2), 'Guildora cut') +
      venmo(bix.links && bix.links.venmo, (cut.bix / 100).toFixed(2), 'Guildora cut') +
      cash(owner.links && owner.links.cashapp, (cut.creator / 100).toFixed(2)) +
      '</div>';
  }
  function openItem(id) {
    var it = catalog().filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    if (it.featured) {
      document.getElementById('item-box').innerHTML = '<h2 style="margin-top:0">' + esc(it.name) + '</h2><p class="muted">Guildora pick · ' + esc(it.kind) + '</p><p>' + esc(it.about) + '</p><p class="muted">This is a starter card so the hub is not empty. Upload your own model, map, script, or picture to sell it.</p><div class="row-actions"><button class="btn btn-primary" type="button" id="close-item">Close</button></div>';
      document.getElementById('item-modal').classList.add('open');
      document.getElementById('close-item').onclick = function () { document.getElementById('item-modal').classList.remove('open'); };
      return;
    }
    var mine = String(it.owner).toLowerCase() === String(me).toLowerCase();
    var got = owns(id) || mine || Number(it.usd) <= 0 && !it.passId;
    var actions = got ? '<button class="btn btn-primary" type="button" id="get-file">Download</button>' : '';
    if (!got && it.passId) actions += '<button class="btn btn-primary" type="button" id="check-pass">I own the gamepass</button>';
    if (!got && it.usd > 0) actions += '<button class="btn btn-yellow" type="button" id="pay-stripe">Pay with Stripe</button>';
    if (admin()) {
      actions += '<button class="btn btn-ghost" type="button" id="allow">Allow</button><button class="btn btn-ghost" type="button" id="remove">Remove</button><button class="btn btn-danger" type="button" id="ban">Ban @' + esc(it.owner) + '</button>';
    }
    document.getElementById('item-box').innerHTML = '<h2 style="margin-top:0">' + esc(it.name) + '</h2><p class="muted">@' + esc(it.owner) + ' · ' + esc(it.kind) + '</p><p>' + esc(it.about || '') + '</p>' +
      (it.passId ? '<p class="muted">Gamepass ID ' + esc(it.passId) + '</p>' : '') + payLinks(it) +
      '<div class="row-actions">' + actions + '<button class="btn btn-ghost" type="button" id="close-item">Close</button></div>';
    document.getElementById('item-modal').classList.add('open');
    document.getElementById('close-item').onclick = function () { document.getElementById('item-modal').classList.remove('open'); };
    var get = document.getElementById('get-file');
    if (get) get.onclick = function () { downloadItem(it); };
    var pass = document.getElementById('check-pass');
    if (pass) pass.onclick = function () { checkPass(it); };
    var stripe = document.getElementById('pay-stripe');
    if (stripe) stripe.onclick = function () { payStripe(it); };
    var allow = document.getElementById('allow');
    if (allow) allow.onclick = function () { setStatus(id, 'live'); };
    var remove = document.getElementById('remove');
    if (remove) remove.onclick = function () { setStatus(id, 'removed'); };
    var ban = document.getElementById('ban');
    if (ban) ban.onclick = function () { setBan(it.owner, true); document.getElementById('item-modal').classList.remove('open'); paint(); };
  }
  function setStatus(id, status) {
    saveItems(items().map(function (it) { if (it.id === id) it.status = status; return it; }));
    document.getElementById('item-modal').classList.remove('open');
    paint();
  }
  function checkPass(it) {
    if (!me) return location.href = '/login';
    fetch('/api/roblox?username=' + encodeURIComponent(me) + '&pass=' + encodeURIComponent(it.passId)).then(function (r) { return r.json(); }).then(function (data) {
      if (data && data.owned) {
        markOwned(it.id);
        guildoraAlert('Gamepass found. The file is unlocked.', 'Creator Hub');
        downloadItem(it);
        openItem(it.id);
      } else {
        guildoraAlert('That Roblox account does not own this gamepass yet.', 'Creator Hub');
      }
    }).catch(function () {
      guildoraAlert('Could not check Roblox right now.', 'Creator Hub');
    });
  }
  function payStripe(it) {
    if (!me) return location.href = '/login';
    if (typeof api !== 'function') return guildoraAlert('Stripe is not connected on this page.', 'Creator Hub');
    var origin = location.origin;
    api('/billing/checkout', {
      method: 'POST',
      body: JSON.stringify({
        plan: 'Creator',
        billing: 'once',
        product: 'creator-item',
        amount: Math.round(Number(it.usd) * 100),
        itemId: it.id,
        origin: origin,
        successUrl: origin + '/creator?paid=1&item=' + encodeURIComponent(it.id) + '&session_id={CHECKOUT_SESSION_ID}',
        cancelUrl: origin + '/creator?canceled=1'
      })
    }).then(function (data) {
      if (data && data.url) location.href = data.url;
      else guildoraAlert('Stripe did not return a checkout link. Use Venmo for the 80 / 15 / 5 split.', 'Creator Hub');
    }).catch(function (e) {
      guildoraAlert((e && e.message) || 'Stripe checkout is not ready. Use the Venmo buttons.', 'Creator Hub');
    });
  }
  function openPerson(name) {
    var p = profile(name);
    tab = 'people';
    var lock = hidden(p);
    var icons = { youtube: 'youtube', tiktok: 'tiktok', x: 'x', facebook: 'facebook', instagram: 'instagram', snapchat: 'snapchat', stripe: 'stripe', venmo: 'venmo', cashapp: 'cashapp', kick: 'kick', roblox: 'roblox', discord: 'discord' };
    var links = lock ? '' : LINKS.filter(function (key) { return p.links && p.links[key]; }).map(function (key) {
      var href = p.links[key];
      if (!/^https?:/i.test(href)) href = 'https://' + href.replace(/^@/, '');
      var icon = icons[key] ? '<img alt="" width="16" height="16" src="https://cdn.simpleicons.org/' + icons[key] + '/e2e8f0" style="vertical-align:-3px;margin-right:0.35rem">' : '';
      return '<a class="btn btn-ghost" target="_blank" rel="noopener" href="' + esc(href) + '">' + icon + esc(key) + '</a>';
    }).join('');
    var tools = '';
    if (admin() && String(name).toLowerCase() !== String(me).toLowerCase()) {
      tools = '<div class="row-actions">' + BADGES.map(function (b) {
        return '<button class="btn btn-ghost" type="button" data-badge="' + b[0] + '">' + b[1] + '</button>';
      }).join('') + '<button class="btn btn-danger" type="button" id="person-ban">' + (banned(name) ? 'Unban' : 'Ban') + '</button></div>';
    }
    document.getElementById('people').innerHTML = '<div class="card" style="width:100%"><div class="banner" style="background:' + esc(p.banner || 'linear-gradient(90deg,#1d4ed8,#fbbf24)') + '"></div><div class="body"><h2 style="margin:0.3rem 0">@' + esc(p.username) + '</h2><div>' + esc(p.display || '') + (p.pronouns && !lock ? ' · ' + esc(p.pronouns) : '') + '</div>' + badgeHtml(p.badges) +
      (banned(name) ? '<p>Banned</p>' : '') +
      (lock ? '<p class="muted">This account is private.</p>' : '<p>' + esc(p.bio || '') + '</p><div class="links">' + links + '</div>') +
      tools + '<div class="row-actions"><button class="btn btn-ghost" type="button" id="person-dm">Message</button><button class="btn btn-ghost" type="button" id="person-back">Back</button></div></div></div>';
    document.getElementById('person-back').onclick = function () { paint(); };
    document.getElementById('person-dm').onclick = function () {
      if (lock) return guildoraAlert('That account is private.', 'Creator Hub');
      tab = 'mail';
      paint();
      var to = document.getElementById('dm-to');
      if (to) to.value = p.username;
    };
    document.querySelectorAll('[data-badge]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-badge');
        var next = profile(name);
        next.username = name;
        next.badges = next.badges || [];
        if (next.badges.indexOf(id) < 0) next.badges.push(id);
        saveProfile(next);
        openPerson(name);
      };
    });
    var ban = document.getElementById('person-ban');
    if (ban) ban.onclick = function () { setBan(name, !banned(name)); openPerson(name); };
  }
  function openUpload() {
    if (!me) return location.href = '/login';
    if (banned(me)) return guildoraAlert('You are banned from Creator Hub.', 'Creator Hub');
    document.getElementById('upload-box').innerHTML = '<h2 style="margin-top:0">Upload</h2><label>Name</label><input class="field" id="up-name"><label>Type</label><select class="field" id="up-kind"><option>Model</option><option>Blender</option><option>Map</option><option>Script</option><option>Picture</option></select><label>USD price</label><input class="field" id="up-usd" type="number" min="0" step="0.01" value="0"><label>Roblox gamepass ID</label><input class="field" id="up-pass" placeholder="Optional. Buyers who own it can download."><label>About</label><textarea class="field" id="up-about" rows="3"></textarea><label>Picture</label><input id="up-pic" type="file" accept="image/*"><label>File</label><input id="up-file" type="file"><p class="muted">Over $10 or a gamepass over 100 Robux waits for GSDobie or Bixqen. Paid USD is split 80% creator, 15% GSDobie, 5% Bixqen.</p><div class="row-actions"><button class="btn btn-ghost" type="button" id="up-cancel">Cancel</button><button class="btn btn-primary" type="button" id="up-save">Post</button></div>';
    document.getElementById('upload-modal').classList.add('open');
    document.getElementById('up-cancel').onclick = function () { document.getElementById('upload-modal').classList.remove('open'); };
    document.getElementById('up-save').onclick = function () {
      var name = document.getElementById('up-name').value.trim();
      var file = document.getElementById('up-file').files[0];
      var usd = Math.max(0, Number(document.getElementById('up-usd').value) || 0);
      var passId = document.getElementById('up-pass').value.replace(/\D/g, '');
      if (!name || !file) return guildoraAlert('Name and file are required.', 'Creator Hub');
      if (file.size > 25 * 1024 * 1024) return guildoraAlert('Keep the file under 25 MB.', 'Creator Hub');
      var it = {
        id: 'c' + Date.now(),
        name: name,
        kind: document.getElementById('up-kind').value,
        usd: usd,
        passId: passId,
        about: document.getElementById('up-about').value.trim().slice(0, 500),
        owner: me,
        status: (usd > 10 || passId) && !admin() ? 'pending' : 'live',
        fileName: file.name,
        likes: [],
        comments: []
      };
      var pic = document.getElementById('up-pic').files[0];
      putFile(it.id, file).then(function () {
        function finish() {
          var list = items();
          list.unshift(it);
          saveItems(list);
          document.getElementById('upload-modal').classList.remove('open');
          paint();
        }
        if (!pic) return finish();
        var reader = new FileReader();
        reader.onload = function () { it.pic = String(reader.result || '').slice(0, 400000); finish(); };
        reader.readAsDataURL(pic);
      });
    };
  }

  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.onclick = function () { tab = b.getAttribute('data-tab'); paint(); };
  });
  document.getElementById('q').oninput = function () { if (tab === 'items' || tab === 'people') paint(); };
  document.getElementById('btn-upload').onclick = openUpload;
  var params = new URLSearchParams(location.search);
  if (params.get('paid') === '1' && params.get('item') && me) {
    markOwned(params.get('item'));
    history.replaceState({}, '', '/creator');
  }
  paint();
})();
