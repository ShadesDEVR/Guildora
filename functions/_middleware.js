export async function onRequest(context) {
  const url = new URL(context.request.url);
  const host = url.hostname || "";
  const parts = url.pathname.split("/").filter(Boolean);
  const last = parts[parts.length - 1] || "";
  const reserved = {
    login: 1, menu: 1, pricing: 1, terms: 1, privacy: 1,
    admin: 1, account: 1, staff: 1, index: 1
  };

  // Real files (css, js, png, html) must never be rewritten.
  if (!last || last.includes(".")) return context.next();

  if (host.startsWith("staff.") && parts.length === 1 && !reserved[last]) {
    const rewritten = new URL(context.request.url);
    rewritten.pathname = "/staff-hub.html";
    return context.env.ASSETS.fetch(new Request(rewritten.toString(), context.request));
  }

  // /aquaspringslake → org home. Only a single segment, no file extension.
  if (!host.startsWith("staff.") && parts.length === 1 && !reserved[last]) {
    const rewritten = new URL(context.request.url);
    rewritten.pathname = "/org-home.html";
    return context.env.ASSETS.fetch(new Request(rewritten.toString(), context.request));
  }

  const orgTabs = {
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
    manage: "/org-admin.html"
  };

  if (!host.startsWith("staff.") && parts.length === 2 && !reserved[parts[0]] && orgTabs[parts[1]]) {
    const rewritten = new URL(context.request.url);
    rewritten.pathname = orgTabs[parts[1]];
    return context.env.ASSETS.fetch(new Request(rewritten.toString(), context.request));
  }

  if (parts[0] === "staff" && parts.length === 2 && !parts[1].includes(".")) {
    const rewritten = new URL(context.request.url);
    rewritten.pathname = "/staff-hub.html";
    return context.env.ASSETS.fetch(new Request(rewritten.toString(), context.request));
  }

  return context.next();
}