function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { "content-type": "application/json", "access-control-allow-origin": "*" }
  });
}
function bytesToB64(bytes) {
  let s = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(s);
}
export async function onRequest(context) {
  if (context.request.method === "OPTIONS") return json({ ok: true });
  const url = new URL(context.request.url);
  const names = String(url.searchParams.get("names") || "")
    .split(",").map(function (n) { return n.trim().replace(/^@/, "").slice(0, 32); })
    .filter(Boolean).slice(0, 30);
  if (!names.length) return json({ shots: {} });
  const found = await fetch("https://users.roblox.com/v1/usernames/users", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ usernames: names, excludeBannedUsers: false })
  });
  const data = await found.json().catch(function () { return {}; });
  const idToName = {};
  ((data && data.data) || []).forEach(function (u) {
    if (!u || !u.id) return;
    idToName[u.id] = String(u.requestedUsername || u.name || "").toLowerCase();
  });
  const ids = Object.keys(idToName);
  if (!ids.length) return json({ shots: {} });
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
  return json({ shots: shots });
}
