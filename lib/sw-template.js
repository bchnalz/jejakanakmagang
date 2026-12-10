// JAM service worker: offline shell, offline pages, the offline send queue and
// push notifications.
// Served by app/sw.js/route.ts, which stamps the build id below. Every deploy
// therefore ships a byte-different worker, the browser sees an update, and the
// app shows "Versi baru tersedia" (components/SwRegister.tsx).
const BUILD = "__JAM_BUILD__";
const CACHE = "jam-" + BUILD;
const FOTO_CACHE = "jam-foto";
const OFFLINE_URL = "/offline.html";
const MAX_FOTO_CACHE = 80;
// Waiting longer than this for a page on a weak signal: show the saved copy.
const NET_TIMEOUT_MS = 6000;

/*__ANTREAN_CORE__*/

// Pages an intern needs without signal: this week, the new-activity form and
// the edit form of each activity of this week. Saved per build (they point to
// this build's scripts) and refreshed whenever they load online.
const HALAMAN_OFFLINE = [/^\/beranda$/, /^\/kegiatan\/baru$/, /^\/kegiatan\/[A-Za-z0-9_-]+$/];
const bolehOffline = (url) => url.origin === self.location.origin && HALAMAN_OFFLINE.some((r) => r.test(url.pathname));

// One saved copy per page; ?minggu= etc. are dropped from the key (the saved
// copy is always the newest version of that page that loaded).
function kunciHalaman(url) {
  if (url.pathname === "/beranda" && url.searchParams.get("minggu")) return url.origin + "/beranda?minggu=" + url.searchParams.get("minggu");
  return url.origin + url.pathname;
}

async function simpanHalaman(url, res) {
  if (!res || !res.ok || res.redirected || res.type !== "basic") return;
  const type = res.headers.get("content-type") || "";
  if (!type.includes("text/html")) return;
  const body = await res.text();
  const c = await caches.open(CACHE);
  const headers = { "Content-Type": type, "X-JAM-Disimpan": new Date().toISOString() };
  await c.put(kunciHalaman(url), new Response(body, { headers }));
  if (url.pathname === "/beranda" && !url.searchParams.get("minggu")) await c.put(url.origin + "/beranda", new Response(body, { headers }));
  return body;
}

// The saved copy, marked so the page can say it is showing saved data.
async function halamanTersimpan(url) {
  const c = await caches.open(CACHE);
  const hit = (await c.match(kunciHalaman(url))) || (url.pathname === "/beranda" ? await c.match(url.origin + "/beranda") : undefined);
  if (!hit) return null;
  const waktu = hit.headers.get("X-JAM-Disimpan") || "";
  const html = (await hit.text()).replace(/<head([^>]*)>/i, (m) => m + '<meta name="jam-offline" content="' + waktu + '">');
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

function denganBatas(p, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then((v) => (clearTimeout(t), resolve(v)), (e) => (clearTimeout(t), reject(e)));
  });
}

// Scripts, styles and fonts a saved page needs, so it also works offline.
async function simpanAset(html) {
  const c = await caches.open(CACHE);
  const urls = new Set();
  // Both <script src="/_next/static/..."> tags and the chunk list inside the
  // page data ("static/chunks/app/(main)/.../page-....js") count.
  for (const m of html.matchAll(/(?:\/_next\/)?(static\/(?:chunks|css|media)\/[^"'\s\\]+?\.(?:js|css|woff2?|ttf|otf|png|jpe?g|svg|webp))/g)) urls.add("/_next/" + m[1]);
  await Promise.all(
    [...urls].map(async (u) => {
      if (await c.match(u)) return;
      try {
        const r = await fetch(u);
        if (r.ok) await c.put(u, r);
      } catch {}
    }),
  );
}

// Fetches and saves the offline pages (after install, and when the app asks:
// after a save, or now and then while it is open online).
let menghangatkan = null;
function hangatkan() {
  if (menghangatkan) return menghangatkan;
  menghangatkan = (async () => {
    const base = self.location.origin;
    const ambil = async (path) => {
      try {
        const url = new URL(path, base);
        const res = await fetch(url, { credentials: "same-origin", headers: { "X-JAM-Hangat": "1" } });
        const html = await simpanHalaman(url, res);
        if (html) await simpanAset(html);
        return html;
      } catch {
        return undefined;
      }
    };
    const beranda = await ambil("/beranda");
    if (!beranda) return;
    await ambil("/kegiatan/baru");
    const ids = new Set();
    for (const m of beranda.matchAll(/href="\/kegiatan\/([A-Za-z0-9_-]+)"/g)) if (m[1] !== "baru") ids.add(m[1]);
    for (const id of [...ids].slice(0, 20)) await ambil("/kegiatan/" + id);
    // Drop saved edit forms of activities that are no longer in this week.
    const c = await caches.open(CACHE);
    for (const req of await c.keys()) {
      const m = new URL(req.url).pathname.match(/^\/kegiatan\/([A-Za-z0-9_-]+)$/);
      if (m && m[1] !== "baru" && !ids.has(m[1])) await c.delete(req);
    }
  })().finally(() => {
    menghangatkan = null;
  });
  return menghangatkan;
}

async function lupakanHalaman() {
  const c = await caches.open(CACHE);
  for (const req of await c.keys()) {
    const p = new URL(req.url).pathname;
    if (p === "/beranda" || p.startsWith("/kegiatan/")) await c.delete(req);
  }
  await caches.delete(FOTO_CACHE);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll([OFFLINE_URL, "/icons/icon-192.png", "/brand/head.webp"]))
      // Best effort: a signed-out visitor simply gets no saved pages.
      .then(() => denganBatas(hangatkan(), 20000).catch(() => {})),
  );
  // First install takes over right away. An update waits until the user taps
  // "Perbarui" (or closes every JAM window), so a page never swaps code mid-use.
  if (!self.registration.active) self.skipWaiting();
});

self.addEventListener("message", (event) => {
  const t = event.data && event.data.type;
  if (t === "SKIP_WAITING") self.skipWaiting();
  else if (t === "HANGATKAN") event.waitUntil(hangatkan());
  else if (t === "LUPAKAN") event.waitUntil(lupakanHalaman());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== FOTO_CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

// Background Sync (Chrome/Android): send the queue even after JAM is closed.
// Safari has no Background Sync; there the app sends when it is opened.
self.addEventListener("sync", (event) => {
  if (event.tag !== ANTREAN_SYNC_TAG) return;
  event.waitUntil(
    kirimSemua({ paksa: true }).then(async (hasil) => {
      const sisa = (await daftarAntrean()).filter((e) => e.status === "menunggu" || e.status === "mengirim").length;
      if (hasil.terkirim) {
        const list = await self.clients.matchAll({ type: "window" });
        list.forEach((c) => c.postMessage({ type: "ANTREAN_TERKIRIM", n: hasil.terkirim }));
        if (!list.length) await hangatkan();
      }
      // Still waiting for signal: reject so the browser schedules another try.
      if (sisa && !hasil.sibuk) throw new Error("masih menunggu");
    }),
  );
});

async function fotoCacheFirst(req) {
  const c = await caches.open(FOTO_CACHE);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    await c.put(req, res.clone());
    const keys = await c.keys();
    for (const k of keys.slice(0, Math.max(0, keys.length - MAX_FOTO_CACHE))) await c.delete(k);
  }
  return res;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    // This week and the activity forms: network first, saved copy when the
    // network is down or too slow. The newest copy is saved on every visit.
    if (bolehOffline(url)) {
      event.respondWith(
        (async () => {
          const net = fetch(req);
          event.waitUntil(net.then((res) => simpanHalaman(url, res.clone())).catch(() => {}));
          const punya = !!(await (await caches.open(CACHE)).match(kunciHalaman(url))) || url.pathname === "/beranda";
          try {
            return await (punya ? denganBatas(net, NET_TIMEOUT_MS) : net);
          } catch {
            const saved = await halamanTersimpan(url);
            if (saved) return saved;
            try {
              return await net;
            } catch {
              return caches.match(OFFLINE_URL);
            }
          }
        })(),
      );
      return;
    }
    // Other pages: network first, fall back to the offline page.
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
    return;
  }
  // Activity photos never change once uploaded (a new photo gets a new id).
  if (/^\/api\/foto\/[A-Za-z0-9_-]+$/.test(url.pathname)) {
    event.respondWith(fotoCacheFirst(req));
    return;
  }
  // Static build assets: cache first.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/brand/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
            return res;
          }),
      ),
    );
  }
});

self.addEventListener("push", (event) => {
  let data = { title: "JAM", body: "Ada pesan baru", url: "/chat" };
  try {
    data = { ...data, ...event.data.json() };
  } catch {}
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: data.tag || "jam-chat",
      renotify: true,
      ...(Array.isArray(data.getar) ? { vibrate: data.getar } : {}),
      ...(data.tetap ? { requireInteraction: true } : {}),
      data: { url: data.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/chat";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) {
          c.navigate(url);
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
