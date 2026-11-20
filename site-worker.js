const RESERVED = {
  login: 1, menu: 1, orgs: 1, dashboard: 1, pricing: 1, creator: 1, terms: 1, privacy: 1,
  admin: 1, account: 1, staff: 1, index: 1, home: 1, "platform-admin": 1, "user-settings": 1
};

const PAGES = {
  pricing: "/pricing.html",
  creator: "/creator.html",
  login: "/login.html",
  orgs: "/orgs.html",
  terms: "/terms.html",
  privacy: "/privacy.html",
  admin: "/platform-admin.html",
  account: "/user-settings.html"
};

const TABS = {
  home: "/org-home.html",
  sessions: "/org-sessions.html",
  settings: "/org-settings.html",
  modcalls: "/org-modcalls.html",
  ranks: "/org-ranks.html",
  rules: "/org-rules.html",
  staff: "/org-users.html",
  lookup: "/org-lookup.html",
  wall: "/org-wall.html",
  activity: "/org-activity.html",
  leaderboard: "/org-leaderboard.html",
  servers: "/org-servers.html",
  appeals: "/org-appeals.html",
  history: "/org-history.html",
  notices: "/org-notices.html",
  profile: "/org-profile.html",
  quotas: "/org-quotas.html",
  badges: "/org-badges.html",
  plans: "/org-plans.html",
  alliances: "/org-alliances.html",
  sports: "/org-sports.html",
  manage: "/org-admin.html"
};

async function serve(env, request, filePath) {
  const headers = new Headers(request.headers);
  const fileUrl = new URL(request.url);
  fileUrl.pathname = filePath;
  let res = await env.ASSETS.fetch(new Request(fileUrl.toString(), { method: "GET", headers }));
  if (res.status >= 300 && res.status < 400) {
    const loc = res.headers.get("Location");
    if (loc) {
      const next = new URL(loc, request.url);
      if (next.pathname !== fileUrl.pathname) {
        const followed = await env.ASSETS.fetch(new Request(next.toString(), { method: "GET", headers }));
        if (followed.status === 200) res = followed;
      }
    }
  }
  const out = new Headers(res.headers);
  out.delete("Location");
  if (res.status !== 200) {
    return new Response(res.body, { status: res.status, headers: out });
  }
  return new Response(res.body, { status: 200, headers: out });
}

async function robloxApi(request, url) {
  const headers = { "content-type": "application/json", "access-control-allow-origin": "*" };
  if (request.method === "OPTIONS") {
    return new Response(null, { headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "GET,OPTIONS" } });
  }
  const name = url.searchParams.get("username") || "";
  const passId = String(url.searchParams.get("pass") || "").replace(/\D/g, "");
  let userId = String(url.searchParams.get("userId") || "").replace(/\D/g, "");
  if (!userId && name) {
    const found = await fetch("https://users.roblox.com/v1/usernames/users", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ usernames: [name], excludeBannedUsers: false })
    });
    const data = await found.json().catch(function () { return {}; });
    userId = data && data.data && data.data[0] ? String(data.data[0].id || "") : "";
  }
  if (!userId) return new Response(JSON.stringify({ ok: false, error: "Roblox user not found" }), { status: 404, headers });
  if (!passId) return new Response(JSON.stringify({ ok: true, userId }), { headers });
  const infoRes = await fetch("https://economy.roblox.com/v2/game-passes/" + passId + "/details");
  const pass = infoRes.ok ? await infoRes.json().catch(function () { return null; }) : null;
  const ownedRes = await fetch("https://inventory.roblox.com/v1/users/" + userId + "/items/GamePass/" + passId + "/is-owned");
  const text = await ownedRes.text();
  const owned = ownedRes.ok && text.replace(/\s/g, "") === "true";
  return new Response(JSON.stringify({ ok: true, userId, owned, pass, status: ownedRes.status }), { headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1] || "";
    if (parts[0] === "api" && parts[1] === "roblox") return robloxApi(request, url);
    if (!parts.length || (parts.length === 1 && (parts[0] === "home" || parts[0] === "index"))) {
      return serve(env, request, "/index.html");
    }
    if (last.includes(".")) return env.ASSETS.fetch(request);

    if (parts.length === 1 && parts[0] === "menu") return Response.redirect(new URL("/orgs", url), 301);
    if (parts.length === 1 && parts[0] === "dashboard") return Response.redirect(new URL("/orgs", url), 301);
    if (parts.length === 1 && parts[0] === "platform-admin") return Response.redirect(new URL("/admin", url), 301);
    if (parts.length === 1 && parts[0] === "user-settings") return Response.redirect(new URL("/account", url), 301);
    if (parts.length === 1 && PAGES[parts[0]]) return serve(env, request, PAGES[parts[0]]);

    if (parts[0] === "staff" && parts.length === 2 && !parts[1].includes(".")) {
      return serve(env, request, "/staff-hub.html");
    }
    if (!url.hostname.startsWith("staff.") && parts.length === 2 && !RESERVED[parts[0]] && TABS[parts[1]]) {
      return serve(env, request, TABS[parts[1]]);
    }
    if (url.hostname.startsWith("staff.") && parts.length === 1 && !RESERVED[parts[0]]) {
      return serve(env, request, "/staff-hub.html");
    }
    if (!url.hostname.startsWith("staff.") && parts.length === 1 && !RESERVED[parts[0]]) {
      return serve(env, request, "/org-home.html");
    }
    const missed = await env.ASSETS.fetch(request);
    if (missed.status === 404) {
      const page = await serve(env, request, "/404.html");
      const headers = new Headers(page.headers);
      return new Response(page.body, { status: 404, headers });
    }
    return missed;
  }
};
