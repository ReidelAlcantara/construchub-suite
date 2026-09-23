// ===================================================================
// API ROUTE: /api/expedientes/[id]/documentos
// ===================================================================
// POST: agrega un documento al expediente.
// Acepta multipart/form-data (con archivo → Cloudinary) o JSON
// (con url/nombreArchivo ya existentes).
// Los documentos se crean progresivamente y alimentan la pantalla
// de expediente detallado del objeto de obra.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { expedienteRepository } from '@/data/repositories/expedientes'
import { subirArchivoCloudinary } from '@/lib/cloudinary'
import { obtenerSesionActual } from '@/infrastructure/auth/session'
import { requerirEjercicioAbierto } from '@/infrastructure/auth/authorization'
import { validarPertenenciaEjercicio } from '@/infrastructure/auth/authorization'
import type { TipoDocumentoExpediente } from '@/domain/types'

const MIME_PERMITIDOS = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]
const TAMANIO_MAX = 10 * 1024 * 1024 // 10 MB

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
    // SEC-02: el expediente debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('expedienteObra', expedienteId, sesion)
    if (!check.ok) return check.response
    const contentType = request.headers.get('content-type') ?? ''

    let tipo: string | undefined
    let titulo: string | undefined
    let descripcion: string | null = null
    let fecha: Date | undefined
    let url: string | null = null
    let nombreArchivo: string | null = null

    if (contentType.includes('multipart/form-data')) {
      // === Flujo con archivo: subir a Cloudinary ===
      const formData = await request.formData()
      tipo = (formData.get('tipo') as string | null) ?? undefined
      titulo = (formData.get('titulo') as string | null) ?? undefined
      descripcion = (formData.get('descripcion') as string | null)?.trim() || null
      const fechaStr = formData.get('fecha') as string | null
      fecha = fechaStr ? new Date(fechaStr) : undefined

      const archivo = formData.get('archivo') as File | null
      if (archivo && archivo instanceof File && archivo.size > 0) {
        if (!MIME_PERMITIDOS.includes(archivo.type)) {
          return NextResponse.json(
            { error: `Tipo no permitido: ${archivo.type}. Use PDF, JPEG, PNG, WebP o GIF.` },
            { status: 400 },
          )
        }
        if (archivo.size > TAMANIO_MAX) {
          return NextResponse.json(
            { error: `Archivo demasiado grande (máx ${TAMANIO_MAX / 1024 / 1024} MB)` },
            { status: 400 },
          )
        }
        const buffer = Buffer.from(await archivo.arrayBuffer())
        const resultado = await subirArchivoCloudinary({
          buffer,
          nombre: archivo.name,
          mimeType: archivo.type,
          carpeta: 'construchub/expedientes/documentos',
        })
        url = resultado.url
        nombreArchivo = archivo.name
      }
    } else {
      // === Flujo JSON sin archivo ===
      const body = await request.json()
      tipo = body.tipo
      titulo = body.titulo
      descripcion = body.descripcion?.trim() || null
      fecha = body.fecha ? new Date(body.fecha) : undefined
      url = body.url || null
      nombreArchivo = body.nombreArchivo || null
    }

    if (!tipo || !titulo) {
      return NextResponse.json(
        { error: 'Tipo y título son obligatorios' },
        { status: 400 },
      )
    }

    const nuevo = await expedienteRepository.agregarDocumento({
      expedienteId,
      tipo: tipo as TipoDocumentoExpediente,
      titulo: titulo.trim(),
      descripcion,
      fecha,
      url,
      nombreArchivo,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })

    return NextResponse.json({ documento: nuevo }, { status: 201 })
  } catch (error) {
    console.error('[API] Error al agregar documento:', error)
    return NextResponse.json({ error: 'Error al agregar documento' }, { status: 400 })
  }
}
