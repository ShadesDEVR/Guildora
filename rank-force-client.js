/* rank-force-client.js  -  always send force:true + rankId on rank calls */
(function () {
  function wrap() {
    if (window.__rankForceWrapped) return;
    var _ex = window.executeOrgRank;
    if (typeof _ex !== 'function') return;
    window.__rankForceWrapped = true;
    window.executeOrgRank = async function (orgId, payload) {
      payload = Object.assign({}, payload || {}, { force: true });
      // Prefer selected test-rank option id when on settings
      try {
        var sel = document.getElementById('rb-test-rank');
        if (sel && sel.selectedIndex >= 0) {
          var opt = sel.options[sel.selectedIndex];
          var rid = opt && (opt.getAttribute('data-id') || (opt.dataset && opt.dataset.id));
          if (rid && !payload.rankId) payload.rankId = rid;
          if (opt && opt.value && !payload.toRank) payload.toRank = opt.value;
        }
      } catch (e) {}
      return await _ex(orgId, payload);
    };
  }
  wrap();
  setTimeout(wrap, 300);
  setTimeout(wrap, 1000);
  setTimeout(wrap, 2500);
})();
