export async function onRequest(context) {
  const url = new URL(context.request.url);
  const host = url.hostname || "";
  const parts = url.pathname.split("/").filter(Boolean);
  const last = parts[parts.length - 1] || "";
  const reserved = {
    login: 1, menu: 1, pricing: 1, terms: 1, privacy: 1,
    admin: 1, account: 1, staff: 1, index: 1
  };

  // Real files (css, js, png, html) must never be rewritten.
  if (!last || last.includes(".")) return context.next();

  if (host.startsWith("staff.") && parts.length === 1 && !reserved[last]) {
    const rewritten = new URL(context.request.url);
    rewritten.pathname = "/staff-hub.html";
    return context.env.ASSETS.fetch(new Request(rewritten.toString(), context.request));
  }

  // /aquaspringslake → org home. Only a single segment, no file extension.
  if (!host.startsWith("staff.") && parts.length === 1 && !reserved[last]) {
    const rewritten = new URL(context.request.url);
    rewritten.pathname = "/org-home.html";
    return context.env.ASSETS.fetch(new Request(rewritten.toString(), context.request));
  }

  return context.next();
}