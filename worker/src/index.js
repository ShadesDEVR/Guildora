// Guildora Worker - rank-v3 Open Cloud fix
// Full source: deploy with npx wrangler deploy from worker/
const PLACEHOLDER_NOTE = "Loading full worker source...";
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/" || url.pathname === "") {
      return new Response(JSON.stringify({
        ok: true,
        service: "guildora-api",
        version: "rank-v3-pending",
        note: "Full worker code push in progress. Re-deploy after worker/src/index.js is complete."
      }), { headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
    }
    return new Response(JSON.stringify({ ok: false, error: "worker source incomplete on GitHub — wait for full push" }), { status: 503, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
  }
};
