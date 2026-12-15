// ===================================================================
// API ROUTE: /api/auth/logout
// ===================================================================
// Cierra la sesión actual eliminando la cookie.
// ===================================================================

import { NextResponse } from 'next/server'
import { cerrarSesion } from '@gestion/infraestructura/auth/session'

export async function POST() {
  try {
    await cerrarSesion()
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[API] Error en logout:', error)
    return NextResponse.json(
      { error: 'Error al cerrar sesión' },
      { status: 500 },
    )
  }
}
