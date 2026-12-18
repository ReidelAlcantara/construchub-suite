// ===================================================================
// RUTA: /gestion/api/health — healthcheck del API de gestión
// ===================================================================
// Hallazgo n.º 6 del informe de integraciones (reparado en la sesión
// 33): el middleware declaraba esta ruta pública desde el porte de
// F-D.7 pero la ruta no existía — quien consultara el healthcheck
// recibía 404. Responde SIN tocar la base (el patrón de
// /gestion/api/version, PERF-07): ligera, cacheable y viva.
// ===================================================================
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  return NextResponse.json({
    ok: true,
    estado: 'operativo',
    servicio: 'gestion',
    timestamp: new Date().toISOString(),
  })
}
