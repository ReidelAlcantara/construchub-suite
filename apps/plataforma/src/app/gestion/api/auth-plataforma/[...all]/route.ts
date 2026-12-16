// ===================================================================
// API ROUTE: /api/auth-plataforma/[...all] — Better Auth (F-D.1)
// ===================================================================
// El handler catch-all de Better Auth: sign-in/sign-out/get-session/
// 2FA… con la instancia de @suite/auth cableada al adaptador Prisma
// (F-D.1). Se publica bajo /api/auth-plataforma (el namespace
// /api/auth/* es del login legacy por PIN, que sigue vivo durante la
// transición).
//
// Fail-closed heredado de F-0.1: sin BETTER_AUTH_SECRET configurado
// (≥32), TODO el árbol responde 503 — la plataforma «no existe» hasta
// que el orquestador la encienda en Vercel. El login por PIN legacy
// no se afecta en absoluto (regla de producción siempre viva).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { plataformaConfigurada, obtenerPlataforma } from '@gestion/infraestructura/auth/plataforma'

const NO_CONFIGURADA: NextResponse = NextResponse.json(
  {
    error:
      'Plataforma de sesión no configurada en este despliegue ' +
      '(BETTER_AUTH_SECRET). Use el acceso por PIN.',
  },
  { status: 503 },
)

export async function GET(request: NextRequest) {
  if (!plataformaConfigurada()) return NO_CONFIGURADA
  return obtenerPlataforma().handler(request)
}

export async function POST(request: NextRequest) {
  if (!plataformaConfigurada()) return NO_CONFIGURADA
  return obtenerPlataforma().handler(request)
}
