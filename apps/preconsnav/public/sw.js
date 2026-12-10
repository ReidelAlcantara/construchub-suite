/* ═══════════════════════════════════════════════════════════════════
   Service Worker de PreconsNav (PWA offline-first)
   Estrategia:
   - Estáticos de Next (_next/static): caché primero (inmutables con hash).
   - Páginas y datos: red primero con respaldo en caché (los datos PRECONS
     viven además en IndexedDB, así que la app funciona aunque este caché falte).
   ═══════════════════════════════════════════════════════════════════ */
const CACHE = "preconsnav-v1";
const ESENCIALES = ["/", "/manifest.webmanifest", "/iconos/icono-192.png", "/iconos/icono-512.png"];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ESENCIALES)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (evento) => {
  // Eliminar cachés viejos al activar la nueva versión del SW
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (evento) => {
  const url = new URL(evento.request.url);
  if (url.origin !== self.location.origin) return; // solo tráfico propio

  // Estáticos con hash: caché primero (jamás cambian)
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/iconos/")) {
    evento.respondWith(
      caches.match(evento.request).then(
        (enCache) =>
          enCache ??
          fetch(evento.request).then((resp) => {
            const copia = resp.clone();
            caches.open(CACHE).then((c) => c.put(evento.request, copia));
            return resp;
          })
      )
    );
    return;
  }

  // Navegación y datos (incluido /data/precons.json): red primero, caché de respaldo
  evento.respondWith(
    fetch(evento.request)
      .then((resp) => {
        const copia = resp.clone();
        caches.open(CACHE).then((c) => c.put(evento.request, copia));
        return resp;
      })
      .catch(() => caches.match(evento.request))
  );
});
