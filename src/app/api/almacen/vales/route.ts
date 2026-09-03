// ===================================================================
// API ROUTE: /api/almacen/vales
// ===================================================================
// Lista y crea vales de salida del almacén.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { almacenValeRepository, inventarioRepository } from '@/data/repositories/almacen'
import { obtenerSesionActual } from '@/infrastructure/auth/session'
import { requerirEjercicioAbierto } from '@/infrastructure/auth/authorization'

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
    // FLU-01: no se escribe en un ejercicio cerrado
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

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
    // Optimización: usar agregarMaterialesLote + descontarLote para reducir
    // de 2N queries a 2 queries fijas (1 createMany + 1 transacción).
    if (materiales && materiales.length > 0) {
      // Insertar todos los materiales en una sola query (createMany)
      await almacenValeRepository.agregarMaterialesLote({
        valeId: nuevo.id,
        materiales: materiales.map((mat: {
          referencia: string
          descripcion: string
          um: string
          cantidad: number
          costoMN: number
        }) => ({
          codigo: mat.referencia,
          descripcion: mat.descripcion,
          um: mat.um,
          cantidad: mat.cantidad,
          observaciones: `${mat.costoMN.toFixed(2)} CUP`,
        })),
      })

      // Descontar todas las referencias en una sola transacción
      await inventarioRepository.descontarLote(
        materiales.map((mat: {
          referencia: string
          cantidad: number
        }) => ({
          referencia: mat.referencia,
          cantidad: mat.cantidad,
        })),
        sesion.ejercicioId!,
      )
    }

    return NextResponse.json({ vale: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear vale'
    console.error('[API] Error al crear vale:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
