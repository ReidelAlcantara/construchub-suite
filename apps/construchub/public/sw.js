// ===================================================================
// SERVICE WORKER - ConstrucHub PWA
// ===================================================================
// Service worker mínimo que permite instalación como PWA.
// Estrategia: stale-while-revalidate para assets estáticos,
// network-first para navegación.
// ===================================================================

const CACHE_NAME = 'construchub-v1.36.0'
const PRECACHE_URLS = ['/', '/manifest.json', '/icons/icon-192.png', '/icons/icon-512.png']

// Instalación: pre-cachea recursos críticos.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)),
  )
  self.skipWaiting()
})

// Activación: limpia caches antiguos.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)),
      ),
    ),
  )
  self.clients.claim()
})

// Fetch: estratégia diferenciada por tipo de recurso.
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // Solo manejar peticiones GET a mismo origen.
  if (request.method !== 'GET' || url.origin !== self.location.origin) {
    return
  }

  // Navegación: network-first (siempre la versión más reciente).
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          return response
        })
        .catch(() => caches.match(request).then((r) => r ?? caches.match('/'))),
    )
    return
  }

  // Assets estáticos: stale-while-revalidate.
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          const copy = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          return response
        })
        .catch(() => cached)
      return cached ?? networkFetch
    }),
  )
})
