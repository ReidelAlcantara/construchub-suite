// ===================================================================
// API ROUTE: /api/expedientes/[id]/representantes/[repId]
// ===================================================================
// DELETE: elimina una designación de representante (y su documento
//         de Cloudinary).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { expedienteRepository } from '@gestion/data/repositories/expedientes'
import { eliminarArchivoCloudinary } from '@gestion/lib/cloudinary'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { validarPertenenciaEjercicio } from '@gestion/infraestructura/auth/authorization'

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; repId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    }
    const { id: expedienteId, repId } = await params
    // SEC-02: el expediente debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('expedienteObra', expedienteId, sesion)
    if (!check.ok) return check.response

    // SEC-02: la designación debe pertenecer al expediente indicado
    const representante = await db.representanteDesignado.findUnique({
      where: { id: repId },
      select: { expedienteId: true, docPublicId: true },
    })
    if (!representante || representante.expedienteId !== expedienteId) {
      return NextResponse.json({ error: 'Designación no encontrada' }, { status: 404 })
    }

    await expedienteRepository.eliminarRepresentante(repId)
    if (representante.docPublicId) {
      try {
        await eliminarArchivoCloudinary(representante.docPublicId)
      } catch {
        console.warn('[API] No se pudo eliminar el documento del representante en Cloudinary')
      }
    }
    // v1.40.0: sello «Última edición» — quien elimina representantes.
    await expedienteRepository.registrarUltimaEdicion(expedienteId, sesion.usuarioId)
    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ error: 'Error al eliminar representante' }, { status: 400 })
  }
}
