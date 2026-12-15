// ===================================================================
// API ROUTE: /api/facturas-servicio
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { facturaServicioRepository } from '@gestion/data/repositories/facturas-servicio'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'
import type { CategoriaFacturaServicio } from '@suite/modulo-construchub/domain/types'

const CATEGORIAS_VALIDAS: CategoriaFacturaServicio[] = [
  'ALIMENTACION',
  'ALOJAMIENTO',
  'TAXICUBA',
  'TRANSCARGO',
  'EPROB',
  'MATERIALES_CONSTRUCCION',
  'ESCAMBRAY',
]

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }
    const { searchParams } = new URL(request.url)
    const categoria = searchParams.get('categoria') as CategoriaFacturaServicio | null
    const items = await facturaServicioRepository.listar(
      sesion.ejercicioId,
      categoria || undefined,
    )
    return NextResponse.json({ facturas: items })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }
    const body = await request.json()
    const { categoria, numeroFactura, fecha, monto, observaciones, servicioId } = body as {
      categoria?: CategoriaFacturaServicio
      numeroFactura?: string
      fecha?: string
      monto?: number
      observaciones?: string
      servicioId?: string
    }

    if (!categoria || !CATEGORIAS_VALIDAS.includes(categoria)) {
      return NextResponse.json({ error: 'Categoría inválida' }, { status: 400 })
    }
    if (!numeroFactura || !fecha || monto === undefined) {
      return NextResponse.json({ error: 'Número, fecha y monto son obligatorios' }, { status: 400 })
    }

    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    const nuevo = await facturaServicioRepository.crear({
      categoria,
      numeroFactura: numeroFactura.trim(),
      fecha: new Date(fecha),
      monto: Number(monto),
      observaciones: observaciones?.trim() || null,
      servicioId: servicioId || null,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })

    return NextResponse.json({ factura: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear factura'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
