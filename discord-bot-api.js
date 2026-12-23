const API = "https://discord.com/api/v10";

function cleanToken(token) {
  const t = String(token || "").trim();
  if (t.length < 50 || t.length > 200 || /\s/.test(t) || /https?:/i.test(t)) return "";
  return t;
}

function id(value) {
  return String(value || "").replace(/\D/g, "");
}

async function discord(token, method, path, body, reason) {
  const headers = { authorization: "Bot " + token, "content-type": "application/json" };
  if (reason) headers["x-audit-log-reason"] = encodeURIComponent(String(reason).slice(0, 400));
  const res = await fetch(API + path, {
    method: method,
    headers: headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(function () { return {}; });
  return { ok: res.ok, status: res.status, data: data || {} };
}

async function findUser(token, guildId, userId, username) {
  const known = id(userId);
  if (known) return known;
  const query = String(username || "").replace(/^@/, "").trim().slice(0, 32);
  if (!query) return "";
  const found = await discord(token, "GET", "/guilds/" + guildId + "/members/search?query=" + encodeURIComponent(query) + "&limit=5");
  const rows = Array.isArray(found.data) ? found.data : [];
  const exact = rows.find(function (row) {
    const name = row && row.user && (row.user.username || row.user.global_name) || "";
    return String(name).toLowerCase() === query.toLowerCase();
  });
  const pick = exact || rows[0];
  return pick && pick.user && pick.user.id ? String(pick.user.id) : "";
}

export async function handleDiscordBot(body) {
  body = body || {};
  const token = cleanToken(body.token);
  if (!token) return { status: 400, data: { ok: false, error: "Paste the bot token from the Discord developer portal." } };
  const action = String(body.action || "test");

  if (action === "test") {
    const me = await discord(token, "GET", "/users/@me");
    if (!me.ok) return { status: 400, data: { ok: false, error: "Discord rejected that token. Use the bot token, not the client secret." } };
    const gid = id(body.guildId);
    let guild = "";
    if (gid) {
      const g = await discord(token, "GET", "/guilds/" + gid);
      if (!g.ok) {
        return { status: 400, data: { ok: false, error: "Bot is online as " + (me.data.username || "the bot") + ", but it is not in that server yet.", bot: me.data.username || "", id: me.data.id || "" } };
      }
      guild = g.data.name || "";
    }
    return { status: 200, data: { ok: true, bot: me.data.username || "", id: me.data.id || "", guild: guild } };
  }

  if (action === "webhook") {
    const channelId = id(body.channelId);
    const name = String(body.name || "Guildora session").replace(/[\r\n]/g, " ").trim().slice(0, 80) || "Guildora session";
    if (!channelId) return { status: 400, data: { ok: false, error: "Paste the session channel ID." } };
    const made = await discord(token, "POST", "/channels/" + channelId + "/webhooks", { name: name });
    if (!made.ok || !made.data.token) {
      return { status: 400, data: { ok: false, error: (made.data && made.data.message) || "Could not create the webhook. Give the bot Manage Webhooks in that channel." } };
    }
    return {
      status: 200,
      data: {
        ok: true,
        id: made.data.id,
        name: made.data.name || name,
        url: "https://discord.com/api/webhooks/" + made.data.id + "/" + made.data.token
      }
    };
  }

  if (action === "alert") {
    const channelId = id(body.channelId);
    if (!channelId) return { status: 400, data: { ok: false, error: "Paste the alert channel ID." } };
    const embed = body.embed && typeof body.embed === "object" ? body.embed : {
      title: "Guildora",
      description: String(body.text || "Guildora alert").slice(0, 1800),
      color: 0xef4444
    };
    embed.title = String(embed.title || "Guildora").slice(0, 250);
    embed.description = String(embed.description || "").slice(0, 4000);
    const sent = await discord(token, "POST", "/channels/" + channelId + "/messages", { embeds: [embed] });
    if (!sent.ok) return { status: 400, data: { ok: false, error: (sent.data && sent.data.message) || "Could not send the alert." } };
    return { status: 200, data: { ok: true, id: sent.data.id || "" } };
  }

  if (action === "moderate") {
    const gid = id(body.guildId);
    const kind = String(body.kind || "");
    if (!gid) return { status: 400, data: { ok: false, error: "Paste the Discord server ID." } };
    const userId = await findUser(token, gid, body.userId, body.username);
    if (!userId) return { status: 400, data: { ok: false, error: "That person is not in the Discord server." } };
    const reason = String(body.reason || "Guildora moderation").slice(0, 400);
    let result;
    if (kind === "ban") result = await discord(token, "PUT", "/guilds/" + gid + "/bans/" + userId, { delete_message_seconds: 0 }, reason);
    else if (kind === "unban") result = await discord(token, "DELETE", "/guilds/" + gid + "/bans/" + userId, null, reason);
    else if (kind === "kick") result = await discord(token, "DELETE", "/guilds/" + gid + "/members/" + userId, null, reason);
    else if (kind === "timeout") {
      const minutes = Math.max(1, Math.min(40320, Number(body.minutes) || 10));
      const until = new Date(Date.now() + minutes * 60000).toISOString();
      result = await discord(token, "PATCH", "/guilds/" + gid + "/members/" + userId, { communication_disabled_until: until }, reason);
    } else if (kind === "clear") {
      result = await discord(token, "PATCH", "/guilds/" + gid + "/members/" + userId, { communication_disabled_until: null }, reason);
    } else return { status: 400, data: { ok: false, error: "Unknown moderation action." } };
    if (!result.ok && result.status !== 204) {
      return { status: 400, data: { ok: false, error: (result.data && result.data.message) || "Discord refused that action. Check the bot role is above the member." } };
    }
    return { status: 200, data: { ok: true, userId: userId, kind: kind } };
  }

  return { status: 400, data: { ok: false, error: "Unknown bot action." } };
}
