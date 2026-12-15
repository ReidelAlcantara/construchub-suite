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
import { db } from '@gestion/lib/db'
import { expedienteRepository } from '@gestion/data/repositories/expedientes'
import { subirArchivoCloudinary } from '@gestion/lib/cloudinary'
import { urlAnexoValida, ERROR_URL_ANEXO } from '@gestion/lib/validar-url-anexo'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'
import { validarPertenenciaEjercicio } from '@gestion/infraestructura/auth/authorization'
import type { TipoDocumentoExpediente } from '@suite/modulo-construchub/domain/types'
import type { ResultadoDocumento as TipoResultadoDocumento } from '@suite/modulo-construchub/domain/types'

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
    // v1.35.0: campos de la conformación del expediente
    let resultado: string | null = null
    let numero: string | null = null
    let refCertificacionId: string | null = null

    if (contentType.includes('multipart/form-data')) {
      // === Flujo con archivo: subir a Cloudinary ===
      const formData = await request.formData()
      tipo = (formData.get('tipo') as string | null) ?? undefined
      titulo = (formData.get('titulo') as string | null) ?? undefined
      descripcion = (formData.get('descripcion') as string | null)?.trim() || null
      const fechaStr = formData.get('fecha') as string | null
      fecha = fechaStr ? new Date(fechaStr) : undefined
      resultado = (formData.get('resultado') as string | null) || null
      numero = (formData.get('numero') as string | null)?.trim() || null
      refCertificacionId =
        (formData.get('refCertificacionId') as string | null) || null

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
      resultado = body.resultado ?? null
      numero = body.numero ?? null
      refCertificacionId = body.refCertificacionId ?? null
    }

    // v1.43.2: la URL por JSON (subida directa) debe ser de Cloudinary.
    if (!urlAnexoValida(url)) {
      return NextResponse.json({ error: ERROR_URL_ANEXO }, { status: 400 })
    }

    if (!tipo || !titulo) {
      return NextResponse.json(
        { error: 'Tipo y título son obligatorios' },
        { status: 400 },
      )
    }

    // v1.35.0: si el documento revisa una certificación (acta de
    // revisión), validar que la certificación pertenezca al mismo
    // OBJETO DE OBRA del expediente (vínculo real, no colado).
    if (refCertificacionId) {
      const certificacion = await db.certificacionObra.findUnique({
        where: { id: refCertificacionId },
        select: { objetoObraId: true },
      })
      const expediente = await db.expedienteObra.findUnique({
        where: { id: expedienteId },
        select: { objetoObraId: true },
      })
      if (!certificacion || !expediente || certificacion.objetoObraId !== expediente.objetoObraId) {
        return NextResponse.json(
          { error: 'La certificación indicada no pertenece al objeto de obra del expediente' },
          { status: 400 },
        )
      }
    }

    const nuevo = await expedienteRepository.agregarDocumento({
      expedienteId,
      tipo: tipo as TipoDocumentoExpediente,
      titulo: titulo.trim(),
      descripcion,
      fecha,
      url,
      nombreArchivo,
      resultado: (resultado ?? 'N_A') as TipoResultadoDocumento,
      numero,
      refCertificacionId,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })

    // v1.40.0: sello «Última edición» — quien agrega documentos/actas.
    await expedienteRepository.registrarUltimaEdicion(expedienteId, sesion.usuarioId)

    return NextResponse.json({ documento: nuevo }, { status: 201 })
  } catch (error) {
    console.error('[API] Error al agregar documento:', error)
    return NextResponse.json({ error: 'Error al agregar documento' }, { status: 400 })
  }
}
