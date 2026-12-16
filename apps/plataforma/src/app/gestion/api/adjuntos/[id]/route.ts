// ===================================================================
// API ROUTE: /api/adjuntos/[id]
// ===================================================================
// Elimina un adjunto (de Cloudinary y de la BD).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { adjuntoDocumentoRepository } from '@gestion/data/repositories/adjuntos'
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
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const { id } = await params
    // SEC-02: el adjunto debe referenciar un documento del ejercicio activo.
    const pertenencia = await validarPertenenciaAdjunto(id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    const adjunto = await adjuntoDocumentoRepository.obtenerPorId(id)
    if (!adjunto) {
      return NextResponse.json({ error: 'Adjunto no encontrado' }, { status: 404 })
    }

    // Eliminar de Cloudinary (si tiene publicId)
    if (adjunto.publicId) {
      try {
        await eliminarArchivoCloudinary(adjunto.publicId)
      } catch {
        // No bloqueamos la eliminación en BD si falla la de Cloudinary
        // (puede que ya haya sido eliminado o el publicId sea inválido)
        console.warn(`No se pudo eliminar ${adjunto.publicId} de Cloudinary`)
      }
    }

    // Eliminar de la BD
    await adjuntoDocumentoRepository.eliminar(id)

    // v1.40.0/v1.41.0: eliminar el escáner de una certificación o de un
    // vale también cuenta como edición del mismo → refresca su sello.
    if (adjunto.refTipo === 'CERTIFICACION_OBRA' && adjunto.refId) {
      await db.certificacionObra
        .update({
          where: { id: adjunto.refId },
          data: {
            ultimaEdicionUsuarioId: sesion.usuarioId,
            ultimaEdicionEn: new Date(),
          },
        })
        .catch(() => {
          // Silencioso: el sello es informativo, jamás rompe el borrado.
        })
    } else if (adjunto.refTipo === 'VALE_SALIDA' && adjunto.refId) {
      await db.valeSalida
        .update({
          where: { id: adjunto.refId },
          data: {
            ultimaEdicionUsuarioId: sesion.usuarioId,
            ultimaEdicionEn: new Date(),
          },
        })
        .catch(() => {
          // Silencioso: el sello es informativo, jamás rompe el borrado.
        })
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
