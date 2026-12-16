// ===================================================================
// API ROUTE: /api/almacen/ofertas
// ===================================================================
// Lista y crea ofertas comerciales.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { almacenOfertaRepository } from '@gestion/data/repositories/almacen'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { validarPertenenciaEjercicio, requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    if (!sesion.ejercicioId) {
      return NextResponse.json({ error: 'No hay ejercicio activo' }, { status: 400 })
    }
    const ofertas = await almacenOfertaRepository.listar(sesion.ejercicioId)
    return NextResponse.json({ ofertas })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar ofertas'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    if (!sesion.ejercicioId) {
      return NextResponse.json({ error: 'No hay ejercicio activo' }, { status: 400 })
    }

    const body = await request.json()
    const {
      fecha,
      observaciones,
      valeId,
      clienteId,
      elaboradoPorId,
      aprobadoPorId,
      obraId,
      objetoObraId,
    } = body as {
      fecha?: string
      observaciones?: string
      valeId?: string
      clienteId?: string
      elaboradoPorId?: string
      aprobadoPorId?: string
      obraId?: string
      objetoObraId?: string
    }

    if (!fecha || !valeId || !obraId) {
      return NextResponse.json(
        { error: 'Fecha, vale asociado y obra son obligatorios' },
        { status: 400 },
      )
    }

    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    // SEC-02: el vale y la obra referenciados deben pertenecer al
    // ejercicio contable activo (evita ofertas cruzadas entre años).
    const pertVale = await validarPertenenciaEjercicio('valeSalida', valeId, sesion)
    if (!pertVale.ok) return pertVale.response
    const pertObra = await validarPertenenciaEjercicio('obra', obraId, sesion)
    if (!pertObra.ok) return pertObra.response

    const nuevo = await almacenOfertaRepository.crear({
      fecha: new Date(fecha),
      observaciones: observaciones ?? null,
      valeId,
      clienteId: clienteId || null,
      elaboradoPorId: elaboradoPorId || null,
      aprobadoPorId: aprobadoPorId || null,
      obraId,
      objetoObraId: objetoObraId || null,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })

    return NextResponse.json({ oferta: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear oferta'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
