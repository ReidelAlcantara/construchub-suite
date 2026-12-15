// ===================================================================
// API ROUTE: /api/fotos-obra/[id]
// ===================================================================
// DELETE -> elimina una foto (de Cloudinary y de la BD)
// PATCH  -> actualiza descripción/periodo
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { eliminarArchivoCloudinary } from '@gestion/lib/cloudinary'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  validarPertenenciaHijo,
  validarPertenenciaAdjunto,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    }

    const { id } = await params
    // SEC-02: el recurso debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('fotoObra', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    const foto = await db.fotoObra.findUnique({ where: { id } })
    if (!foto) {
      return NextResponse.json({ error: 'Foto no encontrada' }, { status: 404 })
    }

    // Eliminar de Cloudinary
    if (foto.publicId) {
      try {
        await eliminarArchivoCloudinary(foto.publicId)
      } catch {
        console.warn('No se pudo eliminar de Cloudinary')
      }
    }

    await db.fotoObra.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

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
    // SEC-02: el recurso debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('fotoObra', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    const { descripcion, periodo } = body as {
      descripcion?: string
      periodo?: 'SEMANAL' | 'MENSUAL' | 'DETALLADO'
    }

    const data: Record<string, unknown> = {}
    if (descripcion !== undefined) data.descripcion = descripcion || null
    if (periodo) data.periodo = periodo
    // v1.41.0: sello «Última edición» — quien edita la foto
    // (descripción/periodo) queda estampado.
    data.ultimaEdicionUsuarioId = sesion.usuarioId
    data.ultimaEdicionEn = new Date()

    const actualizada = await db.fotoObra.update({
      where: { id },
      data,
    })

    return NextResponse.json({ foto: actualizada })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
