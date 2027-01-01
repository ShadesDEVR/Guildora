/* departments.js  -  quotas submit/approve/deny + sync */
(function (w) {
  function keyDepts(orgId) { return 'guildora_depts_' + orgId; }
  function keySubs(orgId) { return 'guildora_quota_subs_' + orgId; }
  function keyProgress(orgId) { return 'guildora_quota_progress_' + orgId; }
  function keyMembers(orgId) { return 'guildora_dept_members_' + orgId; }
  function defaultDepts() {
    return [
      { id: 'general', name: 'General', target: 10, unit: 'sessions', ranks: [] },
      { id: 'moderation', name: 'Moderation', target: 5, unit: 'mod actions', ranks: [] },
      { id: 'training', name: 'Training', target: 3, unit: 'sessions hosted', ranks: [] },
      { id: 'events', name: 'Events', target: 2, unit: 'events', ranks: [] }
    ];
  }
  function loadDepartments(orgId) {
    try {
      var raw = localStorage.getItem(keyDepts(orgId));
      if (raw) { var d = JSON.parse(raw); if (Array.isArray(d) && d.length) return d; }
    } catch (e) {}
    return defaultDepts();
  }
  function saveDepartments(orgId, list) {
    list = Array.isArray(list) ? list : [];
    localStorage.setItem(keyDepts(orgId), JSON.stringify(list));
    try { if (typeof orgStorePut === 'function') orgStorePut(orgId, 'departments', list); } catch (e) {}
  }
  function loadDeptMembers(orgId) {
    try { return JSON.parse(localStorage.getItem(keyMembers(orgId)) || '{}'); } catch (e) { return {}; }
  }
  function saveDeptMembers(orgId, map) {
    localStorage.setItem(keyMembers(orgId), JSON.stringify(map || {}));
    try { if (typeof orgStorePut === 'function') orgStorePut(orgId, 'dept_members', map || {}); } catch (e) {}
  }
  function setUserDepartments(orgId, username, deptIds) {
    var map = loadDeptMembers(orgId);
    map[String(username || '').toLowerCase()] = Array.isArray(deptIds) ? deptIds.slice() : [];
    saveDeptMembers(orgId, map);
  }
  function getUserDepartments(orgId, username) {
    var map = loadDeptMembers(orgId);
    var assigned = map[String(username || '').toLowerCase()] || [];
    return assigned.length ? assigned : ['general'];
  }
  function loadSubmissions(orgId) {
    try { return JSON.parse(localStorage.getItem(keySubs(orgId)) || '[]'); } catch (e) { return []; }
  }
  function saveSubmissions(orgId, list) {
    localStorage.setItem(keySubs(orgId), JSON.stringify((list || []).slice(0, 300)));
    try { if (typeof orgStorePut === 'function') orgStorePut(orgId, 'quota_subs', (list || []).slice(0, 300)); } catch (e) {}
  }
  function loadProgress(orgId) {
    try { return JSON.parse(localStorage.getItem(keyProgress(orgId)) || '{}'); } catch (e) { return {}; }
  }
  function saveProgress(orgId, data) {
    localStorage.setItem(keyProgress(orgId), JSON.stringify(data || {}));
    try { if (typeof orgStorePut === 'function') orgStorePut(orgId, 'quota_progress', data || {}); } catch (e) {}
  }
  async function syncQuotaFromServer(orgId) {
    if (typeof orgStoreGet !== 'function') return;
    try {
      var subs = await orgStoreGet(orgId, 'quota_subs');
      if (Array.isArray(subs) && subs.length) localStorage.setItem(keySubs(orgId), JSON.stringify(subs));
      var prog = await orgStoreGet(orgId, 'quota_progress');
      if (prog && typeof prog === 'object') localStorage.setItem(keyProgress(orgId), JSON.stringify(prog));
      var depts = await orgStoreGet(orgId, 'departments');
      if (Array.isArray(depts) && depts.length) localStorage.setItem(keyDepts(orgId), JSON.stringify(depts));
      var mem = await orgStoreGet(orgId, 'dept_members');
      if (mem && typeof mem === 'object') localStorage.setItem(keyMembers(orgId), JSON.stringify(mem));
    } catch (e) {}
  }
  function weekKey() {
    var d = new Date();
    var onejan = new Date(d.getFullYear(), 0, 1);
    var week = Math.ceil((((d - onejan) / 86400000) + onejan.getDay() + 1) / 7);
    return d.getFullYear() + '-W' + week;
  }
  function canReviewQuotas(org, username) {
    if (!org || !username) return false;
    var u = String(username).toLowerCase();
    if ((org.ownerUsername || '').toLowerCase() === u) return true;
    try { if (typeof isPlatformAdmin === 'function' && isPlatformAdmin(username)) return true; } catch (e) {}
    return false;
  }
  function submitQuota(orgId, opts) {
    opts = opts || {};
    var user = opts.user || (typeof getUser === 'function' ? getUser() : '');
    var deptId = opts.deptId || 'general';
    var amount = Number(opts.amount) || 0;
    var note = String(opts.note || '').trim();
    var source = opts.source || 'manual';
    if (!user || amount <= 0) throw new Error('Enter an amount greater than 0');
    var depts = loadDepartments(orgId);
    var dept = depts.find(function (d) { return d.id === deptId; });
    if (!dept) throw new Error('Unknown department \u2014 owner sets these in Settings');
    var subs = loadSubmissions(orgId);
    var entry = {
      id: 'q' + Date.now() + Math.random().toString(36).slice(2, 6),
      deptId: deptId, deptName: dept.name, user: user, amount: amount,
      note: note, source: source, status: 'pending', at: Date.now(), week: weekKey()
    };
    subs.unshift(entry);
    saveSubmissions(orgId, subs);
    try {
      var org = typeof getOrgById === 'function' ? getOrgById(orgId) : null;
      if (!org && typeof getCurrentOrg === 'function') {
        var cur = getCurrentOrg();
        if (cur && String(cur.id) === String(orgId)) org = cur;
      }
      var notify = [];
      if (org && org.ownerUsername) notify.push(org.ownerUsername);
      if (org && Array.isArray(org.members)) {
        org.members.forEach(function (m) { if (notify.indexOf(m) < 0) notify.push(m); });
      }
      notify.forEach(function (u) {
        if (String(u).toLowerCase() === String(user).toLowerCase()) return;
        if (typeof pushMail === 'function') {
          pushMail(u, {
            title: 'Quota pending \u00b7 ' + dept.name,
            body: '@' + user + ' submitted ' + amount + ' ' + (dept.unit || 'units') +
              (note ? ' \u2014 ' + note : '') + '. Open Quotas or Staff Hub to approve.',
            type: 'quota_pending', orgId: orgId
          });
        }
      });
    } catch (e) {}
    return entry;
  }
  function reviewQuota(orgId, subId, approve, reviewer, reason) {
    var subs = loadSubmissions(orgId);
    var found = null;
    for (var i = 0; i < subs.length; i++) {
      if (String(subs[i].id) === String(subId)) {
        found = subs[i];
        if (found.status !== 'pending') throw new Error('Already ' + found.status);
        found.status = approve ? 'approved' : 'denied';
        found.reviewedBy = reviewer;
        found.reviewedAt = Date.now();
        found.reviewNote = reason || '';
        break;
      }
    }
    if (!found) throw new Error('Submission not found');
    saveSubmissions(orgId, subs);
    if (approve) {
      var prog = loadProgress(orgId);
      var wk = found.week || weekKey();
      if (!prog[wk]) prog[wk] = {};
      if (!prog[wk][found.deptId]) prog[wk][found.deptId] = 0;
      prog[wk][found.deptId] += Number(found.amount) || 0;
      if (!prog[wk]._users) prog[wk]._users = {};
      var uk = found.deptId + '::' + String(found.user).toLowerCase();
      prog[wk]._users[uk] = (prog[wk]._users[uk] || 0) + (Number(found.amount) || 0);
      saveProgress(orgId, prog);
    }
    if (typeof pushMail === 'function' && found.user) {
      pushMail(found.user, {
        title: approve ? 'Quota approved' : 'Quota denied',
        body: (found.deptName || found.deptId) + ': ' + found.amount +
          (approve ? ' was approved' : ' was denied') +
          (reason ? ' \u2014 ' + reason : '') +
          (reviewer ? ' by @' + reviewer : ''),
        type: approve ? 'quota_ok' : 'quota_no', orgId: orgId
      });
    }
    return found;
  }
  function getDeptProgress(orgId, deptId) {
    var prog = loadProgress(orgId);
    var wk = weekKey();
    return Number((prog[wk] && prog[wk][deptId]) || 0);
  }
  function quotasForUser(orgId, username) {
    var depts = loadDepartments(orgId);
    var mine = getUserDepartments(orgId, username);
    var set = {};
    mine.forEach(function (id) { set[id] = true; });
    set.general = true;
    return depts.filter(function (d) { return set[d.id]; }).map(function (d) {
      return {
        id: d.id, name: d.name, target: Number(d.target) || 0,
        unit: d.unit || 'units', current: getDeptProgress(orgId, d.id), ranks: d.ranks || []
      };
    });
  }
  function pendingForReview(orgId) {
    return loadSubmissions(orgId).filter(function (s) { return s.status === 'pending'; });
  }
  function creditFromEvent(orgId, opts) {
    opts = opts || {};
    try {
      return submitQuota(orgId, {
        user: opts.user,
        deptId: opts.deptId || (opts.type === 'mod' ? 'moderation' : opts.type === 'host' ? 'training' : 'general'),
        amount: opts.amount || 1,
        note: opts.note || opts.type || 'auto',
        source: opts.source || 'session'
      });
    } catch (e) { console.warn('creditFromEvent', e); return null; }
  }
  w.loadDepartments = loadDepartments;
  w.saveDepartments = saveDepartments;
  w.setUserDepartments = setUserDepartments;
  w.getUserDepartments = getUserDepartments;
  w.submitQuota = submitQuota;
  w.reviewQuota = reviewQuota;
  w.quotasForUser = quotasForUser;
  w.pendingQuotaReviews = pendingForReview;
  w.loadQuotaSubmissions = loadSubmissions;
  w.getDeptProgress = getDeptProgress;
  w.creditQuotaFromEvent = creditFromEvent;
  w.loadDeptMembers = loadDeptMembers;
  w.canReviewQuotas = canReviewQuotas;
  w.syncQuotaFromServer = syncQuotaFromServer;
})(window);
