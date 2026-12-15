// ===================================================================
// API ROUTE: POST /api/almacen/vales/[id]/apertura
// ===================================================================
// v1.41.0 — el sello «Última edición» llega a los Vales de salida.
// Estampa al usuario actual como último en ABRIR el vale (abrir su
// diálogo de edición o su visor de adjuntos/escáner). Lo llama el
// frontend (fire-and-forget). Las mutaciones (crear, editar, cambiar
// estado, tocar materiales) estampan en sus propias rutas.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { almacenValeRepository } from '@gestion/data/repositories/almacen'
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

    // SEC-02: el vale debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('valeSalida', id, sesion)
    if (!pertenencia.ok) return pertenencia.response

    // Sello de apertura: usuario + momento.
    await almacenValeRepository.registrarUltimaEdicion(id, sesion.usuarioId)

    return NextResponse.json({ ok: true })
  } catch {
    // Fire-and-forget: la apertura JAMÁS debe fallar visible al usuario.
    return NextResponse.json({ ok: true })
  }
}
