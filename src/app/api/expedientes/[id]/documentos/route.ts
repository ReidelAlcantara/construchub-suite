// ===================================================================
// API ROUTE: /api/expedientes/[id]/documentos
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { expedienteRepository } from '@/data/repositories/expedientes'
import { obtenerSesionActual } from '@/infrastructure/auth/session'
import type { TipoDocumentoExpediente } from '@/domain/types'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }

    const { id: expedienteId } = await params
    const body = await request.json()
    const { tipo, titulo, descripcion, fecha, url, nombreArchivo } = body as {
      tipo?: TipoDocumentoExpediente
      titulo?: string
      descripcion?: string
      fecha?: string
      url?: string
      nombreArchivo?: string
    }

    if (!tipo || !titulo) {
      return NextResponse.json(
        { error: 'Tipo y título son obligatorios' },
        { status: 400 },
      )
    }

    const nuevo = await expedienteRepository.agregarDocumento({
      expedienteId,
      tipo,
      titulo: titulo.trim(),
      descripcion: descripcion?.trim() || null,
      fecha: fecha ? new Date(fecha) : undefined,
      url: url || null,
      nombreArchivo: nombreArchivo || null,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })

    return NextResponse.json({ documento: nuevo }, { status: 201 })
  } catch (error) {
    console.error('[API] Error al agregar documento:', error)
    return NextResponse.json({ error: 'Error al agregar documento' }, { status: 400 })
  }
}
