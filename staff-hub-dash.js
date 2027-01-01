/* staff-hub-dash.js  -  Staff Hub button on My Organizations */
(function () {
  function inject() {
    if (typeof window.openStaffHub !== 'function') {
      window.openStaffHub = function (id) {
        try {
          if (typeof setCurrentOrgId === 'function') setCurrentOrgId(id);
          else localStorage.setItem('guildora_current_org', id);
        } catch (e) {}
        var org = null;
        try {
          var all = (typeof loadPlatformOrgs === 'function') ? loadPlatformOrgs() : [];
          org = (all || []).filter(function (x) { return String(x.id) === String(id); })[0];
        } catch (e2) {}
        var slug = (typeof guildoraSlug === 'function' && org) ? guildoraSlug(org) : '';
        location.href = slug ? '/staff/' + slug : 'staff-hub.html?org=' + encodeURIComponent(id);
      };
    }
    var list = document.getElementById('orgs-list');
    if (!list) return;
    list.querySelectorAll('.org-card').forEach(function (card) {
      if (card.querySelector('[data-staff-hub]')) return;
      var oc = card.getAttribute('onclick') || '';
      var m = oc.match(/openOrg\('([^']+)'\)/);
      if (!m) return;
      var id = m[1];
      var side = card.lastElementChild || card;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-ghost';
      btn.setAttribute('data-staff-hub', '1');
      btn.style.cssText = 'padding:0.3rem 0.55rem;font-size:0.75rem;margin-bottom:0.35rem';
      btn.textContent = 'Staff Hub';
      btn.onclick = function (e) {
        e.stopPropagation();
        openStaffHub(id);
      };
      if (side.firstChild) side.insertBefore(btn, side.firstChild);
      else side.appendChild(btn);
    });
  }
  setTimeout(inject, 400);
  setTimeout(inject, 1200);
  setTimeout(inject, 2500);
  if (document.body) {
    var obs = new MutationObserver(function () { inject(); });
    obs.observe(document.body, { childList: true, subtree: true });
  }
})();
