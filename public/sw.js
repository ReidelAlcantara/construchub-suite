/* Service Worker — cache-first para el shell de la app (offline-first) */
const CACHE = 'control-obra-v1'
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  // API siempre red (la sincronización maneja errores offline)
  if (url.pathname.startsWith('/api/')) return
  // Navegación: servir shell cacheado si no hay red
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then((res) => { const cp = res.clone(); caches.open(CACHE).then((c) => c.put('/', cp)); return res })
        .catch(() => caches.match('/')),
    )
    return
  }
  // Assets: cache-first con revalidación en background
  e.respondWith(
    caches.match(e.request).then((hit) => {
      if (hit) {
        fetch(e.request).then((res) => { if (res.ok) caches.open(CACHE).then((c) => c.put(e.request, res)) }).catch(() => {})
        return hit
      }
      return fetch(e.request).then((res) => {
        if (res.ok && (url.origin === location.origin)) {
          const cp = res.clone()
          caches.open(CACHE).then((c) => c.put(e.request, cp))
        }
        return res
      })
    }),
  )
})
