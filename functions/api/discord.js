import { postCard } from "../../card-api.js";

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "content-type"
    }
  });
}

async function headshots(faces) {
  const shots = {};
  const names = [];
  (faces || []).forEach(function (f) {
    const name = String((f && f.username) || "").replace(/^@/, "").trim().slice(0, 32);
    if (!name || names.some(function (n) { return n.toLowerCase() === name.toLowerCase(); })) return;
    names.push(name);
  });
  await Promise.all(names.slice(0, 8).map(async function (name) {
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
  return shots;
}

export async function onRequest(context) {
  if (context.request.method === "OPTIONS") return json({ ok: true });
  if (context.request.method !== "POST") return json({ ok: false, error: "POST only" }, 405);
  let body = {};
  try { body = await context.request.json(); } catch (e) { return json({ ok: false, error: "Bad JSON" }, 400); }
  const webhook = String(body.webhook || "").trim();
  if (!/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\/\d+\/[^/\s]+\/?$/.test(webhook)) {
    return json({ ok: false, error: "Paste a Discord webhook URL" }, 400);
  }
  if (body.delete) {
    const messageId = String(body.messageId || "").replace(/[^\d]/g, "");
    if (!messageId) return json({ ok: false, error: "Missing message id" }, 400);
    const del = await fetch(webhook.replace(/\/$/, "") + "/messages/" + messageId, { method: "DELETE" });
    if (!del.ok && del.status !== 204) {
      const data = await del.json().catch(function () { return {}; });
      return json({ ok: false, error: (data && data.message) || "Could not delete the Discord message" }, 400);
    }
    return json({ ok: true, deleted: true, id: messageId });
  }
  const payload = body.payload && typeof body.payload === "object" ? body.payload : null;
  if (!payload || !Array.isArray(payload.embeds)) return json({ ok: false, error: "Missing embed" }, 400);
  const imageB64 = String(body.image || "").replace(/^data:image\/\w+;base64,/, "");
  if (imageB64) {
    if (payload.embeds[0]) payload.embeds[0].image = { url: "attachment://session-card.png" };
    payload.embeds = payload.embeds.slice(0, 1);
    payload.attachments = [{ id: 0, filename: "session-card.png" }];
    return postCard(webhook, body.messageId, payload, imageB64, {
      "content-type": "application/json",
      "access-control-allow-origin": "*"
    });
  }
  const shots = await headshots(body.faces);
  const faces = Array.isArray(body.faces) ? body.faces.slice(0, 8) : [];
  if (payload.embeds[0] && faces[0]) {
    const hostShot = shots[String(faces[0].username || "").replace(/^@/, "").toLowerCase()];
    if (hostShot && !payload.embeds[0].thumbnail) payload.embeds[0].thumbnail = { url: hostShot };
  }
  const staffEmbeds = [];
  faces.forEach(function (f) {
    const name = String(f.username || "").replace(/^@/, "").trim();
    if (!name) return;
    staffEmbeds.push({
      author: {
        name: (f.role || "Staff") + "  @" + name,
        icon_url: shots[name.toLowerCase()] || undefined
      },
      color: 0x111827
    });
  });
  if (staffEmbeds.length && payload.embeds.length) {
    const last = payload.embeds.pop();
    staffEmbeds.forEach(function (e) {
      if (payload.embeds.length < 9) payload.embeds.push(e);
    });
    payload.embeds.push(last);
  }
  if (payload.embeds.length > 10) payload.embeds = payload.embeds.slice(0, 10);
  let endpoint = webhook.replace(/\/$/, "");
  const messageId = String(body.messageId || "").replace(/[^\d]/g, "");
  const method = messageId ? "PATCH" : "POST";
  if (messageId) endpoint += "/messages/" + messageId;
  else endpoint += "?wait=true";
  const res = await fetch(endpoint, {
    method: method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(function () { return {}; });
  if (!res.ok) return json({ ok: false, error: (data && data.message) || "Discord rejected the webhook" }, 400);
  return json({ ok: true, id: (data && data.id) || messageId || "" });
}
