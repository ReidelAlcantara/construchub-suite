// ===================================================================
// API ROUTE: POST /api/expedientes/[id]/representantes
// ===================================================================
// Crea la designación de un representante para la atención y control
// del objeto de obra (Fase 3): uno presentado por el INVERSIONISTA
// y otro por el CONSTRUCTOR. Cada designación anexa su documento
// (PDF o foto) y se vincula con la entidad de Configuración.
// Acepta multipart/form-data (con archivo → Cloudinary) o JSON.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { expedienteRepository } from '@gestion/data/repositories/expedientes'
import { subirArchivoCloudinary } from '@gestion/lib/cloudinary'
import { urlAnexoValida, ERROR_URL_ANEXO } from '@gestion/lib/validar-url-anexo'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'
import { validarPertenenciaEjercicio } from '@gestion/infraestructura/auth/authorization'
import type { RolRepresentante } from '@suite/modulo-construchub/domain/types'

const MIME_PERMITIDOS = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]
const TAMANIO_MAX = 10 * 1024 * 1024 // 10 MB

const ROLES_VALIDOS: RolRepresentante[] = ['INVERSIONISTA', 'CONSTRUCTOR']

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }
    const ejercicioAbierto = await requerirEjercicioAbierto(sesion)
    if (ejercicioAbierto) return ejercicioAbierto

    const { id: expedienteId } = await params
    // SEC-02: el expediente debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('expedienteObra', expedienteId, sesion)
    if (!check.ok) return check.response

    const contentType = request.headers.get('content-type') ?? ''

    let rol: RolRepresentante | undefined
    let entidadItemId: string | null = null
    let entidadNombre: string | undefined
    let representanteNombre: string | undefined
    let cargo: string | null = null
    let fechaDesignacion: Date | null = null
    let observaciones: string | null = null
    let docUrl: string | null = null
    let docNombre: string | null = null
    let docPublicId: string | null = null

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      rol = (formData.get('rol') as string | null) as RolRepresentante | undefined
      entidadItemId = (formData.get('entidadItemId') as string | null) || null
      entidadNombre = (formData.get('entidadNombre') as string | null) ?? undefined
      representanteNombre =
        (formData.get('representanteNombre') as string | null) ?? undefined
      const cargoStr = formData.get('cargo') as string | null
      cargo = cargoStr?.trim() || null
      const fecha = formData.get('fechaDesignacion') as string | null
      fechaDesignacion = fecha ? new Date(fecha) : null
      const obs = formData.get('observaciones') as string | null
      observaciones = obs?.trim() || null

      const archivo = formData.get('archivo') as File | null
      if (archivo && archivo instanceof File && archivo.size > 0) {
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
          carpeta: 'construchub/expedientes/representantes',
        })
        docUrl = resultado.url
        docNombre = archivo.name
        docPublicId = resultado.publicId
      }
    } else {
      const body = await request.json()
      rol = body.rol
      entidadItemId = body.entidadItemId ?? null
      entidadNombre = body.entidadNombre
      representanteNombre = body.representanteNombre
      cargo = body.cargo ?? null
      fechaDesignacion = body.fechaDesignacion ? new Date(body.fechaDesignacion) : null
      observaciones = body.observaciones ?? null
      // v1.43.2: subida directa del cliente — el archivo ya está en
      // Cloudinary; solo se registra la URL resultante.
      docUrl = body.docUrl ?? null
      docNombre = body.docNombre ?? null
      docPublicId = body.docPublicId ?? null
    }

    // v1.43.2: la URL por JSON (subida directa) debe ser de Cloudinary.
    if (!urlAnexoValida(docUrl)) {
      return NextResponse.json({ error: ERROR_URL_ANEXO }, { status: 400 })
    }

    if (!rol || !ROLES_VALIDOS.includes(rol)) {
      return NextResponse.json(
        { error: 'El rol debe ser INVERSIONISTA o CONSTRUCTOR' },
        { status: 400 },
      )
    }
    if (!entidadNombre?.trim() || !representanteNombre?.trim()) {
      return NextResponse.json(
        { error: 'La entidad y el representante son obligatorios' },
        { status: 400 },
      )
    }

    const representante = await expedienteRepository.crearRepresentante({
      expedienteId,
      rol,
      entidadItemId,
      entidadNombre: entidadNombre.trim(),
      representanteNombre: representanteNombre.trim(),
      cargo,
      fechaDesignacion,
      observaciones,
      docUrl,
      docNombre,
      docPublicId,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })

    // v1.40.0: sello «Última edición» — quien designa representantes.
    await expedienteRepository.registrarUltimaEdicion(expedienteId, sesion.usuarioId)

    return NextResponse.json({ representante }, { status: 201 })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al crear representante'
    console.error('[API] Error al crear representante:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
