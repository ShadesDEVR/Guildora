import { handleDiscordBot } from "../../discord-bot-api.js";

export async function onRequest(context) {
  const headers = {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "content-type"
  };
  if (context.request.method === "OPTIONS") return new Response(JSON.stringify({ ok: true }), { headers });
  if (context.request.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, error: "POST only" }), { status: 405, headers });
  }
  let body = {};
  try { body = await context.request.json(); } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: "Bad JSON" }), { status: 400, headers });
  }
  const out = await handleDiscordBot(body);
  return new Response(JSON.stringify(out.data), { status: out.status, headers });
}
