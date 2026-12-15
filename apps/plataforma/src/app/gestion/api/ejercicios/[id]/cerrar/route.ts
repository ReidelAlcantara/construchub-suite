// ===================================================================
// API ROUTE: /api/ejercicios/[id]/cerrar
// ===================================================================
// Marca un ejercicio como cerrado (no admite cambios).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    if (sesion.rol !== 'DUEÑO' && sesion.rol !== 'ADMINISTRADOR') {
      return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
    }

    const { id } = await params
    const cerrado = await db.ejercicioContable.update({
      where: { id },
      data: { cerrado: true, activo: false },
    })

    return NextResponse.json({ ejercicio: cerrado })
  } catch (error) {
    return NextResponse.json({ error: 'Error al cerrar ejercicio' }, { status: 500 })
  }
}
