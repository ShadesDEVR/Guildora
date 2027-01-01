/* settings-departments.js  -  owner manages departments + member assignments */
(function () {
  function isSettings() {
    return ((location.pathname || '') + location.href).toLowerCase().indexOf('org-settings') !== -1;
  }
  if (!isSettings()) return;
  function html() {
    return (
      '<div class="set-card" id="dept-settings-card">' +
      '<h2>Departments &amp; quotas</h2>' +
      '<p class="sub">Define departments, weekly targets, and who is in each. Staff only see quotas for their departments (+ General). Submissions need approve/deny.</p>' +
      '<div id="dept-list"></div>' +
      '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin:0.75rem 0">' +
      '<button type="button" class="btn btn-ghost" id="dept-add">Add department</button>' +
      '<button type="button" class="btn btn-primary" id="dept-save">Save departments</button></div>' +
      '<p id="dept-msg" class="text-muted" style="font-size:0.85rem"></p>' +
      '<hr style="border:none;border-top:1px solid rgba(255,255,255,0.08);margin:1.25rem 0">' +
      '<h3 style="font-size:1rem;margin:0 0 0.5rem">Assign member to departments</h3>' +
      '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:flex-end">' +
      '<div style="flex:1;min-width:120px"><label style="font-size:0.75rem;color:#a1a1aa">Username</label>' +
      '<input type="text" id="dept-user" placeholder="Roblox username" style="width:100%;padding:0.5rem;border-radius:10px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5"></div>' +
      '<div style="flex:2;min-width:160px"><label style="font-size:0.75rem;color:#a1a1aa">Departments (comma ids)</label>' +
      '<input type="text" id="dept-user-ids" placeholder="general, moderation" style="width:100%;padding:0.5rem;border-radius:10px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5"></div>' +
      '<button type="button" class="btn btn-cyan" id="dept-assign">Assign</button></div>' +
      '<p id="dept-assign-msg" class="text-muted" style="font-size:0.85rem;margin-top:0.5rem"></p>' +
      '</div>'
    );
  }
  function paintList(org) {
    var box = document.getElementById('dept-list');
    if (!box || !org) return;
    var depts = typeof loadDepartments === 'function' ? loadDepartments(org.id) : [];
    box.innerHTML = depts.map(function (d, i) {
      return '<div class="dept-row" data-i="' + i + '" style="display:grid;grid-template-columns:1fr 1fr 80px 100px auto;gap:0.4rem;margin-bottom:0.45rem;align-items:center">' +
        '<input data-f="name" value="' + String(d.name || '').replace(/"/g, '') + '" placeholder="Name" style="padding:0.45rem;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5">' +
        '<input data-f="unit" value="' + String(d.unit || '').replace(/"/g, '') + '" placeholder="Unit" style="padding:0.45rem;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5">' +
        '<input data-f="target" type="number" value="' + (d.target || 0) + '" style="padding:0.45rem;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5">' +
        '<input data-f="id" value="' + String(d.id || '').replace(/"/g, '') + '" placeholder="id" style="padding:0.45rem;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5">' +
        '<button type="button" class="btn btn-ghost dept-del" style="padding:0.35rem 0.5rem;font-size:0.75rem">Remove</button></div>';
    }).join('');
    box.querySelectorAll('.dept-del').forEach(function (btn) {
      btn.onclick = function () { btn.closest('.dept-row').remove(); };
    });
  }
  function collect() {
    var out = [];
    document.querySelectorAll('#dept-list .dept-row').forEach(function (row) {
      var id = (row.querySelector('[data-f="id"]') || {}).value || '';
      var name = (row.querySelector('[data-f="name"]') || {}).value || '';
      id = String(id).trim().toLowerCase().replace(/\s+/g, '_') || String(name).toLowerCase().replace(/\s+/g, '_');
      if (!name) return;
      out.push({
        id: id, name: name.trim(),
        unit: ((row.querySelector('[data-f="unit"]') || {}).value || 'units').trim(),
        target: Number((row.querySelector('[data-f="target"]') || {}).value) || 0,
        ranks: []
      });
    });
    return out;
  }
  function mount() {
    var panel = document.getElementById('panel-general') || document.querySelector('.settings-panels') || document.querySelector('main.main');
    if (!panel) return false;
    if (document.getElementById('dept-settings-card')) {
      paintList(typeof getCurrentOrg === 'function' ? getCurrentOrg() : null);
      return true;
    }
    var wrap = document.createElement('div');
    wrap.innerHTML = html();
    panel.appendChild(wrap.firstChild);
    var org = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
    paintList(org);
    var add = document.getElementById('dept-add');
    if (add) add.onclick = function () {
      var box = document.getElementById('dept-list');
      var div = document.createElement('div');
      div.className = 'dept-row';
      div.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 80px 100px auto;gap:0.4rem;margin-bottom:0.45rem;align-items:center';
      div.innerHTML = '<input data-f="name" placeholder="Name" style="padding:0.45rem;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5">' +
        '<input data-f="unit" placeholder="Unit" style="padding:0.45rem;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5">' +
        '<input data-f="target" type="number" value="5" style="padding:0.45rem;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5">' +
        '<input data-f="id" placeholder="id" style="padding:0.45rem;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:#0c0c0c;color:#f4f4f5">' +
        '<button type="button" class="btn btn-ghost dept-del" style="padding:0.35rem 0.5rem;font-size:0.75rem">Remove</button>';
      box.appendChild(div);
      div.querySelector('.dept-del').onclick = function () { div.remove(); };
    };
    var save = document.getElementById('dept-save');
    if (save) save.onclick = function () {
      var o = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
      var msg = document.getElementById('dept-msg');
      if (!o) { msg.textContent = 'No org'; return; }
      var list = collect();
      if (typeof saveDepartments === 'function') saveDepartments(o.id, list);
      msg.style.color = '#4ade80';
      msg.textContent = 'Saved ' + list.length + ' department(s).';
    };
    var assign = document.getElementById('dept-assign');
    if (assign) assign.onclick = function () {
      var o = typeof getCurrentOrg === 'function' ? getCurrentOrg() : null;
      var msg = document.getElementById('dept-assign-msg');
      var uname = document.getElementById('dept-user').value.trim();
      var ids = document.getElementById('dept-user-ids').value.split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
      if (!o || !uname) { msg.textContent = 'Username required'; return; }
      if (typeof setUserDepartments === 'function') setUserDepartments(o.id, uname, ids);
      msg.style.color = '#4ade80';
      msg.textContent = '@' + uname + ' \u2192 ' + (ids.join(', ') || 'none');
    };
    return true;
  }
  function boot() {
    if (!document.querySelector('script[src*="departments.js"]')) {
      var s = document.createElement('script');
      s.src = 'departments.js?v=1';
      s.onload = function () { mount(); };
      document.body.appendChild(s);
    } else mount();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 200); });
  else setTimeout(boot, 200);
  setTimeout(boot, 800);
})();
