// ===================================================================
// API ROUTE: /api/auth/ejercicio
// ===================================================================
// Cambia el ejercicio contable de la sesión actual del usuario (sin
// afectar el estado "activo" global del ejercicio). Esto permite que
// cada usuario pueda visualizar datos de años anteriores o posteriores
// sin alterar la configuración global.
//
// POST -> actualiza el ejercicioId en la cookie de sesión (JWT)
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { obtenerSesionActual, establecerSesion, jtiSesionActual } from '@gestion/infraestructura/auth/session'
import { ejercicioRepository } from '@gestion/data/repositories'
import type { SesionUsuario } from '@suite/modulo-construchub/domain/types'

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const body = await request.json()
    const { ejercicioId } = body as { ejercicioId?: string }

    if (!ejercicioId) {
      return NextResponse.json(
        { error: 'Debe indicar ejercicioId' },
        { status: 400 },
      )
    }

    // Verificar que el ejercicio existe y no está cerrado.
    const ejercicio = await ejercicioRepository.obtenerPorId(ejercicioId)
    if (!ejercicio) {
      return NextResponse.json(
        { error: 'Ejercicio contable no encontrado' },
        { status: 404 },
      )
    }
    if (ejercicio.cerrado) {
      return NextResponse.json(
        { error: 'No se puede cambiar a un ejercicio cerrado' },
        { status: 400 },
      )
    }

    // Construir la nueva sesión con el ejercicio seleccionado.
    const nuevaSesion: SesionUsuario = {
      ...sesion,
      ejercicioId: ejercicio.id,
      ejercicioAnio: ejercicio.anio,
    }

    // Establecer la cookie actualizada RENOVANDO la misma sesión
    // persistente (mismo jti: no se multiplican sesiones válidas).
    const jti = await jtiSesionActual()
    await establecerSesion(nuevaSesion, jti ? { jtiExistente: jti } : undefined)

    return NextResponse.json({ sesion: nuevaSesion })
  } catch (error) {
    console.error('[API] Error al cambiar ejercicio de sesión:', error)
    return NextResponse.json(
      { error: 'Error al cambiar ejercicio' },
      { status: 500 },
    )
  }
}
