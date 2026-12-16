// ===================================================================
// API ROUTE: POST /api/objetos/[id]/restaurar
// ===================================================================
// Restaura un objeto de obra soft-deleted.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { objetoObraRepository } from '@gestion/data/repositories'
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
    if (sesion.rol !== 'DUEÑO' && sesion.rol !== 'ADMINISTRADOR') {
      return NextResponse.json(
        { error: 'Solo administradores pueden restaurar objetos' },
        { status: 403 },
      )
    }
    const { id } = await params
    await objetoObraRepository.restaurar(id)

    // v1.39.0: restaurar también es una edición — queda registrado quién
    // (el sello alcanza al objeto y a su obra madre).
    await objetoObraRepository.registrarUltimaEdicion(id, sesion.usuarioId)

    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al restaurar objeto'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
