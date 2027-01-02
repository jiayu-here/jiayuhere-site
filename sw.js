const CACHE_PREFIX = "jiayuhere-";
const CACHE_NAME = "jiayuhere-20270102a";
const APP_SHELL = [
  "/",
  "/index.html",
  "/en/",
  "/offline/",
  "/en/offline/",
  "/resume/",
  "/en/resume/",
  "/assets/styles.css?v=20270102a",
  "/assets/script.js?v=20270102a",
  "/assets/images/github-avatar.jpg",
  "/assets/images/app-icon-192.png",
  "/assets/images/app-icon-512.png",
  "/assets/images/app-icon-maskable-512.png",
  "/favicon.ico?v=20270102a",
  "/site.webmanifest"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names
        .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
        .map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

const matchCached = (request) => caches.match(request, { cacheName: CACHE_NAME }).catch(() => undefined);

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/assets/408/")) return;

  const network = fetch(request);
  event.waitUntil(network.then(async (response) => {
    if (!response.ok) return;
    const copy = response.clone();
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, copy);
  }).catch(() => {}));

  if (request.mode === "navigate") {
    event.respondWith(
      network.catch(async () => (await matchCached(request)) || matchCached(url.pathname.startsWith("/en/") ? "/en/offline/" : "/offline/"))
    );
    return;
  }

  event.respondWith(matchCached(request).then((cached) => cached || network));
});
