/* روند — service worker: برنامه بعد از اولین بار بدون اینترنت هم باز می‌شود.
   راهبرد: ابتدا از حافظه‌ی نهان (سریع و آفلاین)، و هم‌زمان در پس‌زمینه نسخه‌ی تازه را می‌گیرد. */
const CACHE = "ravand-shell-v1";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/favicon.svg"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const key = req.mode === "navigate" ? "./index.html" : req;
    const hit = await cache.match(key, { ignoreSearch: true });
    const net = fetch(req, { cache: "no-cache" }).then(async res => {
      if (res && res.ok) {
        const old = hit && (hit.headers.get("etag") || hit.headers.get("content-length"));
        const now = res.headers.get("etag") || res.headers.get("content-length");
        await cache.put(key, res.clone());
        if (hit && old && now && old !== now && req.mode === "navigate") (await self.clients.matchAll()).forEach(c => c.postMessage({ type: "updated" }));
      }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
