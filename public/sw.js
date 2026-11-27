/* Noor service worker — safe Next.js app shell + offline Quran dataset & audio */
const VERSION = "noor-v2";
const SHELL = ["/", "/manifest.webmanifest", "/icons/icon.svg"];
const AUDIO_MAX = 250; // on-demand recitation cache cap (entries)

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION).then((cache) =>
      Promise.allSettled(
        SHELL.map((url) =>
          cache.add(url).catch(() => {
            /* ignore transient offline/missing optional asset during install */
          })
        )
      )
    )
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() =>
        self.clients.matchAll({ type: "window" }).then((clients) => {
          clients.forEach((c) => c.postMessage({ type: "NOOR_SW_ACTIVATED", version: VERSION }));
        })
      )
  );
});

self.addEventListener("message", (e) => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
});

async function trimAudioCache(cache) {
  const keys = await cache.keys();
  const audioKeys = keys.filter((k) => new URL(k.url).hostname.endsWith("everyayah.com"));
  if (audioKeys.length > AUDIO_MAX) {
    const overflow = audioKeys.slice(0, audioKeys.length - AUDIO_MAX);
    await Promise.all(overflow.map((k) => cache.delete(k)));
  }
}

async function cacheFirstWithFill(request, { audio = false } = {}) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res && res.ok) {
    const copy = res.clone();
    cache.put(request, copy);
    if (audio) trimAudioCache(cache);
  }
  return res;
}

async function networkFirstWithCache(request) {
  const cache = await caches.open(VERSION);
  try {
    const res = await fetch(request);
    if (res && res.ok) {
      cache.put(request, res.clone());
    }
    return res;
  } catch (err) {
    const hit = await cache.match(request);
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (!url.protocol.startsWith("http")) return;

  // CRITICAL: Never cache auth, user data, voice, or recitation API responses
  if (url.origin === self.location.origin && url.pathname.startsWith("/api/")) {
    if (url.pathname.startsWith("/api/quran/")) {
      e.respondWith(networkFirstWithCache(req));
    }
    return;
  }

  // App navigation — network-first so new deployments land cleanly, cached root when offline
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put("/", copy));
          }
          return res;
        })
        .catch(() => caches.match("/"))
    );
    return;
  }

  // Same-origin static assets (hashed Next.js JS/CSS chunks, icons, manifest)
  if (url.origin === self.location.origin) {
    e.respondWith(cacheFirstWithFill(req));
    return;
  }

  // Validated Qur'an dataset — cache-first so the mushaf opens offline
  if (url.hostname === "api.alquran.cloud") {
    e.respondWith(cacheFirstWithFill(req));
    return;
  }

  // Recitation audio — cached on first listen, bounded
  if (url.hostname.endsWith("everyayah.com")) {
    e.respondWith(cacheFirstWithFill(req, { audio: true }));
    return;
  }
});
