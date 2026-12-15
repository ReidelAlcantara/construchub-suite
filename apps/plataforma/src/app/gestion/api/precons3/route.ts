// ===================================================================
// API ROUTE: /api/precons3
// ===================================================================
// GET  -> lista modelos PRECONS 3 del ejercicio (con ?objetoObraId=)
// POST -> crea/actualiza un modelo PRECONS 3
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { validarPertenenciaEjercicio, requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'
import type { Decimal } from '@prisma/client/runtime/client'

type TipoModelo = 'CONTRATO_INICIAL' | 'SUPLEMENTO_1' | 'SUPLEMENTO_2' | 'SUPLEMENTO_3' | 'SUPLEMENTO_4'

function mapModelo(p: {
  id: string
  tipo: string
  objetoObraId: string
  fila1: Decimal | null; fila2: Decimal | null; fila3: Decimal | null
  fila4: Decimal | null; fila5: Decimal | null; fila6: Decimal | null
  fila7: Decimal | null; fila8: Decimal | null; fila9: Decimal | null
  fila10: Decimal | null; fila11: Decimal | null; fila12: Decimal | null
  fila13: Decimal | null; fila14: Decimal | null; fila15: Decimal | null
  fila16: Decimal | null; fila17: Decimal | null; fila18: Decimal | null
  fila19: Decimal | null; fila20: Decimal | null; fila21: Decimal | null
  fila22: Decimal | null
  observaciones: string | null
  createdAt: Date; updatedAt: Date
}) {
  const toNum = (d: Decimal | null) => d ? Number(d) : null
  return {
    id: p.id,
    tipo: p.tipo as TipoModelo,
    objetoObraId: p.objetoObraId,
    filas: {
      fila1: toNum(p.fila1), fila2: toNum(p.fila2), fila3: toNum(p.fila3),
      fila4: toNum(p.fila4), fila5: toNum(p.fila5), fila6: toNum(p.fila6),
      fila7: toNum(p.fila7), fila8: toNum(p.fila8), fila9: toNum(p.fila9),
      fila10: toNum(p.fila10), fila11: toNum(p.fila11), fila12: toNum(p.fila12),
      fila13: toNum(p.fila13), fila14: toNum(p.fila14), fila15: toNum(p.fila15),
      fila16: toNum(p.fila16), fila17: toNum(p.fila17), fila18: toNum(p.fila18),
      fila19: toNum(p.fila19), fila20: toNum(p.fila20), fila21: toNum(p.fila21),
      fila22: toNum(p.fila22),
    },
    observaciones: p.observaciones,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }
}

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const objetoObraId = searchParams.get('objetoObraId')

    const where: Record<string, unknown> = { ejercicioId: sesion.ejercicioId }
    if (objetoObraId) where.objetoObraId = objetoObraId

    const modelos = await db.modeloPrecons3.findMany({
      where,
      orderBy: { tipo: 'asc' },
    })

    return NextResponse.json({ modelos: modelos.map(mapModelo) })
  } catch (error) {
    return NextResponse.json({ error: 'Error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }

    const body = await request.json()
    const { objetoObraId, tipo, filas, observaciones } = body as {
      objetoObraId?: string
      tipo?: TipoModelo
      filas?: Record<string, number | null>
      observaciones?: string
    }

    if (!objetoObraId || !tipo) {
      return NextResponse.json({ error: 'objetoObraId y tipo son obligatorios' }, { status: 400 })
    }

    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    // SEC-02: el objeto de obra destino debe pertenecer al ejercicio
    // activo (cubre tanto el alta como el upsert).
    const pertObjeto = await validarPertenenciaEjercicio('objetoObra', objetoObraId, sesion)
    if (!pertObjeto.ok) return pertObjeto.response

    const data: Record<string, unknown> = {
      tipo,
      objetoObraId,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
      observaciones: observaciones ?? null,
    }

    // Mapear filas (22 filas)
    for (let i = 1; i <= 22; i++) {
      const key = `fila${i}`
      if (filas && filas[key] !== undefined) {
        data[key] = filas[key] !== null ? filas[key] : null
      }
    }

    // Upsert: si ya existe un modelo para este objeto+tipo, actualizar
    const existente = await db.modeloPrecons3.findUnique({
      where: { objetoObraId_tipo: { objetoObraId, tipo } },
    })

    let modelo
    if (existente) {
      modelo = await db.modeloPrecons3.update({
        where: { id: existente.id },
        data: data as never,
      })
    } else {
      modelo = await db.modeloPrecons3.create({ data: data as never })
    }

    return NextResponse.json({ modelo: mapModelo(modelo) }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al guardar'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
