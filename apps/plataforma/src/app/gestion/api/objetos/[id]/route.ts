// ===================================================================
// API ROUTE: /api/objetos/[id]
// ===================================================================
// Operaciones sobre un objeto de obra específico:
// PATCH  -> actualiza los datos del objeto (incluyendo valores financieros)
// DELETE -> elimina el objeto
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import {
  actualizarObjetoObraUseCase,
  eliminarObjetoObraUseCase,
} from '@gestion/infraestructura/container'
import { objetoObraRepository } from '@gestion/data/repositories'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  validarPertenenciaHijo,
  validarPertenenciaAdjunto,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const { id } = await params
    // SEC-02: el recurso debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('objetoObra', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    const body = await request.json()

    // Datos básicos (opcionales en PATCH).
    const input: {
      nombre?: string
      constructorContratado?: string
      numeroContrato?: string
      constructorNit?: string | null
      entidadInversionistaNombre?: string | null
      entidadInversionistaNit?: string | null
      valoresFinancieros?: Record<string, number | null>
    } = {}

    if (body.nombre !== undefined) input.nombre = body.nombre
    if (body.constructorContratado !== undefined)
      input.constructorContratado = body.constructorContratado
    if (body.numeroContrato !== undefined) input.numeroContrato = body.numeroContrato
    if (body.constructorNit !== undefined) input.constructorNit = body.constructorNit
    if (body.entidadInversionistaNombre !== undefined)
      input.entidadInversionistaNombre = body.entidadInversionistaNombre
    if (body.entidadInversionistaNit !== undefined)
      input.entidadInversionistaNit = body.entidadInversionistaNit

    // Recolectar valores financieros.
    // Pueden venir en body.valoresFinancieros o directamente en body.
    const camposFin = [
      'valorContratoInicial',
      'suplemento1',
      'suplemento2',
      'suplemento3',
      'suplemento4',
    ] as const

    const fuenteValores = body.valoresFinancieros ?? body
    const valoresFinancieros: Record<string, number | null> = {}
    for (const campo of camposFin) {
      if (fuenteValores[campo] !== undefined) {
        const val = fuenteValores[campo]
        // Limpiar separadores de miles si vienen como string formateado
        if (typeof val === 'string') {
          const limpio = val.replace(/[,\s]/g, '')
          const num = parseFloat(limpio)
          valoresFinancieros[campo] = Number.isNaN(num) ? null : num
        } else {
          valoresFinancieros[campo] = val
        }
      }
    }
    if (Object.keys(valoresFinancieros).length > 0) {
      input.valoresFinancieros = valoresFinancieros
    }

    const actualizado = await actualizarObjetoObraUseCase.ejecutar(id, input, sesion)

    // v1.39.0: sello de "última edición" — quién acaba de modificar el
    // objeto (y su obra madre).
    await objetoObraRepository.registrarUltimaEdicion(id, sesion.usuarioId)

    return NextResponse.json({ objeto: actualizado })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al actualizar objeto'
    console.error('[API] Error al actualizar objeto:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const { id } = await params
    await eliminarObjetoObraUseCase.ejecutar(id, sesion)

    // v1.39.0: la obra madre queda "editada" por quien eliminó el objeto
    // (el sello del objeto mismo lo conserva para auditoría). Silencioso.
    await objetoObraRepository.registrarUltimaEdicion(id, sesion.usuarioId)

    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar objeto'
    console.error('[API] Error al eliminar objeto:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
