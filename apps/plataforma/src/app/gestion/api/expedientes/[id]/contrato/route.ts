// ===================================================================
// API ROUTE: PATCH /api/expedientes/[id]/contrato
// ===================================================================
// Guarda o actualiza el Contrato de Ejecución de Obra del expediente.
// v1.36.0: VALOR, PLAZO Y FECHAS YA NO SE REGISTRAN AQUÍ — son los
// mismos del registro del OBJETO DE OBRA (constructor, Nº de contrato,
// valor total contratado con suplementos y plazo del cronograma), que
// se muestran vinculados en la Fase 2. Aquí solo se registran:
//   - fechaFirma: fecha de firma del contrato
//   - archivo: el contrato anexo (PDF o foto, a Cloudinary)
// Acepta multipart/form-data (con archivo) o JSON (sin archivo).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { expedienteRepository } from '@gestion/data/repositories/expedientes'
import { subirArchivoCloudinary } from '@gestion/lib/cloudinary'
import { urlAnexoValida, ERROR_URL_ANEXO } from '@gestion/lib/validar-url-anexo'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { validarPertenenciaEjercicio } from '@gestion/infraestructura/auth/authorization'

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
      const fechaFirma = formData.get('fechaFirma') as string | null
      const archivo = formData.get('archivo') as File | null

      input.fechaFirma = fechaFirma ? new Date(fechaFirma) : null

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
          carpeta: 'construchub/expedientes/contratos',
        })
        input.docUrl = resultado.url
        input.docNombre = archivo.name
        input.docPublicId = resultado.publicId
      }
    } else {
      // JSON sin archivo
      const body = await request.json()
      input = {
        fechaFirma: body.fechaFirma ? new Date(body.fechaFirma) : null,
        docUrl: body.docUrl ?? null,
        docNombre: body.docNombre ?? null,
        docPublicId: body.docPublicId ?? undefined,
      }
    }

    // v1.43.2: la URL por JSON (subida directa) debe ser de Cloudinary.
    if (!urlAnexoValida((input.docUrl as string | null | undefined) ?? null)) {
      return NextResponse.json({ error: ERROR_URL_ANEXO }, { status: 400 })
    }

    const actualizado = await expedienteRepository.guardarContrato(id, input)
    // v1.40.0: sello «Última edición» — quien guarda el contrato firmado.
    await expedienteRepository.registrarUltimaEdicion(id, sesion.usuarioId)
    return NextResponse.json({ expediente: actualizado })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al guardar contrato'
    console.error('[API] Error al guardar contrato:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
