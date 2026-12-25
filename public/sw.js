/* DailyWin service worker — app-shell + static asset caching.
   Never caches /api responses or the admin portal. */

const VERSION = "dailywin-shell-v1";
const SHELL_CACHE = `${VERSION}-shell`;
const ASSET_CACHE = `${VERSION}-assets`;
const CORE = [
  "/",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/icons/badge-72.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.allSettled(
        CORE.map(async (url) => {
          try {
            const res = await fetch(new Request(url, { cache: "reload" }));
            if (res && res.ok) await cache.put(url, res);
          } catch (_) {
            /* missing asset must not block install */
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL_CACHE, ASSET_CACHE]);
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k.startsWith("dailywin-") && !keep.has(k)).map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

function isAdminPath(pathname) {
  return pathname === "/adxix" || pathname.startsWith("/adxix/") || pathname.startsWith("/api/");
}

async function handleNavigation(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) {
      cache.put("/", fresh.clone()).catch(() => {});
    }
    return fresh;
  } catch (_) {
    const cached = (await cache.match(request)) || (await cache.match("/"));
    if (cached) return cached;
    return new Response(
      '<!doctype html><html lang="si"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DailyWin — Offline</title><style>body{font-family:system-ui,sans-serif;background:#f4f1e9;color:#17231e;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;text-align:center}div{max-width:360px}h1{font-size:1.3rem;margin:0 0 8px}p{color:#6b7972;line-height:1.6;margin:0}button{margin-top:18px;border:0;border-radius:999px;background:#1e6b57;color:#fff;padding:12px 22px;font-weight:700;font-size:15px}</style></head><body><div><h1>Offline</h1><p>DailyWin app එක එක් වරක් විවෘත කළ පසු offline වුණත් ක්‍රියාත්මක වේ. දැන් අන්තර්ජාල සම්බන්ධතාවක් නැත — නැවත උත්සාහ කරන්න.</p><button onclick="location.reload()">නැවත උත්සාහ කරන්න</button></div></body></html>',
      { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
  }
}

async function handleAsset(request) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((res) => {
      if (res && (res.ok || res.type === "opaque")) cache.put(request, res.clone()).catch(() => {});
      return res;
    })
    .catch(() => null);
  if (cached) {
    network.catch(() => {});
    return cached;
  }
  const fresh = await network;
  if (fresh) return fresh;
  return new Response("", { status: 504, statusText: "Offline" });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  let url;
  try {
    url = new URL(request.url);
  } catch (_) {
    return;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  const sameOrigin = url.origin === self.location.origin;
  if (sameOrigin && isAdminPath(url.pathname)) return;
  if (sameOrigin && url.pathname === "/sw.js") return;

  if (request.mode === "navigate") {
    if (sameOrigin) event.respondWith(handleNavigation(request));
    return;
  }

  if (sameOrigin) {
    if (url.pathname.startsWith("/_next/static/")) {
      event.respondWith(handleAsset(request));
      return;
    }
    if (
      url.pathname.startsWith("/icons/") ||
      url.pathname === "/manifest.webmanifest" ||
      url.pathname.startsWith("/mission") ||
      request.destination === "image" ||
      request.destination === "video"
    ) {
      event.respondWith(handleAsset(request));
      return;
    }
    // Same-origin API and RSC requests go straight to the network.
    if (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) return;
    return;
  }

  // Cross-origin: cache fonts and font stylesheets so the shell still looks right offline.
  if (
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com" ||
    request.destination === "font" ||
    request.destination === "style"
  ) {
    event.respondWith(handleAsset(request));
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of clientList) {
        if ("focus" in client) {
          try {
            await client.focus();
            return;
          } catch (_) {
            /* try next */
          }
        }
      }
      if (self.clients.openWindow) await self.clients.openWindow(target);
    })(),
  );
});

self.addEventListener("push", (event) => {
  let payload = { title: "DailyWin", body: "ඔබට අලුත් මතක් කිරීමක් තියෙනවා.", url: "/" };
  try {
    if (event.data) payload = { ...payload, ...event.data.json() };
  } catch (_) {
    /* keep defaults */
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-72.png",
      data: { url: payload.url || "/" },
    }),
  );
});
