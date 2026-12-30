import { postCard, facesApi } from "./card-api.js";
import { handleDiscordBot } from "./discord-bot-api.js";
import { readLinkCode } from "./link-codec.js";
const RESERVED = {
  login: 1, menu: 1, orgs: 1, dashboard: 1, pricing: 1, creator: 1, terms: 1, privacy: 1,
  admin: 1, account: 1, staff: 1, index: 1, home: 1, join: 1, "platform-admin": 1, "user-settings": 1, bot: 1,
  guide: 1, about: 1
};

const PAGES = {
  pricing: "/pricing.html",
  login: "/login.html",
  orgs: "/orgs.html",
  terms: "/terms.html",
  privacy: "/privacy.html",
  admin: "/platform-admin.html",
  account: "/user-settings.html",
  join: "/join.html",
  bot: "/bot.html",
  guide: "/guide.html",
  about: "/about.html"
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
  manage: "/org-admin.html",
  logbook: "/org-logbook.html",
  easyhook: "/org-easyhook.html",
  youtube: "/org-easyhook.html",
  social: "/org-youtube.html",
  more: "/org-more.html"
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

async function discordHook(request) {
  const headers = {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "content-type",
    "access-control-allow-methods": "POST,OPTIONS"
  };
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, error: "POST only" }), { status: 405, headers });
  }
  let body = {};
  try { body = await request.json(); } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: "Bad JSON" }), { status: 400, headers });
  }
  const webhook = String(body.webhook || "").trim();
  if (!/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\/\d+\/[^/\s]+\/?$/.test(webhook)) {
    return new Response(JSON.stringify({ ok: false, error: "Paste a Discord webhook URL" }), { status: 400, headers });
  }
  if (body.delete) {
    const messageId = String(body.messageId || "").replace(/[^\d]/g, "");
    if (!messageId) {
      return new Response(JSON.stringify({ ok: false, error: "Missing message id" }), { status: 400, headers });
    }
    const del = await fetch(webhook.replace(/\/$/, "") + "/messages/" + messageId, { method: "DELETE" });
    if (!del.ok && del.status !== 204) {
      const data = await del.json().catch(function () { return {}; });
      return new Response(JSON.stringify({ ok: false, error: (data && data.message) || "Could not delete the Discord message" }), { status: 400, headers });
    }
    return new Response(JSON.stringify({ ok: true, deleted: true, id: messageId }), { headers });
  }
  const payload = body.payload && typeof body.payload === "object" ? body.payload : null;
  if (!payload || !Array.isArray(payload.embeds)) {
    return new Response(JSON.stringify({ ok: false, error: "Missing embed" }), { status: 400, headers });
  }
  const imageB64 = String(body.image || "").replace(/^data:image\/\w+;base64,/, "");
  if (imageB64) {
    if (payload.embeds[0]) payload.embeds[0].image = { url: "attachment://session-card.png" };
    payload.embeds = payload.embeds.slice(0, 1);
    payload.attachments = [{ id: 0, filename: "session-card.png" }];
    return postCard(webhook, body.messageId, payload, imageB64, headers);
  }
  const shots = {};
  const faces = Array.isArray(body.faces) ? body.faces.slice(0, 8) : [];
  const names = [];
  faces.forEach(function (f) {
    const name = String((f && f.username) || "").replace(/^@/, "").trim().slice(0, 32);
    if (name && !names.some(function (n) { return n.toLowerCase() === name.toLowerCase(); })) names.push(name);
  });
  await Promise.all(names.map(async function (name) {
    try {
      const found = await fetch("https://users.roblox.com/v1/usernames/users", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ usernames: [name], excludeBannedUsers: false })
      });
      const data = await found.json();
      const id = data && data.data && data.data[0] && data.data[0].id;
      if (!id) return;
      const th = await fetch("https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=" + id + "&size=150x150&format=Png&isCircular=false");
      const tj = await th.json();
      const img = tj && tj.data && tj.data[0] && tj.data[0].imageUrl;
      if (img) shots[name.toLowerCase()] = img;
    } catch (e) {}
  }));
  if (payload.embeds[0] && faces[0]) {
    const hostShot = shots[String(faces[0].username || "").replace(/^@/, "").toLowerCase()];
    if (hostShot && !payload.embeds[0].thumbnail) payload.embeds[0].thumbnail = { url: hostShot };
  }
  const staffEmbeds = [];
  faces.forEach(function (f) {
    const name = String(f.username || "").replace(/^@/, "").trim();
    if (!name) return;
    staffEmbeds.push({
      author: { name: (f.role || "Staff") + "  @" + name, icon_url: shots[name.toLowerCase()] || undefined },
      color: 0x111827
    });
  });
  if (staffEmbeds.length && payload.embeds.length) {
    const last = payload.embeds.pop();
    staffEmbeds.forEach(function (embed) {
      if (payload.embeds.length < 9) payload.embeds.push(embed);
    });
    payload.embeds.push(last);
  }
  if (payload.embeds.length > 10) payload.embeds = payload.embeds.slice(0, 10);
  let endpoint = webhook.replace(/\/$/, "");
  const messageId = String(body.messageId || "").replace(/[^\d]/g, "");
  const method = messageId ? "PATCH" : "POST";
  endpoint += messageId ? "/messages/" + messageId : "?wait=true";
  const res = await fetch(endpoint, {
    method: method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(function () { return {}; });
  if (!res.ok) {
    return new Response(JSON.stringify({ ok: false, error: (data && data.message) || "Discord rejected the webhook" }), { status: 400, headers });
  }
  return new Response(JSON.stringify({ ok: true, id: (data && data.id) || messageId || "" }), { headers });
}

async function groupRolesApi(url) {
  const headers = { "content-type": "application/json", "access-control-allow-origin": "*" };
  const gid = String(url.searchParams.get("groupId") || "").replace(/\D/g, "");
  if (!gid) return new Response(JSON.stringify({ ok: false, roles: [], error: "Group ID required" }), { status: 400, headers });
  const res = await fetch("https://groups.roblox.com/v1/groups/" + gid + "/roles");
  const data = await res.json().catch(function () { return {}; });
  if (!res.ok) {
    return new Response(JSON.stringify({ ok: false, roles: [], error: (data && data.errors && data.errors[0] && data.errors[0].message) || "Roblox did not return roles" }), { status: 400, headers });
  }
  const roles = ((data && data.roles) || []).map(function (r) {
    return { id: String(r.id || ""), name: String(r.name || ""), rank: r.rank != null ? Number(r.rank) : null };
  }).filter(function (r) { return r.name; });
  await Promise.all(roles.slice(0, 20).map(async function (role) {
    if (!role.id) return;
    try {
      const pres = await fetch("https://groups.roblox.com/v1/groups/" + gid + "/roles/" + role.id + "/permissions");
      if (!pres.ok) return;
      role.permissions = await pres.json();
    } catch (e) {}
  }));
  return new Response(JSON.stringify({ ok: true, roles: roles }), { headers });
}

async function groupMemberApi(url) {
  const headers = { "content-type": "application/json", "access-control-allow-origin": "*" };
  const username = String(url.searchParams.get("username") || "").replace(/^@/, "").trim();
  const gid = String(url.searchParams.get("groupId") || "").replace(/\D/g, "");
  if (!username || !gid) return new Response(JSON.stringify({ ok: false, inGroup: false, error: "username and groupId required" }), { status: 400, headers });
  const found = await fetch("https://users.roblox.com/v1/usernames/users", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ usernames: [username], excludeBannedUsers: false })
  });
  const named = await found.json().catch(function () { return {}; });
  const id = named && named.data && named.data[0] && named.data[0].id;
  if (!id) return new Response(JSON.stringify({ ok: false, inGroup: false, error: "Roblox user not found" }), { status: 404, headers });
  let cursor = "";
  let hit = null;
  for (let page = 0; page < 4 && !hit; page++) {
    let endpoint = "https://groups.roblox.com/v2/users/" + id + "/groups/roles?limit=100";
    if (cursor) endpoint += "&cursor=" + encodeURIComponent(cursor);
    const gres = await fetch(endpoint);
    const gdata = await gres.json().catch(function () { return {}; });
    const list = (gdata && gdata.data) || [];
    for (let i = 0; i < list.length; i++) {
      const g = list[i] && list[i].group;
      if (g && String(g.id) === gid) { hit = list[i]; break; }
    }
    cursor = (gdata && gdata.nextPageCursor) || "";
    if (!cursor) break;
  }
  if (!hit) return new Response(JSON.stringify({ ok: true, inGroup: false, userId: id }), { headers });
  const role = hit.role || {};
  return new Response(JSON.stringify({
    ok: true, inGroup: true, userId: id,
    role: { id: role.id || "", name: role.name || "", rank: role.rank != null ? Number(role.rank) : null }
  }), { headers });
}

async function oembedApi(url) {
  const headers = { "content-type": "application/json", "access-control-allow-origin": "*" };
  const target = String(url.searchParams.get("url") || "").trim();
  if (!/^https:\/\/(www\.|m\.)?(tiktok\.com|vm\.tiktok\.com|youtube\.com|youtu\.be|kick\.com)\//i.test(target)) {
    return new Response(JSON.stringify({ ok: false, error: "Paste a TikTok, YouTube, or Kick link" }), { status: 400, headers });
  }
  let endpoint = "https://www.tiktok.com/oembed?url=" + encodeURIComponent(target);
  if (/youtu\.?be/i.test(target)) endpoint = "https://www.youtube.com/oembed?url=" + encodeURIComponent(target) + "&format=json";
  if (/kick\.com/i.test(target)) {
    return new Response(JSON.stringify({ ok: true, title: target, author: "Kick", thumb: "", provider: "Kick" }), { headers });
  }
  const res = await fetch(endpoint, { headers: { "user-agent": "Guildora" } });
  const data = await res.json().catch(function () { return {}; });
  if (!res.ok) return new Response(JSON.stringify({ ok: false, error: "Could not read that link" }), { status: 400, headers });
  return new Response(JSON.stringify({
    ok: true,
    title: data.title || "",
    author: data.author_name || "",
    thumb: data.thumbnail_url || "",
    provider: data.provider_name || ""
  }), { headers });
}

async function botProxy(request, env, kind) {
  const headers = { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" };
  if (request.method === "OPTIONS") return new Response(JSON.stringify({ ok: true }), { headers });
  if (request.method !== "POST") return new Response(JSON.stringify({ ok: false, error: "POST only" }), { status: 405, headers });
  let body = {};
  try { body = await request.json(); } catch (e) { body = {}; }
  if (kind === "link") {
    const linked = await readLinkCode(body.code);
    if (linked) return new Response(JSON.stringify(linked), { headers });
    return new Response(JSON.stringify({ ok: false, error: "That code expired or does not match. Run /connect again." }), { status: 404, headers });
  }
  if (kind === "config") {
    return new Response(JSON.stringify({ ok: true }), { headers });
  }
  const base = String(env.BOT_HTTP_URL || "").replace(/\/$/, "");
  if (!base) {
    const action = String(body.action || "");
    if (action === "channels") {
      return new Response(JSON.stringify({ ok: false, error: "Showing the channels saved from /connect. Run /connect again to refresh them." }), { status: 200, headers });
    }
    return new Response(JSON.stringify({ ok: true, note: "Saved on this site. Run the matching command in Discord if a live change is still needed." }), { headers });
  }
  const action = String(body.action || "");
  const route = kind === "link" ? "/guildora/link"
    : kind === "config" ? "/guildora/config"
    : action === "channels" ? "/guildora/channels"
    : action === "apply" ? "/guildora/apply"
    : action === "alert" ? "/guildora/alert"
    : "/guildora/webhook";
  try {
    const live = await fetch(base + route, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + String(env.BOT_HTTP_SECRET || "")
      },
      body: JSON.stringify(body)
    });
    const text = await live.text();
    return new Response(text || "{}", { status: live.status, headers });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: "The Guildora bot did not answer." }), { status: 502, headers });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1] || "";
    if (parts[0] === "api" && parts[1] === "roblox") return robloxApi(request, url);
    if (parts[0] === "api" && parts[1] === "faces") return facesApi(url);
    if (parts[0] === "api" && parts[1] === "discord-bot") {
      if (request.method === "OPTIONS") {
        return new Response(JSON.stringify({ ok: true }), { headers: { "content-type": "application/json", "access-control-allow-origin": "*" } });
      }
      let botBody = {};
      try { botBody = await request.json(); } catch (e) { botBody = {}; }
      const botOut = await handleDiscordBot(botBody);
      return new Response(JSON.stringify(botOut.data), {
        status: botOut.status,
        headers: { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" }
      });
    }
    if (parts[0] === "api" && parts[1] === "discord") return discordHook(request);
    if (parts[0] === "api" && parts[1] === "discord-link") return botProxy(request, env, "link");
    if (parts[0] === "api" && parts[1] === "bot-config") return botProxy(request, env, "config");
    if (parts[0] === "api" && (parts[1] === "bot-action" || parts[1] === "bot-live")) return botProxy(request, env, "action");
    if (parts[0] === "api" && parts[1] === "group-roles") return groupRolesApi(url);
    if (parts[0] === "api" && parts[1] === "group-member") return groupMemberApi(url);
    if (parts[0] === "api" && parts[1] === "oembed") return oembedApi(url);
    if (parts[0] === "creator" || last === "creator.html") return Response.redirect(new URL("/", url), 301);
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
