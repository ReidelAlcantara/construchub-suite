// ===================================================================
// API ROUTE: PATCH /api/expedientes/[id]/contrato
// ===================================================================
// Guarda o actualiza el Contrato de Ejecución de Obra del expediente.
// El constructor y número de contrato se toman automáticamente del
// ObjetoObra vinculado (no se pueden cambiar aquí).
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
      const fechaFirma = formData.get('fechaFirma') as string | null
      const valorContrato = formData.get('valorContrato') as string | null
      const plazoEjecucion = formData.get('plazoEjecucion') as string | null
      const fechaInicio = formData.get('fechaInicio') as string | null
      const fechaFin = formData.get('fechaFin') as string | null
      const archivo = formData.get('archivo') as File | null

      input.fechaFirma = fechaFirma ? new Date(fechaFirma) : null
      input.valorContrato = valorContrato ? parseFloat(valorContrato.replace(/[,\s]/g, '')) : null
      input.plazoEjecucion = plazoEjecucion ? parseInt(plazoEjecucion, 10) : null
      input.fechaInicio = fechaInicio ? new Date(fechaInicio) : null
      input.fechaFin = fechaFin ? new Date(fechaFin) : null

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
        valorContrato: body.valorContrato ?? null,
        plazoEjecucion: body.plazoEjecucion ?? null,
        fechaInicio: body.fechaInicio ? new Date(body.fechaInicio) : null,
        fechaFin: body.fechaFin ? new Date(body.fechaFin) : null,
        docUrl: body.docUrl ?? null,
        docNombre: body.docNombre ?? null,
        docPublicId: body.docPublicId ?? undefined,
      }
    }

    const actualizado = await expedienteRepository.guardarContrato(id, input)
    return NextResponse.json({ expediente: actualizado })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al guardar contrato'
    console.error('[API] Error al guardar contrato:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
