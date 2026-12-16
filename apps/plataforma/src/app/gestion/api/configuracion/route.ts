// ===================================================================
// API ROUTE: /api/configuracion
// ===================================================================
// Gestión de items de configuración (listas desplegables).
// GET  -> lista todos los items del ejercicio activo (todos los tipos)
//         o filtra por ?tipo=CONSTRUCTOR usando query param
// POST -> crea un nuevo item de configuración
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import {
  listarTodaConfiguracionUseCase,
  listarConfiguracionUseCase,
  crearConfiguracionUseCase,
} from '@gestion/infraestructura/container'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'
import type { TipoConfiguracion } from '@suite/modulo-construchub/domain/types'

const TIPOS_VALIDOS: TipoConfiguracion[] = [
  'CONSTRUCTOR',
  'CLIENTE',
  'ENTIDAD_INVERSIONISTA',
  'ELABORADO_POR',
  'APROBADO_POR',
  'ENTREGADO_A',
  'SOLICITADO_POR',
  'SERVICIO',
  'FACTOR_CERTIFICACION',
  'ACTIVIDAD_EJECUCION',
]

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    // Si viene ?tipo=CONSTRUCTOR en la URL, filtrar por tipo.
    const { searchParams } = new URL(request.url)
    const tipo = searchParams.get('tipo') as TipoConfiguracion | null

    if (tipo) {
      if (!TIPOS_VALIDOS.includes(tipo)) {
        return NextResponse.json(
          { error: `Tipo inválido. Válidos: ${TIPOS_VALIDOS.join(', ')}` },
          { status: 400 },
        )
      }
      const items = await listarConfiguracionUseCase.ejecutar(tipo, sesion)
      return NextResponse.json({ items })
    }

    // Sin tipo → listar todos.
    const items = await listarTodaConfiguracionUseCase.ejecutar(sesion)
    return NextResponse.json({ items })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar configuración'
    console.error('[API] Error al listar configuración:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    // El caso de uso exige ejercicio activo; este guard lo valida antes
    // y bloquea si el ejercicio está cerrado.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    const body = await request.json()
    const { tipo, nombre, nit, factor, descripcion } = body as {
      tipo?: TipoConfiguracion
      nombre?: string
      nit?: string
      factor?: number | null
      descripcion?: string
    }

    if (!tipo || !TIPOS_VALIDOS.includes(tipo)) {
      return NextResponse.json(
        { error: `Tipo inválido. Válidos: ${TIPOS_VALIDOS.join(', ')}` },
        { status: 400 },
      )
    }
    if (!nombre || nombre.trim().length < 2) {
      return NextResponse.json(
        { error: 'El nombre debe tener al menos 2 caracteres' },
        { status: 400 },
      )
    }

    const nuevo = await crearConfiguracionUseCase.ejecutar(
      {
        tipo,
        nombre,
        nit: nit?.trim() || null,
        factor: factor !== undefined ? factor : null,
        descripcion: descripcion?.trim() || undefined,
      },
      sesion,
    )

    return NextResponse.json({ item: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear item'
    console.error('[API] Error al crear item de configuración:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
