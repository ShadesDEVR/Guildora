(function () {
  if (!requireAuth()) return;
  var user = getUser();
  document.getElementById("user-name").innerHTML =
    "@" + user + (typeof userBadgeHtml === "function" ? userBadgeHtml(user) : "");
  if (typeof refreshUserAvatarFromServer === "function") refreshUserAvatarFromServer();
  else if (typeof paintUserChip === "function") paintUserChip();
  try { if (typeof syncAccountPlanFromServer === "function") syncAccountPlanFromServer(user).catch(function () {}); } catch (e) {}
  try { if (typeof syncOwnedOrgsToAccountPlan === "function") syncOwnedOrgsToAccountPlan(user); } catch (e) {}
  try { if (typeof checkUserCelebration === "function") checkUserCelebration(user); } catch (e) {}
  if (typeof isPlatformAdmin === "function" && isPlatformAdmin(user)) {
    var pa = document.getElementById("nav-platform-admin");
    if (pa) pa.style.display = "flex";
  }

  function acctPlan() {
    try {
      if (typeof getAccountPlan === "function") {
        var a = getAccountPlan(user);
        if (a && a.active && a.plan) return a.plan;
      }
    } catch (e) {}
    return "Free";
  }

  function claimableList() {
    var list = [];
    try {
      if (typeof getClaimableGroups === "function") list = getClaimableGroups() || [];
      else list = JSON.parse(localStorage.getItem("guildora_claimable_groups") || "[]");
    } catch (e) {}
    if (typeof isPlatformAdmin === "function" && isPlatformAdmin(user)) {
      try {
        var every = JSON.parse(localStorage.getItem("guildora_my_groups") || "[]");
        if (every && every.length) list = every;
      } catch (eAdmin) {}
    }
    if (!list.length) {
      try {
        var d = JSON.parse(localStorage.getItem("guildora_my_groups") || "[]");
        list = (d || []).filter(function (g) {
          if (typeof isPlatformAdmin === "function" && isPlatformAdmin(user)) return true;
          return g.highRank || Number(g.rank) >= 255 || /owner/i.test(g.roleName || "");
        });
      } catch (e2) {}
    }
    var taken = {};
    try {
      orgsForUser(user).forEach(function (o) {
        var g = String(o.groupId || "").replace(/\D/g, "");
        if (g) taken[g] = true;
      });
    } catch (e) {}
    return (list || []).filter(function (g) {
      return !taken[String(g.groupId || "").replace(/\D/g, "")];
    });
  }

  async function ensureCreate() {
    if (typeof createOrganization === "function") return createOrganization;
    window.createOrganization = async function (opts) {
      opts = opts || {};
      var name = String(opts.name || "").trim();
      var plan = (typeof normalizeOrgPlan === "function") ? normalizeOrgPlan(opts.plan || "Free") : (opts.plan || "Free");
      if (plan !== "Free" && plan !== "Premium" && plan !== "Guild+" && plan !== "Ultimate" && plan !== "Pro") plan = "Free";
      if (plan === "Pro") plan = "Premium";
      var gid = String(opts.groupId || "").replace(/\D/g, "");
      if (!name) throw new Error("Enter an organization name");
      if (!gid || gid.length < 5) throw new Error("Enter a valid Roblox Group ID");
      if (typeof canCreateOrg === "function" && !canCreateOrg(user, plan))
        throw new Error("You hit the owned-org limit for this plan.");
      var org = { name: name, groupId: gid, plan: plan, ownerUsername: user, members: [user], createdAt: Date.now() };
      if (typeof apiCreateOrg === "function") org = await apiCreateOrg(org);
      else org.id = String(Date.now());
      if (!org || !org.id) throw new Error("Create failed");
      try {
        var all = loadPlatformOrgs().filter(function (o) { return String(o.id) !== String(org.id); });
        all.unshift(org);
        savePlatformOrgs(all);
      } catch (e) {}
      return org;
    };
    return window.createOrganization;
  }

  async function renderOrgs() {
    var orgs = orgsForUser(user);
    for (var i = 0; i < orgs.length; i++) {
      try { orgs[i] = await ensureOrgIcon(orgs[i]); } catch (e) {}
    }
    orgs = orgsForUser(user);
    var list = document.getElementById("orgs-list");
    var empty = document.getElementById("orgs-empty");
    var st = document.getElementById("sync-status");
    if (!orgs.length) {
      list.innerHTML = "";
      empty.style.display = "block";
      if (st) {
        var n = 0;
        try { n = (getMyGroupIds() || []).length; } catch (e) {}
        st.textContent = n ? n + " Roblox groups on your account \u00b7 no Guildora orgs yet" : "No communities yet";
      }
      refreshAppealsNav();
      return;
    }
    empty.style.display = "none";
    if (st) st.textContent = orgs.length + (orgs.length === 1 ? " community" : " communities");
    list.innerHTML = orgs.map(function (org) {
      var isOwner = (org.ownerUsername || "").toLowerCase() === user.toLowerCase();
      var badges = typeof orgBadgeHtml === "function" ? orgBadgeHtml(org) : "";
      var banned = !!(org.banned || org.removed);
      var actions = "";
      if (banned && isOwner) {
        actions = '<button class="btn btn-primary" style="padding:0.35rem 0.75rem;font-size:0.8rem" onclick="event.stopPropagation();openAppealById(\'' + org.id + '\')">Appeal</button>';
      } else if (isOwner) {
        actions = '<button class="btn btn-ghost" style="padding:0.3rem 0.55rem;font-size:0.75rem" onclick="event.stopPropagation();removeOrg(\'' + org.id + '\')">Delete</button>';
      }
      var icon = typeof orgIconHtml === "function" ? orgIconHtml(org, 44) : "";
      var sub = banned
        ? '<span style="color:#f87171">Banned / removed</span>'
        : (org.groupName ? org.groupName + " \u00b7 " : "") + "Group " + (org.groupId || "\u2014") + " \u00b7 " + (org.plan || "Free");
      return (
        '<div class="org-card" onclick="openOrg(\'' + org.id + '\')" style="justify-content:space-between;' +
        (banned ? "border-color:rgba(248,113,113,0.35)" : "") + '">' +
        '<div style="display:flex;align-items:center;gap:0.85rem;min-width:0">' +
        '<div style="flex-shrink:0">' + icon + '</div><div style="min-width:0">' +
        '<div style="font-weight:650">' + (org.name || "Organization") + " " + badges + "</div>" +
        '<div class="text-muted" style="font-size:0.8rem;margin-top:0.2rem">' + sub + "</div>" +
        '<div style="margin-top:0.3rem"><span class="chip" style="cursor:default">' + (isOwner ? "Owner" : "Member") + "</span></div>" +
        "</div></div><div>" + actions + "</div></div>"
      );
    }).join("");
    refreshAppealsNav();
  }

  window.openOrg = async function (id) {
    var o = loadPlatformOrgs().find(function (x) { return String(x.id) === String(id); });
    if (!o) return;
    var isOwner = (o.ownerUsername || "").toLowerCase() === user.toLowerCase();
    var staff = typeof isPlatformAdmin === "function" && isPlatformAdmin(user);
    if ((o.banned || o.removed) && !staff) {
      if (isOwner) openAppeal(o);
      return;
    }
    if (typeof orgIsRestrictedFor === 'function' && orgIsRestrictedFor(o, user)) {
      guildoraAlert('The owner restricted this organization. Status: ' + (typeof orgRunLabel === 'function' ? orgRunLabel(o.runStatus) : 'Limited') + '.', 'Restricted');
      return;
    }
    if (typeof guardOpenOrg === 'function' && !(await guardOpenOrg(o, user))) return;
    setCurrentOrgId(id);
    try { sessionStorage.setItem('guildora_current_org', String(id)); } catch (e) {}
    var slug = (typeof guildoraSlug === 'function') ? guildoraSlug(o) : '';
    location.href = slug ? '/' + slug + '/home' : '/org-home';
  };

  window.removeOrg = function (id) {
    guildoraConfirm("Delete this organization?", "Delete").then(function (ok) {
      if (!ok) return;
      if (deleteOrg(id, user)) {
        guildoraAlert("Deleted.", "Done");
        renderOrgs();
      } else guildoraAlert("Only the owner can delete.", "Error");
    });
  };

  var appealTarget = null;
  function openAppeal(org) {
    appealTarget = org;
    document.getElementById("appeal-org-label").textContent =
      (org.name || "Organization") + " \u00b7 " + (org.banReason || "\u2014");
    document.getElementById("appeal-msg").value = "";
    document.getElementById("appeal-overlay").classList.add("active");
  }
  window.openAppealById = function (id) {
    var o = loadPlatformOrgs().find(function (x) { return String(x.id) === String(id); });
    if (o) openAppeal(o);
  };
  function refreshAppealsNav() {
    var nav = document.getElementById("nav-org-appeals");
    if (!nav) return;
    var banned = orgsForUser(user).filter(function (o) {
      return (o.ownerUsername || "").toLowerCase() === user.toLowerCase() && (o.banned || o.removed);
    });
    nav.style.display = banned.length ? "flex" : "none";
    nav.onclick = function (e) {
      e.preventDefault();
      if (banned[0]) openAppeal(banned[0]);
    };
  }
  document.getElementById("appeal-cancel").onclick = function () {
    document.getElementById("appeal-overlay").classList.remove("active");
  };
  document.getElementById("appeal-submit").onclick = function () {
    if (!appealTarget) return;
    var message = document.getElementById("appeal-msg").value.trim();
    if (!message) return guildoraAlert("Write a reason.", "Appeal");
    var list = loadAppeals();
    list.unshift({
      id: Date.now(), orgId: appealTarget.id, orgName: appealTarget.name,
      reason: appealTarget.banReason || "", message: message, by: user, status: "open", at: Date.now()
    });
    saveAppeals(list);
    document.getElementById("appeal-overlay").classList.remove("active");
    pushMail(user, { title: "Appeal submitted", body: "Appeal for " + (appealTarget.name || ""), type: "appeal_sent" });
    refreshMailDot();
    guildoraAlert("Appeal submitted.", "Appeal");
  };

  function refreshMailDot() {
    var n = unreadMailCount(user);
    var dot = document.getElementById("mail-dot");
    if (dot) dot.style.display = n ? "block" : "none";
  }
  function openMailbox() {
    var list = loadMailbox(user);
    var box = document.getElementById("mail-list");
    box.innerHTML = list.length
      ? list.map(function (m) {
          return '<div class="mail-item' + (m.read ? "" : " unread") + '" data-mid="' + m.id + '"><strong>' +
            (m.title || "Message") + '</strong><p class="text-muted" style="font-size:0.85rem;margin-top:0.25rem">' +
            (m.body || "") + "</p></div>";
        }).join("")
      : '<p class="text-muted">Mailbox empty.</p>';
    box.querySelectorAll("[data-mid]").forEach(function (el) {
      el.onclick = function () {
        markMailRead(user, el.getAttribute("data-mid"));
        refreshMailDot();
        openMailbox();
      };
    });
    document.getElementById("mail-overlay").classList.add("active");
  }
  document.getElementById("btn-mailbox").onclick = openMailbox;
  document.getElementById("mail-close").onclick = function () {
    document.getElementById("mail-overlay").classList.remove("active");
  };
  refreshMailDot();

  var draft = { mode: "pick", groupId: "", groupName: "", name: "" };
  var createStep = 0;

  function openCreate() {
    draft = { mode: "pick", groupId: "", groupName: "", name: "" };
    createStep = 0;
    document.getElementById("create-overlay").classList.add("active");
    renderCreate();
  }
  window.openCreate = openCreate;
  document.getElementById("btn-create-top").onclick = openCreate;
  document.getElementById("btn-create-empty").onclick = openCreate;

  function closeCreate() {
    document.getElementById("create-overlay").classList.remove("active");
  }

  function renderCreate() {
    var m = document.getElementById("create-modal");
    if (createStep === 0) {
      var claimable = claimableList();
      var pickHtml = "";
      if (claimable.length) {
        pickHtml = claimable.map(function (g) {
          var gid = String(g.groupId || "").replace(/\D/g, "");
          var gname = g.groupName || ("Group " + gid);
          var role = g.roleName || "Owner";
          var sel = draft.groupId === gid ? " selected" : "";
          return (
            '<button type="button" class="group-option' + sel + '" data-gid="' + gid + '" data-gname="' +
            String(gname).replace(/"/g, "") + '"><h3>' + gname + "</h3><p>" + role + " \u00b7 ID " + gid + "</p></button>"
          );
        }).join("");
      } else {
        pickHtml = '<p class="text-muted" style="font-size:0.85rem;margin:0.25rem 0 0.75rem">No owner/highest-rank groups loaded yet. Use <strong>Paste group ID</strong>.</p>';
      }

      m.innerHTML =
        "<h2>Create organization</h2>" +
        '<p class="text-muted" style="margin-bottom:0.65rem;font-size:0.85rem">' +
        ((typeof isPlatformAdmin === "function" && isPlatformAdmin(user))
          ? "Platform admin: you can link a group even if you do not own it."
          : "You must own the group or hold the highest rank.") + "</p>" +
        '<div class="create-tabs">' +
        '<button type="button" class="' + (draft.mode === "pick" ? "on" : "") + '" data-mode="pick">Pick group</button>' +
        '<button type="button" class="' + (draft.mode === "id" ? "on" : "") + '" data-mode="id">Paste group ID</button>' +
        "</div>" +
        '<div id="create-body"></div>' +
        '<div class="modal-actions" style="margin-top:0.85rem">' +
        '<button class="btn btn-ghost" type="button" id="c-cancel">Cancel</button>' +
        '<button class="btn btn-primary" type="button" id="c-next">Continue</button></div>';

      function paintBody() {
        var body = document.getElementById("create-body");
        if (draft.mode === "pick") {
          body.innerHTML = '<div class="plan-pick" style="max-height:240px;overflow:auto">' + pickHtml + "</div>";
          body.querySelectorAll("[data-gid]").forEach(function (btn) {
            btn.onclick = function () {
              draft.groupId = btn.getAttribute("data-gid");
              draft.groupName = btn.getAttribute("data-gname") || "";
              draft.name = draft.groupName;
              paintBody();
            };
          });
        } else {
          body.innerHTML =
            "<label>Roblox Group ID or link</label>" +
            '<input type="text" id="group-id" placeholder="12345678 or roblox.com/groups/..." value="' +
            (draft.groupId || "") + '">' +
            '<p class="text-muted" style="font-size:0.78rem;margin-top:0.4rem">We verify owner / highest rank when you create.</p>';
        }
      }
      paintBody();

      m.querySelectorAll("[data-mode]").forEach(function (btn) {
        btn.onclick = function () {
          draft.mode = btn.getAttribute("data-mode");
          renderCreate();
        };
      });
      document.getElementById("c-cancel").onclick = closeCreate;
      document.getElementById("c-next").onclick = function () {
        if (draft.mode === "id") {
          var inp = document.getElementById("group-id");
          draft.groupId = inp ? String(inp.value || "").replace(/\D/g, "") : "";
          draft.groupName = "";
        }
        if (!draft.groupId || draft.groupId.length < 5) {
          return guildoraAlert("Select a group or paste a valid Group ID.", "Create");
        }
        createStep = 1;
        renderCreate();
      };
      return;
    }

    if (createStep === 1) {
      m.innerHTML =
        "<h2>Name your organization</h2>" +
        '<p class="text-muted" style="margin-bottom:0.65rem;font-size:0.85rem">Group ' + draft.groupId +
        (draft.groupName ? " \u00b7 " + draft.groupName : "") + "</p>" +
        "<label>Organization name</label>" +
        '<input type="text" id="org-name" placeholder="My community" value="' +
        String(draft.name || "").replace(/"/g, "") + '">' +
        '<div class="modal-actions">' +
        '<button class="btn btn-ghost" type="button" id="c-back">Back</button>' +
        '<button class="btn btn-primary" type="button" id="c-next">Continue</button></div>';
      document.getElementById("c-back").onclick = function () { createStep = 0; renderCreate(); };
      document.getElementById("c-next").onclick = function () {
        draft.name = document.getElementById("org-name").value.trim();
        if (!draft.name) return guildoraAlert("Enter a name.", "Create");
        createStep = 2;
        renderCreate();
      };
      return;
    }

    var acct = acctPlan();
    var admin = typeof isPlatformAdmin === "function" && isPlatformAdmin(user);
    var plans =
      '<button type="button" class="plan-option" data-plan="Free"><h3>Free</h3><p>Up to 3 owned orgs</p></button>';
    if (acct === "Pro" || acct === "Guild+" || admin) {
      plans += '<button type="button" class="plan-option pro" data-plan="Pro"><h3>Pro</h3><p>Use your subscription \u00b7 up to 5 orgs</p></button>';
    } else {
      plans += '<button type="button" class="plan-option pro" data-plan="need-Pro"><h3>Pro</h3><p>Needs subscription \u00b7 Pricing</p></button>';
    }
    if (acct === "Guild+" || acct === "Ultimate" || admin) {
      plans += '<button type="button" class="plan-option guild" data-plan="Guild+"><h3>Guild+</h3><p>Use your subscription · up to 15 orgs</p></button>';
    } else {
      plans += '<button type="button" class="plan-option guild" data-plan="need-Guild+"><h3>Guild+</h3><p>Needs subscription · Pricing</p></button>';
    }
    if (acct === "Ultimate" || admin) {
      plans += '<button type="button" class="plan-option guild" data-plan="Ultimate"><h3>Guild Ultimate</h3><p>Gifted plan · YouTube bot · 30 orgs</p></button>';
    }

    m.innerHTML =
      "<h2>Choose a plan</h2>" +
      '<p class="text-muted" style="margin-bottom:0.65rem;font-size:0.85rem">Account plan: <strong>' + acct + "</strong></p>" +
      '<div class="plan-pick">' + plans + "</div>" +
      '<div class="modal-actions"><button class="btn btn-ghost" type="button" id="c-back">Back</button></div>';
    document.getElementById("c-back").onclick = function () { createStep = 1; renderCreate(); };
    m.querySelectorAll("[data-plan]").forEach(function (btn) {
      btn.onclick = async function () {
        var plan = btn.getAttribute("data-plan");
        if (plan.indexOf("need-") === 0) {
          location.href = "pricing.html";
          return;
        }
        try {
          btn.disabled = true;
          await ensureCreate();
          await createOrganization({ name: draft.name, groupId: draft.groupId, plan: plan });
          closeCreate();
          await renderOrgs();
          guildoraAlert("Organization created.", "Done");
        } catch (e) {
          btn.disabled = false;
          guildoraAlert(e.message || String(e), "Create failed");
        }
      };
    });
  }

  var st = document.getElementById("sync-status");
  if (typeof apiSyncOrgsFromServer === "function") {
    apiSyncOrgsFromServer(user)
      .then(function () { renderOrgs(); })
      .catch(function () {
        if (st) st.textContent = "Could not reach server \u2014 showing local data.";
        renderOrgs();
      });
  } else {
    renderOrgs();
  }
})();
