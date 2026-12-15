// ===================================================================
// API ROUTE: /api/presupuestos
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { presupuestoRepository } from '@gestion/data/repositories/presupuestos'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'
import { crearPresupuestoSchema } from '@gestion/lib/validation-schemas'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }
    const items = await presupuestoRepository.listar(sesion.ejercicioId)
    return NextResponse.json({ presupuestos: items })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar presupuestos'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }
    // FLU-01: no se escribe en un ejercicio cerrado
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    // === SEC-04: whitelist Zod — antes se propagaba ...body crudo al
    // repositorio (estado, ids, campos de BD podían inyectarse) ===
    const parsed = crearPresupuestoSchema.safeParse(body)
    if (!parsed.success) {
      const detalle = parsed.error.issues[0]?.message ?? 'Datos inválidos'
      return NextResponse.json({ error: detalle }, { status: 400 })
    }
    const nuevo = await presupuestoRepository.crear({
      ...parsed.data,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })
    return NextResponse.json({ presupuesto: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear presupuesto'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
