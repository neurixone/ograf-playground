// Serves graphics loaded from the user's own computer.
// The page puts each file into the "nx-local" cache under ./local/<session>/<path>;
// this worker answers those requests so that ES module imports between the files work.
// Nothing leaves the browser.
// Copyright (c) 2026 Neurixmedia LLC. MIT License.
const LOCAL = "nx-local";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || !url.pathname.includes("/local/")) return;
  event.respondWith(
    caches.open(LOCAL).then(async (cache) => {
      const hit = await cache.match(url.origin + url.pathname);
      return hit || new Response("Not found in the loaded folder.", { status: 404, headers: { "content-type": "text/plain" } });
    })
  );
});
