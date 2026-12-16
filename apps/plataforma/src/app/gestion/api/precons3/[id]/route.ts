// ===================================================================
// API ROUTE: /api/precons3/[id]
// ===================================================================
// DELETE -> elimina un modelo PRECONS 3
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  validarPertenenciaHijo,
  validarPertenenciaAdjunto,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })

    const { id } = await params
    // SEC-02: el recurso debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('modeloPrecons3', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    await db.modeloPrecons3.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ error: 'Error' }, { status: 500 })
  }
}
