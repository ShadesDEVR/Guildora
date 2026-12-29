export async function onRequest(context) {
  const url = new URL(context.request.url);
  const host = url.hostname || "";
  const parts = url.pathname.split("/").filter(Boolean);
  const last = parts[parts.length - 1] || "";
  const reserved = {
    login: 1, menu: 1, orgs: 1, dashboard: 1, pricing: 1, creator: 1, terms: 1, privacy: 1,
    admin: 1, account: 1, staff: 1, index: 1, join: 1, bot: 1,
    "platform-admin": 1, "user-settings": 1
  };

  if (last === "creator" || last === "creator.html") {
    return Response.redirect(new URL("/", url), 301);
  }
  if (!last || last.includes(".")) return context.next();

  async function serveHtml(filePath) {
    const headers = new Headers(context.request.headers);
    const htmlUrl = new URL(context.request.url);
    htmlUrl.pathname = filePath;
    let res = await context.env.ASSETS.fetch(new Request(htmlUrl.toString(), { method: "GET", headers }));
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("Location");
      if (loc) {
        const next = new URL(loc, context.request.url);
        if (next.pathname !== url.pathname) {
          res = await context.env.ASSETS.fetch(new Request(next.toString(), { method: "GET", headers }));
        }
      }
    }
    const out = new Headers(res.headers);
    out.delete("Location");
    const status = res.status >= 300 && res.status < 400 ? 200 : res.status;
    return new Response(res.body, { status, headers: out });
  }

  if (parts.length === 1 && last === "menu") {
    return Response.redirect(new URL("/orgs", url), 301);
  }
  if (parts.length === 1 && (last === "dashboard" || last === "platform-admin" || last === "user-settings")) {
    const dest = last === "dashboard" ? "/orgs" : last === "platform-admin" ? "/admin" : "/account";
    return Response.redirect(new URL(dest, url), 301);
  }

  const bareFiles = {
    "org-home": "/org-home.html",
    "org-sessions": "/org-sessions.html",
    "org-settings": "/org-settings.html",
    "org-modcalls": "/org-modcalls.html",
    "org-ranks": "/org-ranks.html",
    "org-rules": "/org-rules.html",
    "org-users": "/org-users.html",
    "org-lookup": "/org-lookup.html",
    "org-wall": "/org-wall.html",
    "org-activity": "/org-activity.html",
    "org-leaderboard": "/org-leaderboard.html",
    "org-servers": "/org-servers.html",
    "org-appeals": "/org-appeals.html",
    "org-history": "/org-history.html",
    "org-notices": "/org-notices.html",
    "org-profile": "/org-profile.html",
    "org-quotas": "/org-quotas.html",
    "org-badges": "/org-badges.html",
    "org-plans": "/org-plans.html",
    "org-alliances": "/org-alliances.html",
    "org-admin": "/org-admin.html",
    "staff-hub": "/staff-hub.html",
    "account": "/user-settings.html",
    "pricing": "/pricing.html",
    "login": "/login.html",
    "terms": "/terms.html",
    "privacy": "/privacy.html",
    "admin": "/platform-admin.html",
    "orgs": "/orgs.html",
    "join": "/join.html",
    "bot": "/bot.html",
    "org-more": "/org-more.html"
  };

  if (parts.length === 1 && bareFiles[last]) return serveHtml(bareFiles[last]);

  if (host.startsWith("staff.") && parts.length === 1 && !reserved[last]) {
    return serveHtml("/staff-hub.html");
  }

  if (!host.startsWith("staff.") && parts.length === 1 && !reserved[last]) {
    return serveHtml("/org-home.html");
  }

  const orgTabs = {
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
    manage: "/org-admin.html",
    logbook: "/org-logbook.html",
    easyhook: "/org-easyhook.html",
    youtube: "/org-easyhook.html",
    social: "/org-youtube.html",
    more: "/org-more.html"
  };

  if (!host.startsWith("staff.") && parts.length === 2 && !reserved[parts[0]] && orgTabs[parts[1]]) {
    return serveHtml(orgTabs[parts[1]]);
  }

  if (parts[0] === "staff" && parts.length === 2 && !parts[1].includes(".")) {
    return serveHtml("/staff-hub.html");
  }

  return context.next();
}
