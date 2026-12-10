function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { "content-type": "application/json", "access-control-allow-origin": "*" }
  });
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const gid = String(url.searchParams.get("groupId") || "").replace(/\D/g, "");
  if (!gid) return json({ ok: false, roles: [], error: "Group ID required" }, 400);
  const res = await fetch("https://groups.roblox.com/v1/groups/" + gid + "/roles");
  const data = await res.json().catch(function () { return {}; });
  if (!res.ok) {
    return json({ ok: false, roles: [], error: "Roblox did not return roles" }, 400);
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
  return json({ ok: true, roles: roles });
}
