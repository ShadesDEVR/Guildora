/* Dashboard boost: claimable group picker + create flow */
(function () {
  function whenReady(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  function getClaimable() {
    try {
      if (typeof getClaimableGroups === "function") return getClaimableGroups() || [];
      return JSON.parse(localStorage.getItem("guildora_claimable_groups") || "[]");
    } catch (e) {
      return [];
    }
  }

  function getAcctPlan() {
    try {
      var u = getUser();
      if (typeof getAccountPlan === "function") {
        var a = getAccountPlan(u);
        if (a && a.active && a.plan) return a.plan;
      }
    } catch (e) {}
    return "Free";
  }

  whenReady(function () {
    if (typeof getUser !== "function" || !getUser()) return;
    var user = getUser();
    var draft = { groupId: "", groupName: "", name: "" };

    // Override create modal: pick group (highest rank) -> name -> plan
    window.openCreate = function openCreate() {
      draft = { groupId: "", groupName: "", name: "" };
      var ov = document.getElementById("create-overlay");
      if (ov) ov.classList.add("active");
      renderCreateFlow(0);
    };

    function closeCreate() {
      var ov = document.getElementById("create-overlay");
      if (ov) ov.classList.remove("active");
    }

    function renderCreateFlow(step) {
      var m = document.getElementById("create-modal");
      if (!m) return;

      if (step === 0) {
        var claimable = getClaimable();
        // Fallback: high-rank from detailed list if claimable empty
        if (!claimable.length) {
          try {
            var detailed = JSON.parse(localStorage.getItem("guildora_my_groups") || "[]");
            claimable = (detailed || []).filter(function (g) {
              if (typeof isPlatformAdmin === "function" && isPlatformAdmin(user)) return true;
              return g.highRank || (g.rank != null && Number(g.rank) >= 255) || /owner/i.test(g.roleName || "");
            });
          } catch (e) {}
        }
        // Exclude groups that already have an org
        var taken = {};
        try {
          orgsForUser(user).forEach(function (o) {
            var g = String(o.groupId || "").replace(/\D/g, "");
            if (g) taken[g] = true;
          });
        } catch (e) {}
        claimable = claimable.filter(function (g) {
          return !taken[String(g.groupId || "").replace(/\D/g, "")];
        });

        var listHtml;
        if (!claimable.length) {
          listHtml =
            '<p class="text-muted" style="font-size:0.88rem;line-height:1.5;margin:0.5rem 0 1rem">' +
            ((typeof isPlatformAdmin === "function" && isPlatformAdmin(user))
              ? "Platform admin: pick any group, even if you are not the owner."
              : "No groups found where you are <strong>owner / highest rank</strong>. Sign in with the Roblox account that owns the group, then try again.") +
            "</p>";
        } else {
          listHtml =
            '<div class="plan-pick" style="max-height:280px;overflow:auto;margin-bottom:0.75rem">' +
            claimable
              .map(function (g) {
                var gid = String(g.groupId || "").replace(/\D/g, "");
                var gname = g.groupName || "Group " + gid;
                var role = g.roleName || "Owner";
                return (
                  '<button type="button" class="plan-option" data-gid="' +
                  gid +
                  '" data-gname="' +
                  String(gname).replace(/"/g, "") +
                  '">' +
                  "<h3>" +
                  gname +
                  "</h3>" +
                  "<p>" +
                  role +
                  " \u00b7 ID " +
                  gid +
                  "</p></button>"
                );
              })
              .join("") +
            "</div>";
        }

        m.innerHTML =
          "<h2>Create organization</h2>" +
          '<p class="text-muted" style="margin-bottom:0.75rem;font-size:0.88rem">' +
          ((typeof isPlatformAdmin === "function" && isPlatformAdmin(user))
            ? "Platform admin: you can link a group you do not own."
            : "Pick a Roblox group where you are the <strong>owner or highest rank</strong>.") +
          "</p>" +
          listHtml +
          '<div class="modal-actions"><button class="btn btn-ghost" type="button" id="c-cancel">Cancel</button></div>';

        document.getElementById("c-cancel").onclick = closeCreate;
        m.querySelectorAll("[data-gid]").forEach(function (btn) {
          btn.onclick = function () {
            draft.groupId = btn.getAttribute("data-gid");
            draft.groupName = btn.getAttribute("data-gname") || "";
            draft.name = draft.groupName;
            renderCreateFlow(1);
          };
        });
        return;
      }

      if (step === 1) {
        m.innerHTML =
          "<h2>Name your organization</h2>" +
          '<p class="text-muted" style="margin-bottom:0.75rem;font-size:0.88rem">Group ID ' +
          draft.groupId +
          (draft.groupName ? " \u00b7 " + draft.groupName : "") +
          "</p>" +
          "<label>Organization name</label>" +
          '<input type="text" id="org-name" placeholder="My community" value="' +
          String(draft.name || "").replace(/"/g, "") +
          '">' +
          '<div class="modal-actions">' +
          '<button class="btn btn-ghost" type="button" id="c-back">Back</button>' +
          '<button class="btn btn-primary" type="button" id="c-next">Continue</button></div>';
        document.getElementById("c-back").onclick = function () {
          renderCreateFlow(0);
        };
        document.getElementById("c-next").onclick = function () {
          draft.name = document.getElementById("org-name").value.trim();
          if (!draft.name) return guildoraAlert("Enter an organization name.", "Create");
          renderCreateFlow(2);
        };
        return;
      }

      // step 2: plan / subscription
      var acct = getAcctPlan();
      var plans =
        '<button type="button" class="plan-option" data-plan="Free"><h3>Free</h3><p>Up to 3 owned orgs</p></button>';
      if (acct === "Pro" || acct === "Guild+" || (typeof isPlatformAdmin === "function" && isPlatformAdmin(user))) {
        plans +=
          '<button type="button" class="plan-option pro" data-plan="Pro"><h3>Pro</h3><p>Use your Pro subscription \u00b7 up to 5 orgs</p></button>';
      } else {
        plans +=
          '<button type="button" class="plan-option pro" data-plan="Pro" style="opacity:0.55"><h3>Pro</h3><p>Requires Pro subscription \u00b7 <a href="pricing.html" style="color:#93c5fd">Pricing</a></p></button>';
      }
      if (acct === "Ultimate" || (typeof isPlatformAdmin === "function" && isPlatformAdmin(user))) {
        plans +=
          '<button type="button" class="plan-option guild" data-plan="Ultimate"><h3>Guild Ultimate</h3><p>Admin gift only · Guild AI, staff hub, 30 orgs</p></button>';
      }
      if (acct === "Guild+" || acct === "Ultimate" || (typeof isPlatformAdmin === "function" && isPlatformAdmin(user))) {
        plans +=
          '<button type="button" class="plan-option guild" data-plan="Guild+"><h3>Guild+</h3><p>Use your Guild+ subscription \u00b7 up to 15 orgs</p></button>';
      } else {
        plans +=
          '<button type="button" class="plan-option guild" data-plan="Guild+" style="opacity:0.55"><h3>Guild+</h3><p>Requires Guild+ \u00b7 <a href="pricing.html" style="color:#93c5fd">Pricing</a></p></button>';
      }

      m.innerHTML =
        "<h2>Choose a plan</h2>" +
        '<p class="text-muted" style="margin-bottom:0.75rem;font-size:0.85rem">Your account plan: <strong>' +
        acct +
        "</strong>. Paid plans only apply if you already subscribed.</p>" +
        '<div class="plan-pick">' +
        plans +
        "</div>" +
        '<div class="modal-actions"><button class="btn btn-ghost" type="button" id="c-back">Back</button></div>';

      document.getElementById("c-back").onclick = function () {
        renderCreateFlow(1);
      };
      m.querySelectorAll("[data-plan]").forEach(function (btn) {
        btn.onclick = async function () {
          var plan = btn.getAttribute("data-plan");
          if (plan === "Pro" && acct !== "Pro" && acct !== "Guild+" && acct !== "Ultimate" && !(typeof isPlatformAdmin === "function" && isPlatformAdmin(user))) {
            location.href = "pricing.html";
            return;
          }
          if (plan === "Guild+" && acct !== "Guild+" && acct !== "Ultimate" && !(typeof isPlatformAdmin === "function" && isPlatformAdmin(user))) {
            location.href = "pricing.html";
            return;
          }
          if (plan === "Ultimate" && acct !== "Ultimate" && !(typeof isPlatformAdmin === "function" && isPlatformAdmin(user))) {
            return guildoraAlert("Guild Ultimate is only given by a platform admin.", "Create");
          }
          try {
            btn.disabled = true;
            if (typeof createOrganization !== "function") throw new Error("Create not available");
            await createOrganization({
              name: draft.name,
              groupId: draft.groupId,
              plan: plan,
            });
            closeCreate();
            if (typeof renderOrgs === "function") await renderOrgs();
            if (typeof renderRobloxGroups === "function") renderRobloxGroups();
            guildoraAlert("Organization created.", "Done");
          } catch (e) {
            btn.disabled = false;
            guildoraAlert(e.message || String(e), "Create failed");
          }
        };
      });
    }

    // Groups list: only Open for linked orgs (create goes through the button flow)
    window.renderRobloxGroups = function renderRobloxGroups() {
      var section = document.getElementById("groups-section");
      if (!section) {
        var main = document.querySelector("main.main");
        if (!main) return;
        section = document.createElement("div");
        section.id = "groups-section";
        section.style.cssText = "display:none;margin-top:1.75rem";
        section.innerHTML =
          '<h2 style="font-size:1.05rem;font-weight:650;margin-bottom:0.35rem">Your Roblox groups</h2>' +
          '<p class="text-muted" style="font-size:0.82rem;margin-bottom:0.85rem">For reference. Use <strong>Create organization</strong> to link a group you own or hold highest rank in.</p>' +
          '<div id="groups-list"></div>';
        main.appendChild(section);
      }
      var box = document.getElementById("groups-list");
      if (!box) return;
      var ids = [];
      try {
        ids = (getMyGroupIds() || []).map(String).filter(Boolean);
      } catch (e) {}
      if (!ids.length) {
        section.style.display = "none";
        return;
      }
      section.style.display = "block";
      var orgGids = {};
      try {
        orgsForUser(user).forEach(function (o) {
          var g = String(o.groupId || "").replace(/\D/g, "");
          if (g) orgGids[g] = o;
        });
      } catch (e) {}
      var claimIds = {};
      getClaimable().forEach(function (g) {
        claimIds[String(g.groupId || "").replace(/\D/g, "")] = true;
      });
      box.innerHTML = ids
        .slice(0, 30)
        .map(function (gid) {
          var linked = orgGids[gid];
          var can = claimIds[gid];
          var right = linked
            ? '<button type="button" class="btn btn-ghost" style="padding:0.35rem 0.75rem;font-size:0.8rem" data-open="' +
              linked.id +
              '">Open</button>'
            : can
            ? '<span class="chip" style="cursor:default">Can create</span>'
            : '<span class="text-muted" style="font-size:0.75rem">Member</span>';
          return (
            '<div class="org-card" style="cursor:default;justify-content:space-between">' +
            '<div style="min-width:0"><div style="font-weight:650">Group ' +
            gid +
            (linked ? " \u00b7 linked" : can ? " \u00b7 highest rank" : "") +
            "</div>" +
            '<div class="text-muted" style="font-size:0.78rem;margin-top:0.2rem">' +
            (linked ? linked.name || "Organization" : "Not linked on Guildora") +
            "</div></div>" +
            right +
            "</div>"
          );
        })
        .join("");
      box.querySelectorAll("[data-open]").forEach(function (btn) {
        btn.onclick = function () {
          if (typeof openOrg === "function") openOrg(btn.getAttribute("data-open"));
        };
      });
    };

    // Re-bind create buttons
    ["btn-create-top", "btn-create-empty"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.onclick = function () {
        openCreate();
      };
    });

    if (typeof apiSyncOrgsFromServer === "function") {
      apiSyncOrgsFromServer(user)
        .then(function () {
          try {
            if (typeof renderOrgs === "function") renderOrgs();
          } catch (e) {}
          try {
            renderRobloxGroups();
          } catch (e) {}
        })
        .catch(function () {
          try {
            renderRobloxGroups();
          } catch (e) {}
        });
    } else {
      setTimeout(function () {
        try {
          renderRobloxGroups();
        } catch (e) {}
      }, 500);
    }
  });
})();
