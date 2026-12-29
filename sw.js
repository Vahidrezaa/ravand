/* روند — service worker: برنامه بعد از اولین بار بدون اینترنت هم باز می‌شود.
   راهبرد: خودِ صفحه «اول شبکه» است (آنلاین همیشه تازه؛ اگر شبکه نبود یا کند بود، از حافظه‌ی نهان).
   بقیه‌ی فایل‌ها «اول حافظه‌ی نهان». درخواست‌های بررسی به‌روزرسانی هیچ‌وقت از حافظه جواب داده نمی‌شوند. */
const CACHE = "ravand-shell-v3";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/favicon.svg"];
const NAV_TIMEOUT = 4000;
const stamp = r => r.headers.get("etag") || r.headers.get("last-modified") || r.headers.get("content-length");
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("ravand-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (req.cache === "no-store" || req.cache === "reload") return; // مستقیم از سرور
  const nav = req.mode === "navigate";
  const key = nav ? "./index.html" : req;
  const opened = caches.open(CACHE);
  const hitP = opened.then(c => c.match(key, { ignoreSearch: true }));
  const net = fetch(nav ? req.url : req, { cache: "no-cache" }).then(async res => {
    if (res && res.ok) await (await opened).put(key, res.clone());
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(hitP.then(hit => {
    if (!hit) return net;
    if (!nav) return hit;
    const fresh = net.then(res => (res && res.ok ? res : hit), () => hit);
    if (url.searchParams.has("v")) return fresh; // بازشدن پس از «به‌روزرسانی»: منتظرِ سرور بمان
    const slow = new Promise(r => setTimeout(() => r(null), NAV_TIMEOUT));
    return Promise.race([fresh, slow]).then(res => {
      if (res) return res;
      /* شبکه کند بود و نسخه‌ی ذخیره‌شده نشان داده شد؛ اگر سرور نسخه‌ی دیگری داشت به صفحه خبر بده */
      e.waitUntil(net.then(async r => {
        if (!r || !r.ok || stamp(r) === stamp(hit)) return;
        const c = await self.clients.get(e.resultingClientId);
        if (c) c.postMessage({ type: "updated" });
      }, () => {}));
      return hit;
    });
  }));
});
