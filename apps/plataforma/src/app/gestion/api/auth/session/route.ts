// ===================================================================
// API ROUTE: /api/auth/session
// ===================================================================
// Devuelve la sesión actual del usuario (si está autenticado).
// Sirve para que el cliente verifique el estado de autenticación
// al cargar la página.
// ===================================================================

import { NextResponse } from 'next/server'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ sesion: null })
    }
    return NextResponse.json({ sesion })
  } catch (error) {
    console.error('[API] Error al obtener sesión:', error)
    return NextResponse.json(
      { error: 'Error al obtener la sesión' },
      { status: 500 },
    )
  }
}
