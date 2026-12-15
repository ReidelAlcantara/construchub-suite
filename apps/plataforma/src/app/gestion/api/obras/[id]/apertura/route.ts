// ===================================================================
// API ROUTE: POST /api/obras/[id]/apertura
// ===================================================================
// v1.39.0 — columna "Última edición" de la lista de obras.
// Estampa al usuario actual como último en ABRIR la obra. Lo llama
// el frontend (fire-and-forget) al navegar del listado al detalle de
// la obra. Es silencioso: nunca bloquea la navegación.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { obraRepository } from '@gestion/data/repositories'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { validarPertenenciaEjercicio } from '@gestion/infraestructura/auth/authorization'

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const { id: obraId } = await params

    // SEC-02: la obra debe pertenecer al ejercicio contable activo.
    // (Si no pertenece, no hay nada que estampar.)
    const pertenencia = await validarPertenenciaEjercicio('obra', obraId, sesion)
    if (!pertenencia.ok) return pertenencia.response

    // Sello de apertura: usuario + momento.
    await obraRepository.registrarUltimaEdicion(obraId, sesion.usuarioId)

    return NextResponse.json({ ok: true })
  } catch {
    // Fire-and-forget: la apertura JAMÁS debe fallar visible al usuario.
    return NextResponse.json({ ok: true })
  }
}
