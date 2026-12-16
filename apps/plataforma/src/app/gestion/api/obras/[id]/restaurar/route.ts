// ===================================================================
// API ROUTE: POST /api/obras/[id]/restaurar
// ===================================================================
// Restaura una obra soft-deleted (quita deletedAt). Útil para el
// botón "Deshacer" que aparece tras eliminar.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { obraRepository } from '@gestion/data/repositories'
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
    // Solo DUEÑO o ADMIN pueden restaurar
    if (sesion.rol !== 'DUEÑO' && sesion.rol !== 'ADMINISTRADOR') {
      return NextResponse.json(
        { error: 'Solo administradores pueden restaurar obras' },
        { status: 403 },
      )
    }
    const { id } = await params
    await obraRepository.restaurar(id)

    // v1.39.0: restaurar también es una edición — queda registrado quién.
    await obraRepository.registrarUltimaEdicion(id, sesion.usuarioId)

    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al restaurar obra'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
