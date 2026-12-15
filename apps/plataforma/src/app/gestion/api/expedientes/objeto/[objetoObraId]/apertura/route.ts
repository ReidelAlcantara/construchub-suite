// ===================================================================
// API ROUTE: POST /api/expedientes/objeto/[objetoObraId]/apertura
// ===================================================================
// v1.40.0 — el sello «Última edición» llega a los Expedientes.
// Estampa al usuario actual como último en ABRIR la pantalla
// detallada del expediente del objeto. Si el expediente aún no
// existe, lo crea (get-or-create, como el GET de la misma ruta).
// Lo llama el frontend (fire-and-forget) al montar la pantalla
// detallada. Las mutaciones de cada sección estampan en sus rutas.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { expedienteRepository } from '@gestion/data/repositories/expedientes'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { validarPertenenciaEjercicio } from '@gestion/infraestructura/auth/authorization'

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ objetoObraId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const { objetoObraId } = await params

    // SEC-02: el objeto debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('objetoObra', objetoObraId, sesion)
    if (!pertenencia.ok) return pertenencia.response

    // Get-or-create + sello de apertura (usuario + momento).
    let expediente = await expedienteRepository.obtenerPorObjetoObra(objetoObraId)
    if (!expediente) {
      expediente = await expedienteRepository.crear(objetoObraId)
    }
    if (expediente) {
      await expedienteRepository.registrarUltimaEdicion(expediente.id, sesion.usuarioId)
    }

    return NextResponse.json({ ok: true })
  } catch {
    // Fire-and-forget: la apertura JAMÁS debe fallar visible al usuario.
    return NextResponse.json({ ok: true })
  }
}
