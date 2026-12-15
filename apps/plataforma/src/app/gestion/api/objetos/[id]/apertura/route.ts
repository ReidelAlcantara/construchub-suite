// ===================================================================
// API ROUTE: POST /api/objetos/[id]/apertura
// ===================================================================
// v1.39.0 — "Última edición" en obras y objetos.
// Estampa al usuario actual como último en ABRIR el objeto de obra
// (y también a su obra madre, que alimenta la columna "Última
// edición" de la lista de obras). Lo llama el frontend
// (fire-and-forget) al abrir el detalle de un objeto.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { objetoObraRepository } from '@gestion/data/repositories'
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

    const { id: objetoId } = await params

    // SEC-02: el objeto debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('objetoObra', objetoId, sesion)
    if (!pertenencia.ok) return pertenencia.response

    // Sello de apertura: objeto + obra madre (usuario + momento).
    await objetoObraRepository.registrarUltimaEdicion(objetoId, sesion.usuarioId)

    return NextResponse.json({ ok: true })
  } catch {
    // Fire-and-forget: la apertura JAMÁS debe fallar visible al usuario.
    return NextResponse.json({ ok: true })
  }
}
