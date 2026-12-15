// ===================================================================
// API ROUTE: POST /api/fotos-obra/[id]/apertura
// ===================================================================
// v1.41.0 — el sello «Última edición» llega a las Fotos de obra.
// Estampa al usuario actual como último en ABRIR la foto (abrir su
// lightbox en la galería). Lo llama el frontend (fire-and-forget).
// Las mutaciones (subir, editar descripción/periodo) estampan en sus
// propias rutas.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { validarPertenenciaEjercicio } from '@gestion/infraestructura/auth/authorization'

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    }

    const { id } = await params

    // SEC-02: la foto debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('fotoObra', id, sesion)
    if (!pertenencia.ok) return pertenencia.response

    // Sello de apertura: usuario + momento. Silencioso: jamás rompe.
    await db.fotoObra
      .update({
        where: { id },
        data: {
          ultimaEdicionUsuarioId: sesion.usuarioId,
          ultimaEdicionEn: new Date(),
        },
      })
      .catch(() => {})

    return NextResponse.json({ ok: true })
  } catch {
    // Fire-and-forget: la apertura JAMÁS debe fallar visible al usuario.
    return NextResponse.json({ ok: true })
  }
}
