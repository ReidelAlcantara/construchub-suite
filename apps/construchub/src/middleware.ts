// ===================================================================
// MIDDLEWARE — Perímetro de seguridad para /api/* (SEC-10)
// ===================================================================
// Primera línea de defensa: cualquier ruta /api/* (salvo las
// explícitamente públicas) exige la PRESENCIA de la cookie de
// sesión. La validez de la firma se verifica en cada handler con
// obtenerSesionActual(); este middleware solo bloquea lo trivial.
//
// Rutas públicas permitidas sin cookie:
//   - /api/auth/login    (obviamente)
//   - /api/auth/usuarios (listado para la pantalla de acceso)
//   - /api/auth-plataforma (Better Auth de F-D.1: gestiona SU cookie
//     propia; sin ella responde 401 propio de Better Auth)
//   - /api/version       (ping de conectividad + GET público)
//   - /api/health        (healthcheck)
//   - /api/cron/*        (se autentican con CRON_SECRET propio)
//
// Nota: se comprueba solo presencia, no firma: el middleware corre
// en el edge sin acceso a JWT_SECRET para no filtrarlo allí.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'

const RUTAS_PUBLICAS = [
  '/api/auth/login',
  '/api/auth/usuarios',
  '/api/auth-plataforma',
  '/api/version',
  '/api/health',
  '/api/cron/',
]

const COOKIE_SESION = 'construchub_session'
// F-D.1: la sesión de plataforma (Better Auth) es la otra cookie
// válida del perímetro — el gate de presencia acepta cualquiera de
// las dos pilas (producción añade `__Secure-` a la cookie segura);
// la validez la verifica cada handler.
const COOKIES_PLATAFORMA = ['__Secure-plataforma.session_token', 'plataforma.session_token']

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  const esPublica = RUTAS_PUBLICAS.some((ruta) => pathname.startsWith(ruta))
  if (esPublica) return NextResponse.next()

  const tieneCookie =
    request.cookies.has(COOKIE_SESION) ||
    COOKIES_PLATAFORMA.some((c) => request.cookies.has(c))
  if (tieneCookie) return NextResponse.next()

  return NextResponse.json(
    { error: 'Debe iniciar sesión' },
    { status: 401 },
  )
}

export const config = {
  // Solo API: el resto de rutas es una SPA cliente.
  matcher: ['/api/:path*'],
}
