/* Remove org-only tabs from dashboard / global sidebar */
(function () {
  function page() {
    return ((location.pathname || "").split("/").pop() || "").split("?")[0];
  }
  function isOrg() {
    var p = page();
    return p.indexOf("org-") === 0 || p === "staff-hub.html";
  }
  function strip() {
    if (isOrg()) return;
    var nav = document.querySelector(".side-nav");
    if (!nav) return;
    nav.querySelectorAll("a[href]").forEach(function (a) {
      var href = (a.getAttribute("href") || "").split("?")[0];
      if (href.indexOf("org-") === 0 || href === "staff-hub.html") a.remove();
    });
    nav.querySelectorAll("a.side-item, .side-item").forEach(function (el) {
      var t = (el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      if (t === "ranking") el.remove();
      if (t === "appeals" && el.id !== "nav-org-appeals") el.remove();
    });
  }
  strip();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", strip);
  setTimeout(strip, 50);
  setTimeout(strip, 300);
  setTimeout(strip, 800);
})();
