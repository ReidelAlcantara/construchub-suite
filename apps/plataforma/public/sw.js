/* ===================================================================
   SERVICE WORKER — el shell de la suite como PWA instalable
   ===================================================================
   A diferencia del módulo de obra (offline-first con Dexie, SW
   cache-first), el shell es SSR con sesiones (Better Auth + cookie
   legacy): aquí el SW es CONSERVADOR con la autenticación —

     · NAVEGACIÓN: siempre a red; sin red → página /offline (jamás
       un HTML cacheado, que podría ser de OTRA sesión). La respuesta
       de /panel con sesión NO se cachea nunca.
     · APIs: siempre a red (nunca se cachean respuestas con cookies;
       /gestion/api/* responde 401 sin sesión y eso es correcto).
     · Assets INMUTABLES (_next/static, iconos, manifest): cache-first
       — su contenido va hasheado por el build, viven para siempre.
     · Resto del mismo origen (css/js sueltos, imágenes): stale-while-
       revalidate — copia cacheada al momento y refresco por detrás.

   Nunca intercepta: peticiones con cookies hacia /api/*, /obra/api/*,
   /gestion/api/*, /precons/api/* ni cross-origin. Así el login, la
   sesión y todos los flujos de datos (FD-1..12) quedan intactos.
   =================================================================== */
const CACHE = 'plataforma-shell-v1'

/** Rutas que JAMÁS pasan por el SW (todo lo dinámico con sesión). */
const SIEMPRE_RED = [
  '/api/',
  '/obra/api/',
  '/gestion/api/',
  '/precons/api/',
]

/** Precache del instalable: shell offline + iconos + manifest. */
const PRECACHE = ['/offline', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png']

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        // addAll es todo-o-nada: si un icono faltara en un despliegue
        // viejo, la instalación no debe romper — se agrega por separado.
        Promise.allSettled(PRECACHE.map((u) => c.add(new Request(u, { cache: 'reload' })))),
      )
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  if (url.origin !== location.origin) return
  if (SIEMPRE_RED.some((prefijo) => url.pathname.startsWith(prefijo))) return

  // Navegación: red primero, /offline como red de seguridad. Nunca se
  // cachea el HTML (SSR con sesión — el de otro usuario no se sirve).
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).catch(() =>
        caches
          .match('/offline')
          .then((hit) => hit || new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })),
      ),
    )
    return
  }

  // Assets inmutables del build: cache-first (viven para siempre).
  const esInmutable =
    url.pathname.startsWith('/_next/static/') ||
    PRECACHE.includes(url.pathname) ||
    url.pathname.startsWith('/precons/data/')
  if (esInmutable) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const cp = res.clone()
              caches.open(CACHE).then((c) => c.put(req, cp))
            }
            return res
          }),
      ),
    )
    return
  }

  // Resto del origen (estáticos sueltos, imágenes): stale-while-revalidate.
  e.respondWith(
    caches.match(req).then((hit) => {
      const refresco = fetch(req)
        .then((res) => {
          if (res.ok) {
            const cp = res.clone()
            caches.open(CACHE).then((c) => c.put(req, cp))
          }
          return res
        })
        .catch(() => hit)
      return hit || refresco
    }),
  )
})
