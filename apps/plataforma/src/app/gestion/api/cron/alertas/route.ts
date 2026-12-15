// ===================================================================
// API ROUTE: /api/cron/alertas
// ===================================================================
// Endpoint invocado por Vercel Cron (0 6 * * * en vercel.json) para
// generar alertas automáticas sin necesidad de que un usuario abra la
// app.
//
// Protección: requiere header Authorization: Bearer CRON_SECRET.
// Solo Vercel puede invocar.
//
// FLU-02: antes este cron re-implementaba una versión minimal del
// generador (solo sobregiros y sin suplementos), divergiendo del
// generador en vivo de /api/notificaciones. Ahora ambos comparten la
// MISMA función en src/lib/alertas.ts (sobregiros con suplementos,
// pendientes de pago, inventario bajo y obras sin actividad).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { secretosIguales } from '@gestion/lib/secret-compare'
import { db } from '@gestion/lib/db'
import { generarAlertasAutomaticas } from '@gestion/lib/alertas'

const CRON_SECRET = process.env.CRON_SECRET

/**
 * Genera las alertas del ejercicio activo.
 *
 * Las notificaciones se crean con usuarioId = null (visibles para todo
 * el ejercicio) y se deduplican por tipo + refId + ejercicio + día, así
 * que ejecutar el generador UNA vez por ejercicio produce el mismo
 * resultado que el antiguo bucle por usuario, con una fracción de las
 * consultas.
 */
async function generarAlertasDelEjercicioActivo(): Promise<number> {
  // Buscar el ejercicio activo
  const ejercicioActivo = await db.ejercicioContable.findFirst({
    where: { activo: true },
    select: { id: true },
  })
  if (!ejercicioActivo) return 0

  return generarAlertasAutomaticas(ejercicioActivo.id)
}

export async function GET(request: NextRequest) {
  // === Protección: solo Vercel Cron puede invocar ===
  const authHeader = request.headers.get('authorization')
  const providedSecret = authHeader?.replace('Bearer ', '')
  if (!CRON_SECRET || !secretosIguales(providedSecret, CRON_SECRET)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  try {
    const total = await generarAlertasDelEjercicioActivo()
    return NextResponse.json({
      ok: true,
      alertasCreadas: total,
      ejecutadoEn: new Date().toISOString(),
    })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error en cron de alertas'
    console.error('[cron/alertas] Error:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
