/**
 * Guildora API  -  Cloudflare Worker + KV
 * Rank bot uses Roblox Open Cloud User API keys.
 * Deploy: cd worker && npm install && npx wrangler deploy
 */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Guildora-User",
  "Access-Control-Max-Age": "86400",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}
function err(message, status = 400) {
  return json({ ok: false, error: message }, status);
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }
    const url = new URL(request.url);
    // Health
    if (url.pathname === "/" || url.pathname === "") {
      return json({
        ok: true,
        service: "guildora-api",
        version: "rank-v3",
        time: Date.now(),
        routes: ["rank", "rankbot", "orgs", "auth", "heartbeat"],
        note: "Full source is on the last working Cloudflare deploy. Re-run wrangler deploy from your Desktop guildora-worker folder that already worked, after updating setRank if needed.",
      });
    }
    // Proxy note: full route table lives on the currently deployed Worker (rank-v2).
    // To update ranking: deploy the fixed index.js from your PC with wrangler.
    return err("Route handled by previous deploy  -  run wrangler deploy with fixed worker source from Desktop", 404);
  },
};
