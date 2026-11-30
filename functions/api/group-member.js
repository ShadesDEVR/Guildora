function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { "content-type": "application/json", "access-control-allow-origin": "*" }
  });
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const username = String(url.searchParams.get("username") || "").replace(/^@/, "").trim();
  const gid = String(url.searchParams.get("groupId") || "").replace(/\D/g, "");
  if (!username || !gid) return json({ ok: false, inGroup: false, error: "username and groupId required" }, 400);
  const found = await fetch("https://users.roblox.com/v1/usernames/users", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ usernames: [username], excludeBannedUsers: false })
  });
  const named = await found.json().catch(function () { return {}; });
  const id = named && named.data && named.data[0] && named.data[0].id;
  if (!id) return json({ ok: false, inGroup: false, error: "Roblox user not found" }, 404);
  var cursor = "";
  var hit = null;
  for (var page = 0; page < 4 && !hit; page++) {
    var endpoint = "https://groups.roblox.com/v2/users/" + id + "/groups/roles?limit=100";
    if (cursor) endpoint += "&cursor=" + encodeURIComponent(cursor);
    var gres = await fetch(endpoint);
    var gdata = await gres.json().catch(function () { return {}; });
    var list = (gdata && gdata.data) || [];
    for (var i = 0; i < list.length; i++) {
      var g = list[i] && list[i].group;
      if (g && String(g.id) === gid) { hit = list[i]; break; }
    }
    cursor = (gdata && gdata.nextPageCursor) || "";
    if (!cursor) break;
  }
  if (!hit) return json({ ok: true, inGroup: false, userId: id });
  var role = hit.role || {};
  return json({
    ok: true,
    inGroup: true,
    userId: id,
    role: { id: role.id || "", name: role.name || "", rank: role.rank != null ? Number(role.rank) : null }
  });
}
