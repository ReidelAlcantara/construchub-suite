// ===================================================================
// MIDDLEWARE — Perímetro de seguridad para /gestion/api/* (SEC-10)
// ===================================================================
// Porte de apps/construchub (F-D.7): primera línea de defensa del
// API montada. Cualquier ruta /gestion/api/* (salvo las públicas)
// exige la PRESENCIA de una cookie de sesión — la validez la verifica
// cada handler con obtenerSesionActual(); este middleware solo bloquea
// lo trivial. Corre en el edge sin acceso a los secretos.
//
// Rutas públicas permitidas sin cookie (las de la app raíz, prefijadas
// por el montaje):
//   - /gestion/api/auth/login     (acceso legacy por PIN, transición)
//   - /gestion/api/auth/usuarios  (listado para la pantalla de acceso)
//   - /gestion/api/auth-plataforma (Better Auth: gestiona su cookie)
//   - /gestion/api/version        (ping de conectividad, GET público)
//   - /gestion/api/health         (healthcheck)
//   - /gestion/api/cron/*         (se autentican con CRON_SECRET propio)
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'

const RUTAS_PUBLICAS = [
  '/gestion/api/auth/login',
  '/gestion/api/auth/usuarios',
  '/gestion/api/auth-plataforma',
  '/gestion/api/version',
  '/gestion/api/health',
  '/gestion/api/cron/',
]

const COOKIE_SESION = 'construchub_session'
// Pila dual (F-D.1): la cookie de plataforma (Better Auth) es la otra
// válida del perímetro — el gate de presencia acepta cualquiera de las
// dos; la validez la verifica cada handler.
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
  // Solo el API montada de gestión: ni el resto del shell ni las
  // rutas de obra/precons se ven afectadas.
  matcher: ['/gestion/api/:path*'],
}
