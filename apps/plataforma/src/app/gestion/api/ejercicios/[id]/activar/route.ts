// ===================================================================
// API ROUTE: /api/ejercicios/[id]/activar
// ===================================================================
// Activa un ejercicio contable (y desactiva los demás).
// Solo Dueño o Administrador pueden realizar esta operación.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { activarEjercicioUseCase } from '@gestion/infraestructura/container'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const { id } = await params
    const activado = await activarEjercicioUseCase.ejecutar(id, sesion)
    return NextResponse.json({ ejercicio: activado })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al activar ejercicio'
    console.error('[API] Error al activar ejercicio:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
