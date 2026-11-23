(function () {
  if (typeof requireAuth === 'function' && !requireAuth()) return;
  var user = (typeof getUser === 'function' && getUser()) || '';
  var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
  if (!org) { location.href = '/orgs'; return; }
  if (typeof enforceOrgTabAccess === 'function') enforceOrgTabAccess(org, 'logbook');
  var nameEl = document.getElementById('user-name');
  if (nameEl) nameEl.textContent = '@' + user;
  var canWrite = typeof hasPerm !== 'function' || hasPerm(org, user, 'action_logbook');
  var TYPES = ['Warning', 'Verbal Warning', 'Suspension', 'Game Ban', 'Rank Lock', 'Note'];
  var picked = 'Warning';
  var key = 'guildora_logbook_' + org.id;
  function load() {
    try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { return []; }
  }
  function save(list) {
    localStorage.setItem(key, JSON.stringify(list));
    if (typeof orgStorePut === 'function') orgStorePut(org.id, 'logbook', list);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&', '<': '<', '>': '>', '"': '"', "'": '&#39;' })[c];
    });
  }
  var types = document.getElementById('lb-types');
  TYPES.forEach(function (t) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = t;
    b.className = t === picked ? 'on' : '';
    b.onclick = function () {
      picked = t;
      types.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x.textContent === picked); });
    };
    types.appendChild(b);
  });
  function paint() {
    var q = (document.getElementById('lb-search').value || '').trim().toLowerCase();
    var list = load().filter(function (e) {
      if (!q) return true;
      return (e.username + ' ' + e.reason + ' ' + e.type).toLowerCase().indexOf(q) >= 0;
    });
    var box = document.getElementById('lb-list');
    if (!list.length) { box.innerHTML = '<p class="muted">No entries yet.</p>'; return; }
    box.innerHTML = list.map(function (e) {
      var when = e.at ? new Date(e.at).toLocaleString() : '';
      var cls = e.type === 'Note' ? 'pill note' : 'pill';
      return '<div class="entry"><div><strong>@' + esc(e.username) + '</strong><div class="meta">' + esc(e.reason || '') + '<br>' + esc(when) + ' · by @' + esc(e.by || '') + '</div></div><span class="' + cls + '">' + esc(e.type) + '</span></div>';
    }).join('');
  }
  if (!canWrite) {
    var form = document.getElementById('lb-form');
    if (form) form.querySelectorAll('input,textarea,button').forEach(function (el) { el.disabled = true; });
  }
  document.getElementById('lb-add').onclick = function () {
    if (!canWrite) return;
    var who = (document.getElementById('lb-user').value || '').trim().replace(/^@/, '');
    var reason = (document.getElementById('lb-reason').value || '').trim();
    if (!who || !reason) return;
    var list = load();
    list.unshift({ id: String(Date.now()), username: who, reason: reason, type: picked, by: user, at: Date.now() });
    save(list);
    document.getElementById('lb-user').value = '';
    document.getElementById('lb-reason').value = '';
    paint();
  };
  document.getElementById('lb-search').oninput = paint;
  if (typeof orgStoreGet === 'function') {
    orgStoreGet(org.id, 'logbook').then(function (remote) {
      if (!Array.isArray(remote) || !remote.length) return;
      var local = load();
      if (!local.length || remote.length > local.length) {
        localStorage.setItem(key, JSON.stringify(remote));
        paint();
      }
    }).catch(function () {});
  }
  paint();
})();
