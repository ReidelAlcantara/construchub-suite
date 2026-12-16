// ===================================================================
// API ROUTE: /api/ejercicios/[id]/reabrir
// ===================================================================
// Reabre un ejercicio cerrado (permite cambios nuevamente).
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
    // SEC-12: reabrir un ejercicio cerrado es una decisión contable de
    // máxima responsabilidad: solo el DUEÑO (un ADMIN podía reabrir,
    // escribir en el año cerrado y volver a cerrar sin trazabilidad).
    if (sesion.rol !== 'DUEÑO') {
      return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
    }

    const { id } = await params
    const reabierto = await db.ejercicioContable.update({
      where: { id },
      data: { cerrado: false },
    })

    return NextResponse.json({ ejercicio: reabierto })
  } catch (error) {
    return NextResponse.json({ error: 'Error al reabrir ejercicio' }, { status: 500 })
  }
}
