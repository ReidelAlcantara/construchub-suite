// ===================================================================
// API ROUTE: /api/expedientes/[id]/documentos/[docId]
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { expedienteRepository } from '@gestion/data/repositories/expedientes'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { validarPertenenciaEjercicio } from '@gestion/infraestructura/auth/authorization'
import { db } from '@gestion/lib/db'

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    }
    const { id, docId } = await params
    // SEC-02: el expediente debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('expedienteObra', id, sesion)
    if (!check.ok) return check.response
    // SEC-02: el documento debe pertenecer al expediente indicado (un
    // docId de otro expediente no se puede borrar colándolo aquí)
    const doc = await db.documentoExpediente.findUnique({
      where: { id: docId },
      select: { expedienteId: true },
    })
    if (!doc || doc.expedienteId !== id) {
      return NextResponse.json({ error: 'Documento no encontrado' }, { status: 404 })
    }
    await expedienteRepository.eliminarDocumento(docId)
    // v1.40.0: sello «Última edición» — quien elimina documentos/actas.
    await expedienteRepository.registrarUltimaEdicion(id, sesion.usuarioId)
    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ error: 'Error al eliminar documento' }, { status: 400 })
  }
}
