// ===================================================================
// API ROUTE: /api/almacen/vales
// ===================================================================
// Lista y crea vales de salida del almacén.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { almacenValeRepository, inventarioRepository } from '@/data/repositories/almacen'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    if (!sesion.ejercicioId) {
      return NextResponse.json({ error: 'No hay ejercicio activo' }, { status: 400 })
    }
    const vales = await almacenValeRepository.listar(sesion.ejercicioId)
    return NextResponse.json({ vales })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar vales'
    console.error('[API] Error al listar vales:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    if (!sesion.ejercicioId) {
      return NextResponse.json({ error: 'No hay ejercicio activo' }, { status: 400 })
    }

    const body = await request.json()
    const {
      fecha,
      observaciones,
      clienteId,
      entregadoAId,
      solicitadoPorId,
      elaboradoPorId,
      aprobadoPorId,
      obraId,
      objetoObraId,
      materiales,
    } = body as {
      fecha?: string
      observaciones?: string
      clienteId?: string
      entregadoAId?: string
      solicitadoPorId?: string
      elaboradoPorId?: string
      aprobadoPorId?: string
      obraId?: string
      objetoObraId?: string
      materiales?: Array<{
        referencia: string
        descripcion: string
        um: string
        cantidad: number
        costoMN: number
      }>
    }

    if (!fecha || !obraId) {
      return NextResponse.json(
        { error: 'Fecha y obra son obligatorios' },
        { status: 400 },
      )
    }

    // === Crear el vale ===
    const nuevo = await almacenValeRepository.crear({
      fecha: new Date(fecha),
      observaciones: observaciones ?? null,
      clienteId: clienteId || null,
      entregadoAId: entregadoAId || null,
      solicitadoPorId: solicitadoPorId || null,
      elaboradoPorId: elaboradoPorId || null,
      aprobadoPorId: aprobadoPorId || null,
      obraId,
      objetoObraId: objetoObraId || null,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })

    // === Si hay materiales, agregarlos al vale y descontar inventario ===
    if (materiales && materiales.length > 0) {
      for (const mat of materiales) {
        // Agregar el material al vale
        await almacenValeRepository.agregarMaterial({
          valeId: nuevo.id,
          codigo: mat.referencia,
          descripcion: mat.descripcion,
          um: mat.um,
          cantidad: mat.cantidad,
          observaciones: `${mat.costoMN.toFixed(2)} CUP`,
        })

        // Descontar del inventario
        await inventarioRepository.descontar(
          mat.referencia,
          sesion.ejercicioId!,
          mat.cantidad,
        )
      }
    }

    return NextResponse.json({ vale: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear vale'
    console.error('[API] Error al crear vale:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
