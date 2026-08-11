// ===================================================================
// API ROUTE: /api/expedientes/[id]/documentos/[docId]
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { expedienteRepository } from '@/data/repositories/expedientes'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    }
    const { docId } = await params
    await expedienteRepository.eliminarDocumento(docId)
    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ error: 'Error al eliminar documento' }, { status: 400 })
  }
}
