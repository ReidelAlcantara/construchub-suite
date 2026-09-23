// ===================================================================
// API ROUTE: PATCH /api/expedientes/[id]/solicitud
// ===================================================================
// Guarda o actualiza la Solicitud de Servicio del expediente.
// Acepta multipart/form-data (con archivo) o JSON (sin archivo).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { expedienteRepository } from '@/data/repositories/expedientes'
import { subirArchivoCloudinary } from '@/lib/cloudinary'
import { obtenerSesionActual } from '@/infrastructure/auth/session'
import { requerirEjercicioAbierto } from '@/infrastructure/auth/authorization'
import { validarPertenenciaEjercicio } from '@/infrastructure/auth/authorization'

const MIME_PERMITIDOS = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]
const TAMANIO_MAX = 10 * 1024 * 1024 // 10 MB

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    }

    const { id } = await params
    // SEC-02: el expediente debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('expedienteObra', id, sesion)
    if (!check.ok) return check.response
    const contentType = request.headers.get('content-type') ?? ''

    let input: Record<string, unknown> = {}

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      const fechaSolicitud = formData.get('fechaSolicitud') as string | null
      const alcanceTrabajos = formData.get('alcanceTrabajos') as string | null
      const descripcionObra = formData.get('descripcionObra') as string | null
      const archivo = formData.get('archivo') as File | null

      input.fechaSolicitud = fechaSolicitud ? new Date(fechaSolicitud) : null
      input.alcanceTrabajos = alcanceTrabajos || null
      input.descripcionObra = descripcionObra || null

      // Subir archivo a Cloudinary si viene
      if (archivo && archivo instanceof File) {
        if (!MIME_PERMITIDOS.includes(archivo.type)) {
          return NextResponse.json(
            { error: `Tipo no permitido: ${archivo.type}. Use PDF, JPEG, PNG o WebP.` },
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
          carpeta: 'construchub/expedientes/solicitudes',
        })
        input.docUrl = resultado.url
        input.docNombre = archivo.name
        input.docPublicId = resultado.publicId
      }
    } else {
      // JSON sin archivo
      const body = await request.json()
      input = {
        fechaSolicitud: body.fechaSolicitud ? new Date(body.fechaSolicitud) : null,
        alcanceTrabajos: body.alcanceTrabajos ?? null,
        descripcionObra: body.descripcionObra ?? null,
        docUrl: body.docUrl ?? null,
        docNombre: body.docNombre ?? null,
        docPublicId: body.docPublicId ?? undefined,
      }
    }

    const actualizado = await expedienteRepository.guardarSolicitud(id, input)
    return NextResponse.json({ expediente: actualizado })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al guardar solicitud'
    console.error('[API] Error al guardar solicitud:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
