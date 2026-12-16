// ===================================================================
// API ROUTE: /api/areas-ejecucion/resumen?objetoObraId=ID
// ===================================================================
// GET -> totales agregados por tipo de trabajo en todo el objeto
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { areaEjecucionRepository } from '@gestion/data/repositories/areas-ejecucion'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { searchParams } = new URL(request.url)
    const objetoObraId = searchParams.get('objetoObraId')
    if (!objetoObraId) {
      return NextResponse.json({ error: 'Falta objetoObraId' }, { status: 400 })
    }
    const resumen = await areaEjecucionRepository.resumenPorObjeto(objetoObraId)
    return NextResponse.json({ resumen })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al obtener resumen'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
