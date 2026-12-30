const PUBLIC_SPKI = "MCowBQYDK2VwAyEAYUk30FiQSc3svFVVHDKWpwtfZwyyZEpd8RfNlcm2AFo=";

function bytesFromB64(value) {
  const text = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  const pad = text.length % 4 === 0 ? "" : "=".repeat(4 - (text.length % 4));
  const bin = atob(text + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

let keyPromise;
function publicKey() {
  if (!keyPromise) {
    keyPromise = crypto.subtle.importKey("spki", bytesFromB64(PUBLIC_SPKI), { name: "Ed25519" }, false, ["verify"]);
  }
  return keyPromise;
}

export async function readLinkCode(raw) {
  const code = String(raw || "").trim();
  const dot = code.indexOf(".");
  if (dot < 10) return null;
  try {
    const data = bytesFromB64(code.slice(0, dot));
    const signature = bytesFromB64(code.slice(dot + 1));
    const ok = await crypto.subtle.verify({ name: "Ed25519" }, await publicKey(), signature, data);
    if (!ok) return null;
    const row = JSON.parse(new TextDecoder().decode(data));
    if (!row || !row.g || Number(row.e) < Date.now()) return null;
    const channels = Array.isArray(row.h) ? row.h.filter(function (channel) {
      return channel && channel.id && channel.name;
    }).slice(0, 40) : [];
    return {
      ok: true,
      guildId: String(row.g),
      guildName: String(row.n || ""),
      guildIcon: String(row.i || ""),
      channelId: String(row.c || ""),
      userTag: String(row.u || ""),
      webhookUrl: String(row.w || ""),
      channels: channels
    };
  } catch (e) {
    return null;
  }
}
