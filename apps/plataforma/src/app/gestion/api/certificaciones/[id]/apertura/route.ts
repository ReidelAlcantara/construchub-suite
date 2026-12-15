// ===================================================================
// API ROUTE: POST /api/certificaciones/[id]/apertura
// ===================================================================
// v1.40.0 — el sello «Última edición» llega a las Certificaciones.
// Estampa al usuario actual como último en ABRIR la certificación
// (abrir su diálogo de edición o sus adjuntos/escáner). Lo llama el
// frontend (fire-and-forget). Las mutaciones (crear, editar, marcar
// pagada, adjuntar escáner) estampan en sus propias rutas.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { certificacionRepository } from '@gestion/data/repositories/presupuestos'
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

    const { id } = await params

    // SEC-02: la certificación debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('certificacionObra', id, sesion)
    if (!pertenencia.ok) return pertenencia.response

    // Sello de apertura: usuario + momento.
    await certificacionRepository.registrarUltimaEdicion(id, sesion.usuarioId)

    return NextResponse.json({ ok: true })
  } catch {
    // Fire-and-forget: la apertura JAMÁS debe fallar visible al usuario.
    return NextResponse.json({ ok: true })
  }
}
