export async function onRequest(context) {
  const url = new URL(context.request.url);
  const host = url.hostname || "";
  if (host.startsWith("staff.")) {
    const parts = url.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1] || "";
    const reserved = { login: 1, menu: 1, pricing: 1, terms: 1, privacy: 1, admin: 1, account: 1 };
    if (parts.length === 1 && last && !last.includes(".") && !reserved[last]) {
      const rewritten = new URL(context.request.url);
      rewritten.pathname = "/staff-hub.html";
      return context.env.ASSETS.fetch(new Request(rewritten.toString(), context.request));
    }
  }
  return context.next();
}
