// მარშრუტიზაცია: ნამდვილ საიტზე — ჩვეულებრივი მისამართები (/p/12-beko-...), Google-ისთვის;
// დემოში — #/... (Claude-ის გადახედვაში მხოლოდ ასე მუშაობს)
import { DEMO } from "./supabase.js";

export const HASH = DEMO && import.meta.env.VITE_PATHS !== "1";   // VITE_PATHS=1 — მხოლოდ ტესტისთვის

export function currentPath() {
  if (location.hash.startsWith("#/")) return location.hash.slice(1);
  return HASH ? "/" : location.pathname || "/";
}

export function href(path) { return HASH ? "#" + path : path; }

export function go(path, replace = false) {
  if (HASH) { if (replace) history.replaceState(null, "", "#" + path); else location.hash = path; if (replace) window.dispatchEvent(new Event("routechange")); return; }
  if (replace) history.replaceState(null, "", path); else history.pushState(null, "", path);
  window.dispatchEvent(new Event("routechange"));
}

// საიტის სრული მისამართი (გასაზიარებლად)
export function absUrl(path) { return HASH ? location.href.split("#")[0] + "#" + path : location.origin + path; }

export function initLinks() {
  if (HASH) { window.addEventListener("hashchange", () => window.dispatchEvent(new Event("routechange"))); return; }
  // ძველი #/ ბმულები → ნორმალური მისამართი
  if (location.hash.startsWith("#/")) history.replaceState(null, "", location.hash.slice(1));
  window.addEventListener("popstate", () => window.dispatchEvent(new Event("routechange")));
  // შიდა ბმულები: #/x → /x (Google ხედავს ნამდვილ მისამართებს)
  const fix = (root) => root.querySelectorAll?.('a[href^="#/"]').forEach((a) => a.setAttribute("href", a.getAttribute("href").slice(1)));
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && (n.matches?.('a[href^="#/"]') ? fix(n.parentNode) : fix(n))))).observe(document.body, { childList: true, subtree: true });
  fix(document);
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a || a.target || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    const h = a.getAttribute("href");
    if (h.startsWith("/") && !h.startsWith("//")) { e.preventDefault(); go(h); }
  });
}

export function setMeta(title, description) {
  document.title = title;
  let m = document.querySelector('meta[name="description"]');
  if (!m) { m = document.createElement("meta"); m.name = "description"; document.head.appendChild(m); }
  if (description) m.content = description;
}
