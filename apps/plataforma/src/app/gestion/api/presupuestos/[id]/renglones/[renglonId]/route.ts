// ===================================================================
// RUTA: /gestion/api/presupuestos/[id]/renglones/[renglonId] — FD-4
// ===================================================================
// Edición de un renglón del presupuesto: PATCH {cantidad} (la única
// cifra que ajusta el usuario — el precio sigue siendo el oficial
// capturado) y DELETE. Mismos guardas que el padre.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  requerirEjercicioAbierto,
  validarPertenenciaEjercicio,
} from '@gestion/infraestructura/auth/authorization'
import { fdHabilitado, flujoRevertido } from '@/infraestructura/flags'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; renglonId: string }> },
) {
  if (!fdHabilitado('FD-4')) return flujoRevertido()
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { id, renglonId } = await params
    const check = await validarPertenenciaEjercicio('presupuestoObra', id, sesion)
    if (!check.ok) return check.response
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    const body = (await request.json()) as { cantidad?: number }
    const cantidad = Number(body.cantidad ?? 0)
    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      return NextResponse.json({ error: 'Cantidad inválida' }, { status: 400 })
    }
    const actualizado = await db.presupuestoRenglon.updateMany({
      where: { id: renglonId, presupuestoId: id },
      data: { cantidad },
    })
    if (actualizado.count === 0) {
      return NextResponse.json({ error: 'Renglón no encontrado' }, { status: 404 })
    }
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al actualizar'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; renglonId: string }> },
) {
  if (!fdHabilitado('FD-4')) return flujoRevertido()
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { id, renglonId } = await params
    const check = await validarPertenenciaEjercicio('presupuestoObra', id, sesion)
    if (!check.ok) return check.response
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    const borrado = await db.presupuestoRenglon.deleteMany({
      where: { id: renglonId, presupuestoId: id },
    })
    if (borrado.count === 0) {
      return NextResponse.json({ error: 'Renglón no encontrado' }, { status: 404 })
    }
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
