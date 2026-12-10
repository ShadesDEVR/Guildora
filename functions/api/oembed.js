function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { "content-type": "application/json", "access-control-allow-origin": "*" }
  });
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const target = String(url.searchParams.get("url") || "").trim();
  if (!/^https:\/\/(www\.|m\.)?(tiktok\.com|vm\.tiktok\.com|youtube\.com|youtu\.be|kick\.com)\//i.test(target)) {
    return json({ ok: false, error: "Paste a TikTok, YouTube, or Kick link" }, 400);
  }
  if (/kick\.com/i.test(target)) return json({ ok: true, title: target, author: "Kick", thumb: "", provider: "Kick" });
  let endpoint = "https://www.tiktok.com/oembed?url=" + encodeURIComponent(target);
  if (/youtu\.?be/i.test(target)) endpoint = "https://www.youtube.com/oembed?url=" + encodeURIComponent(target) + "&format=json";
  const res = await fetch(endpoint, { headers: { "user-agent": "Guildora" } });
  const data = await res.json().catch(function () { return {}; });
  if (!res.ok) return json({ ok: false, error: "Could not read that link" }, 400);
  return json({
    ok: true,
    title: data.title || "",
    author: data.author_name || "",
    thumb: data.thumbnail_url || "",
    provider: data.provider_name || ""
  });
}
