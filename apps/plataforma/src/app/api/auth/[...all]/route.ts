// ===================================================================
// API ROUTE: /api/auth/[...all] — Better Auth del shell (F-D.3)
// ===================================================================
// Handler catch-all de la sesión de plataforma (sign-in/sign-out/
// get-session/2FA…). Fail-closed: sin BETTER_AUTH_SECRET (≥32) todo
// el árbol responde 503 — el shell muestra el acceso deshabilitado y
// nada se cae. Patrón idéntico al de construchub (F-D.1).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { obtenerPlataforma, plataformaConfigurada } from '@/infraestructura/auth'

const NO_CONFIGURADA: NextResponse = NextResponse.json(
  {
    error:
      'Plataforma de sesión no configurada en este despliegue ' +
      '(BETTER_AUTH_SECRET). Solicite acceso al administrador.',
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
