// ===================================================================
// API ROUTE: /api/ejercicios/[id]
// ===================================================================
// DELETE -> elimina un ejercicio contable (solo si no es el actual)
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    if (sesion.rol !== 'DUEÑO') {
      return NextResponse.json({ error: 'Solo el dueño puede eliminar ejercicios' }, { status: 403 })
    }

    const { id } = await params

    // No permitir eliminar el ejercicio actual de la sesión
    if (sesion.ejercicioId === id) {
      return NextResponse.json(
        { error: 'No puede eliminar el ejercicio que está usando actualmente' },
        { status: 400 },
      )
    }

    // Verificar que existe
    const ejercicio = await db.ejercicioContable.findUnique({ where: { id } })
    if (!ejercicio) {
      return NextResponse.json({ error: 'Ejercicio no encontrado' }, { status: 404 })
    }

    // Eliminar (cascade elimina datos asociados)
    await db.ejercicioContable.delete({ where: { id } })

    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
