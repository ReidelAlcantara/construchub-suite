// ===================================================================
// API ROUTE: /api/expedientes/objeto/[objetoObraId]
// ===================================================================
// Obtiene o crea el expediente de un objeto de obra específico.
// Si no existe, lo crea automáticamente.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { expedienteRepository } from '@gestion/data/repositories/expedientes'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { validarPertenenciaEjercicio } from '@gestion/infraestructura/auth/authorization'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ objetoObraId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    }

    const { objetoObraId } = await params

    // Intentar obtener el expediente existente
    let expediente = await expedienteRepository.obtenerPorObjetoObra(objetoObraId)

    // Si no existe, crearlo automáticamente
    if (!expediente) {
      expediente = await expedienteRepository.crear(objetoObraId)
    }

    if (!expediente) {
      return NextResponse.json(
        { error: 'No se pudo obtener ni crear el expediente' },
        { status: 500 },
      )
    }

    return NextResponse.json({ expediente })
  } catch (error) {
    console.error('[API] Error al obtener expediente:', error)
    return NextResponse.json({ error: 'Error al obtener expediente' }, { status: 500 })
  }
}

// Actualizar estado del expediente
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ objetoObraId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    }

    const { objetoObraId } = await params
    // SEC-02: el objeto debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('objetoObra', objetoObraId, sesion)
    if (!check.ok) return check.response
    const body = await request.json()
    const { estado, observaciones } = body as {
      estado?: 'ABIERTO' | 'EN_REVISION' | 'CERRADO'
      observaciones?: string
    }

    // Asegurar que exista
    let expediente = await expedienteRepository.obtenerPorObjetoObra(objetoObraId)
    if (!expediente) {
      expediente = await expedienteRepository.crear(objetoObraId)
    }
    if (!expediente) {
      return NextResponse.json({ error: 'Expediente no encontrado' }, { status: 404 })
    }

    if (estado) {
      await expedienteRepository.actualizarEstado(expediente.id, estado, observaciones)
      // v1.40.0: sello «Última edición» — quien cambia estado/observaciones.
      await expedienteRepository.registrarUltimaEdicion(expediente.id, sesion.usuarioId)
    }

    // Devolver el expediente actualizado
    const actualizado = await expedienteRepository.obtenerPorId(expediente.id)
    return NextResponse.json({ expediente: actualizado })
  } catch (error) {
    console.error('[API] Error al actualizar expediente:', error)
    return NextResponse.json({ error: 'Error al actualizar expediente' }, { status: 500 })
  }
}
