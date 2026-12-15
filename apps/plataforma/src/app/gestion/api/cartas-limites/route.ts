// ===================================================================
// API ROUTE: /api/cartas-limites
// ===================================================================
// GET  ?objetoObraId=ID -> lista cartas límite de un objeto
// POST -> crea una carta límite nueva (con validación Zod)
// ===================================================================
// NOTA: Devolvemos { cartas: [...] } / { carta: ... } directo (sin
// envolver en apiSuccess) porque los viewmodels esperan data.cartas
// directamente. La convención apiSuccess se reserva para nuevos
// endpoints que no rompan viewmodels existentes.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { cartaLimiteRepository } from '@gestion/data/repositories/cartas-limites'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { validarPertenenciaEjercicio, requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'
import { crearCartaLimiteSchema, formatZodErrors } from '@gestion/lib/validation-schemas'
import { logger } from '@gestion/lib/logger'

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    }
    const { searchParams } = new URL(request.url)
    const objetoObraId = searchParams.get('objetoObraId')
    if (!objetoObraId) {
      return NextResponse.json({ error: 'Falta objetoObraId' }, { status: 400 })
    }
    // SEC-02: el objeto debe pertenecer al ejercicio contable activo
    // (también en lectura: sin filtrar datos de otros años).
    if (!sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin ejercicio contable activo' }, { status: 400 })
    }
    const pertObjeto = await validarPertenenciaEjercicio('objetoObra', objetoObraId, sesion)
    if (!pertObjeto.ok) return pertObjeto.response

    const items = await cartaLimiteRepository.listarPorObjeto(objetoObraId)
    return NextResponse.json({ cartas: items })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al listar cartas límite'
    logger.exception('[API] Error al listar cartas límite', error)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json(
        { error: 'Sin sesión o ejercicio activo' },
        { status: 400 },
      )
    }

    const body = await request.json()
    const parsed = crearCartaLimiteSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Error de validación', details: formatZodErrors(parsed.error) },
        { status: 400 },
      )
    }
    const data = parsed.data

    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    // SEC-02: el objeto de obra destino debe pertenecer al ejercicio activo.
    const pertObjeto = await validarPertenenciaEjercicio('objetoObra', data.objetoObraId, sesion)
    if (!pertObjeto.ok) return pertObjeto.response

    const nuevo = await cartaLimiteRepository.crear({
      objetoObraId: data.objetoObraId,
      especialidad: data.especialidad,
      codigo: data.codigo,
      titulo: data.titulo,
      normaReferencia: data.normaReferencia,
      moneda: data.moneda,
      fechaEmision: data.fechaEmision ? new Date(data.fechaEmision) : null,
      elaboradoPor: data.elaboradoPor ?? null,
      aprobadoPor: data.aprobadoPor ?? null,
      estado: data.estado,
      observaciones: data.observaciones ?? null,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })
    return NextResponse.json({ carta: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al crear carta límite'
    logger.exception('[API] Error al crear carta límite', error)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
