// ===================================================================
// API ROUTE: /api/expedientes/[id]/libro-obra/[anotacionId]
// ===================================================================
// PATCH: corrige el texto o la fecha de una anotación del Libro de
//        Obra (el folio NUNCA cambia — es el consecutivo del libro).
// DELETE: elimina la anotación (y su foto de Cloudinary).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { expedienteRepository } from '@gestion/data/repositories/expedientes'
import { eliminarArchivoCloudinary } from '@gestion/lib/cloudinary'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'
import { validarPertenenciaEjercicio } from '@gestion/infraestructura/auth/authorization'

/** Deriva el public_id de Cloudinary a partir de su URL segura. */
function publicIdDesdeUrl(url: string): string | null {
  try {
    const parte = url.split('/upload/')[1]
    if (!parte) return null
    return parte.replace(/^v\d+\//, '').replace(/\.[^.]+$/, '')
  } catch {
    return null
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; anotacionId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }
    const ejercicioAbierto = await requerirEjercicioAbierto(sesion)
    if (ejercicioAbierto) return ejercicioAbierto

    const { id: expedienteId, anotacionId } = await params
    // SEC-02: el expediente debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('expedienteObra', expedienteId, sesion)
    if (!check.ok) return check.response

    // SEC-02: la anotación debe pertenecer al expediente indicado
    const anotacion = await db.anotacionLibroObra.findUnique({
      where: { id: anotacionId },
      select: { expedienteId: true },
    })
    if (!anotacion || anotacion.expedienteId !== expedienteId) {
      return NextResponse.json({ error: 'Anotación no encontrada' }, { status: 404 })
    }

    const body = await request.json()
    const input: { fecha?: Date; descripcion?: string } = {}
    if (body.fecha !== undefined) input.fecha = new Date(body.fecha)
    if (body.descripcion !== undefined) {
      if (!body.descripcion?.trim()) {
        return NextResponse.json(
          { error: 'El texto de la anotación es obligatorio' },
          { status: 400 },
        )
      }
      input.descripcion = body.descripcion.trim()
    }

    await expedienteRepository.actualizarAnotacionLibroObra(anotacionId, input)
    // v1.40.0: sello «Última edición» — quien corrige anotaciones del libro.
    await expedienteRepository.registrarUltimaEdicion(expedienteId, sesion.usuarioId)
    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ error: 'Error al actualizar anotación' }, { status: 400 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; anotacionId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    }
    const { id: expedienteId, anotacionId } = await params
    // SEC-02: el expediente debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('expedienteObra', expedienteId, sesion)
    if (!check.ok) return check.response

    // SEC-02: la anotación debe pertenecer al expediente indicado
    const anotacion = await db.anotacionLibroObra.findUnique({
      where: { id: anotacionId },
      select: { expedienteId: true, adjuntoUrl: true },
    })
    if (!anotacion || anotacion.expedienteId !== expedienteId) {
      return NextResponse.json({ error: 'Anotación no encontrada' }, { status: 404 })
    }

    await expedienteRepository.eliminarAnotacionLibroObra(anotacionId)
    // Eliminar la foto de la página del libro físico de Cloudinary
    // (el publicId se deriva de la URL porque no se guarda en BD).
    if (anotacion.adjuntoUrl) {
      const publicId = publicIdDesdeUrl(anotacion.adjuntoUrl)
      if (publicId) {
        try {
          await eliminarArchivoCloudinary(publicId)
        } catch {
          console.warn('[API] No se pudo eliminar la foto de la anotación en Cloudinary')
        }
      }
    }
    // v1.40.0: sello «Última edición» — quien elimina anotaciones del libro.
    await expedienteRepository.registrarUltimaEdicion(expedienteId, sesion.usuarioId)
    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ error: 'Error al eliminar anotación' }, { status: 400 })
  }
}
