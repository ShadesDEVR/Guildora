export async function postCard(webhook, messageId, payload, imageB64, headers) {
  let png;
  try {
    const bin = atob(imageB64);
    png = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) png[i] = bin.charCodeAt(i);
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: "Bad session image" }), { status: 400, headers });
  }
  let endpoint = String(webhook || "").replace(/\/$/, "");
  const id = String(messageId || "").replace(/[^\d]/g, "");
  const method = id ? "PATCH" : "POST";
  endpoint += id ? "/messages/" + id : "?wait=true";
  const boundary = "----guildora" + Date.now();
  const head = `--${boundary}\r\nContent-Disposition: form-data; name="payload_json"\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(payload)}\r\n--${boundary}\r\nContent-Disposition: form-data; name="files[0]"; filename="session-card.png"\r\nContent-Type: image/png\r\n\r\n`;
  const tail = `\r\n--${boundary}--\r\n`;
  const enc = new TextEncoder();
  const body = new Blob([enc.encode(head), png, enc.encode(tail)]);
  const res = await fetch(endpoint, {
    method: method,
    headers: { "content-type": "multipart/form-data; boundary=" + boundary },
    body: body
  });
  const data = await res.json().catch(function () { return {}; });
  if (!res.ok) {
    return new Response(JSON.stringify({ ok: false, error: (data && data.message) || "Discord rejected the webhook" }), { status: 400, headers });
  }
  return new Response(JSON.stringify({ ok: true, id: (data && data.id) || id || "" }), { headers });
}

function bytesToB64(bytes) {
  let s = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(s);
}

export async function facesApi(url) {
  const headers = { "content-type": "application/json", "access-control-allow-origin": "*" };
  const names = String(url.searchParams.get("names") || "").split(",").map(function (n) {
    return n.trim().replace(/^@/, "").slice(0, 32);
  }).filter(Boolean).slice(0, 30);
  if (!names.length) return new Response(JSON.stringify({ shots: {} }), { headers });
  const found = await fetch("https://users.roblox.com/v1/usernames/users", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ usernames: names, excludeBannedUsers: false })
  });
  const data = await found.json().catch(function () { return {}; });
  const idToName = {};
  ((data && data.data) || []).forEach(function (u) {
    if (u && u.id) idToName[u.id] = String(u.requestedUsername || u.name || "").toLowerCase();
  });
  const ids = Object.keys(idToName);
  if (!ids.length) return new Response(JSON.stringify({ shots: {} }), { headers });
  const th = await fetch("https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=" + ids.join(",") + "&size=150x150&format=Png&isCircular=false");
  const tj = await th.json().catch(function () { return {}; });
  const shots = {};
  await Promise.all(((tj && tj.data) || []).map(async function (item) {
    const name = idToName[item.targetId];
    if (!name || !item.imageUrl) return;
    try {
      const img = await fetch(item.imageUrl);
      if (!img.ok) return;
      const bytes = new Uint8Array(await img.arrayBuffer());
      if (!bytes.length || bytes.length > 400000) return;
      shots[name] = "data:image/png;base64," + bytesToB64(bytes);
    } catch (e) {}
  }));
  return new Response(JSON.stringify({ shots: shots }), { headers });
}
