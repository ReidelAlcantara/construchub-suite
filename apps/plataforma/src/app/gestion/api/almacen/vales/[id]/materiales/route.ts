// ===================================================================
// API ROUTE: /api/almacen/vales/[id]/materiales
// ===================================================================
// Lista y crea materiales dentro de un vale de salida.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { almacenValeRepository } from '@gestion/data/repositories/almacen'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { requerirEjercicioAbierto, validarPertenenciaEjercicio } from '@gestion/infraestructura/auth/authorization'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    const { id } = await params
    const vale = await almacenValeRepository.obtenerPorId(id)
    if (!vale) {
      return NextResponse.json({ error: 'Vale no encontrado' }, { status: 404 })
    }
    return NextResponse.json({ materiales: vale.materiales })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar materiales'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    const { id } = await params
    // SEC-02: el vale debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('valeSalida', id, sesion)
    if (!check.ok) return check.response
    // FLU-01: no se escribe en un ejercicio cerrado
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    const { codigo, descripcion, um, cantidad, observaciones } = body as {
      codigo?: string
      descripcion?: string
      um?: string
      cantidad?: number
      observaciones?: string
    }

    if (!codigo || !descripcion || !um || cantidad === undefined) {
      return NextResponse.json(
        { error: 'Código, descripción, UM y cantidad son obligatorios' },
        { status: 400 },
      )
    }

    const nuevo = await almacenValeRepository.agregarMaterial({
      valeId: id,
      codigo,
      descripcion,
      um,
      cantidad: Number(cantidad),
      observaciones: observaciones ?? null,
    })
    // v1.41.0: sello «Última edición» — agregar material edita el vale.
    await almacenValeRepository.registrarUltimaEdicion(id, sesion.usuarioId)

    return NextResponse.json({ material: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear material'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
