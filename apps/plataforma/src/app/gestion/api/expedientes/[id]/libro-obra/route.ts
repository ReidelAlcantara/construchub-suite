// ===================================================================
// API ROUTE: POST /api/expedientes/[id]/libro-obra
// ===================================================================
// Crea una anotación del Libro de Obra (Res. 742/2000 MICONS).
// El folio consecutivo lo asigna el repositorio (sin huecos). La
// anotación puede anexar una foto/escaneo de la página del libro
// físico. Acepta multipart/form-data (con foto) o JSON.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { expedienteRepository } from '@gestion/data/repositories/expedientes'
import { subirArchivoCloudinary } from '@gestion/lib/cloudinary'
import { urlAnexoValida, ERROR_URL_ANEXO } from '@gestion/lib/validar-url-anexo'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'
import { validarPertenenciaEjercicio } from '@gestion/infraestructura/auth/authorization'

const MIME_PERMITIDOS = [
  'image/jpeg',
  'image/png',
  'image/webp',
]
const TAMANIO_MAX = 10 * 1024 * 1024 // 10 MB

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId || !sesion.nombre) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }
    const ejercicioAbierto = await requerirEjercicioAbierto(sesion)
    if (ejercicioAbierto) return ejercicioAbierto

    const { id: expedienteId } = await params
    // SEC-02: el expediente debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('expedienteObra', expedienteId, sesion)
    if (!check.ok) return check.response

    const contentType = request.headers.get('content-type') ?? ''

    let fecha: Date | undefined
    let descripcion: string | undefined
    let adjuntoUrl: string | null = null
    let adjuntoNombre: string | null = null

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      const fechaStr = formData.get('fecha') as string | null
      fecha = fechaStr ? new Date(fechaStr) : undefined
      descripcion = (formData.get('descripcion') as string | null) ?? undefined

      const archivo = formData.get('archivo') as File | null
      if (archivo && archivo instanceof File && archivo.size > 0) {
        if (!MIME_PERMITIDOS.includes(archivo.type)) {
          return NextResponse.json(
            { error: `Tipo no permitido: ${archivo.type}. Use JPEG, PNG o WebP.` },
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
          carpeta: 'construchub/expedientes/libro-obra',
        })
        adjuntoUrl = resultado.url
        adjuntoNombre = archivo.name
      }
    } else {
      const body = await request.json()
      fecha = body.fecha ? new Date(body.fecha) : undefined
      descripcion = body.descripcion
      // v1.43.2: subida directa del cliente — el archivo ya está en
      // Cloudinary; solo se registra la URL resultante.
      adjuntoUrl = body.adjuntoUrl ?? null
      adjuntoNombre = body.adjuntoNombre ?? null
    }

    // v1.43.2: la URL por JSON (subida directa) debe ser de Cloudinary.
    if (!urlAnexoValida(adjuntoUrl)) {
      return NextResponse.json({ error: ERROR_URL_ANEXO }, { status: 400 })
    }

    if (!descripcion?.trim()) {
      return NextResponse.json(
        { error: 'El texto de la anotación es obligatorio' },
        { status: 400 },
      )
    }

    const anotacion = await expedienteRepository.crearAnotacionLibroObra({
      expedienteId,
      fecha: fecha ?? new Date(),
      descripcion: descripcion.trim(),
      realizadaPorNombre: sesion.nombre,
      adjuntoUrl,
      adjuntoNombre,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })

    // v1.40.0: sello «Última edición» — quien escribe en el Libro de Obra.
    await expedienteRepository.registrarUltimaEdicion(expedienteId, sesion.usuarioId)

    return NextResponse.json({ anotacion }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear anotación'
    console.error('[API] Error al crear anotación del libro de obra:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
