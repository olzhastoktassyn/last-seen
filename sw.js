// Keeps a copy of the game, so it still opens when the booth has no network.
const CACHE = "last-seen-5";
const FILES = ["./", "index.html", "board.html", "icon.svg", "src/style.css", "src/game.js", "src/board.js",
  "src/logic.js", "src/maps.js", "src/render.js", "src/audio.js", "src/store.js", "src/live.js", "manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith("last-seen-") && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});
// Network first, so an update shows at once; the saved copy is for when there is no network.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request, { ignoreSearch: true })));
});
