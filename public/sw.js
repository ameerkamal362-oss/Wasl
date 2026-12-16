// Wasl service worker. It caches nothing on purpose: money data must always be
// fresh from the server. It exists so phones offer "install app".
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {
  // Let the browser handle every request normally.
});
