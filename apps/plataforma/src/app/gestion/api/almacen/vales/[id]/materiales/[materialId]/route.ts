// ===================================================================
// API ROUTE: /api/almacen/vales/[id]/materiales/[materialId]
// ===================================================================
// Actualizar y eliminar materiales individuales de un vale.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { almacenValeRepository } from '@gestion/data/repositories/almacen'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  validarPertenenciaHijo,
  validarPertenenciaAdjunto,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; materialId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    const { materialId } = await params
    // SEC-02: el recurso hijo se valida a través de su padre.
    const pertenencia = await validarPertenenciaHijo('materialVale', materialId, 'valeId', 'valeSalida', sesion)
    if (!pertenencia.ok) return pertenencia.response
    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    const input: Record<string, unknown> = {}
    if (body.codigo !== undefined) input.codigo = body.codigo
    if (body.descripcion !== undefined) input.descripcion = body.descripcion
    if (body.um !== undefined) input.um = body.um
    if (body.cantidad !== undefined) input.cantidad = Number(body.cantidad)
    if (body.observaciones !== undefined) input.observaciones = body.observaciones

    const actualizado = await almacenValeRepository.actualizarMaterial(materialId, input)
    // v1.41.0: sello «Última edición» — editar un material edita el vale
    // (el id del vale llega en los params de la URL).
    const { id } = await params
    await almacenValeRepository.registrarUltimaEdicion(id, sesion.usuarioId)
    return NextResponse.json({ material: actualizado })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al actualizar material'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; materialId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    const { materialId, id } = await params
    // SEC-02: el recurso hijo se valida a través de su padre.
    const pertenencia = await validarPertenenciaHijo('materialVale', materialId, 'valeId', 'valeSalida', sesion)
    if (!pertenencia.ok) return pertenencia.response
    // BUG-02: devuelve la cantidad al inventario antes de borrar.
    await almacenValeRepository.eliminarMaterialYRestaurar(materialId)
    // v1.41.0: sello «Última edición» — eliminar un material edita el vale.
    await almacenValeRepository.registrarUltimaEdicion(id, sesion.usuarioId)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar material'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
