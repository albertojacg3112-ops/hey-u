// Service Worker de Hey U!: cache para uso offline e instalación estable
// v26: Usuarios de promoción · Publicidad por sección · Moderación con aviso y verificación · Muestras controlables · © Grupo Gold Life Int.
const CACHE = "heyu-v26";
const CORE = ["/", "/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/logo-full.png", "/icons/bubble-azul.png"];

self.addEventListener("message", (e) => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(CORE).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Estáticos: cache primero
  const isStatic =
    url.pathname.startsWith("/_next/static") ||
    url.pathname.startsWith("/icons") ||
    url.pathname.startsWith("/stickers") ||
    url.pathname.startsWith("/seed") ||
    url.pathname.startsWith("/shaam-muestras") ||
    url.pathname === "/manifest.json";
  if (isStatic) {
    e.respondWith(
      caches.open(CACHE).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res && res.ok) c.put(req, res.clone());
        return res;
      })
    );
    return;
  }

  // Páginas y demás: red primero, cache de respaldo
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && req.mode === "navigate") {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("/", copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match("/")))
  );
});
