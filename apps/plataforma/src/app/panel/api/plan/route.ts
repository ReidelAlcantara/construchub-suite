// ===================================================================
// RUTA: /panel/api/plan — FD-12 (F-E.6)
// ===================================================================
// El panel del shell lee el estado del plan de suscripción (prueba
// de 30 días con cuenta atrás en runtime) y los roles por módulo de
// la identidad de plataforma. La pasarela de pago futura escribirá
// plan='ACTIVO' por webhook — este endpoint solo LEE.
//
// Hallazgo n.º 1 del informe de integraciones (reparado en la sesión
// 33): la ruta nació consultando la sesión con `new Headers()` vacíos
// — cabeceras que jamás traen la cookie de plataforma — de modo que
// respondía 401 SIEMPRE y ningún consumidor podía existir. La ruta
// pasa ahora las cabeceras REALES de la petición (request.headers),
// el mismo contrato de sesionActual()/auth.ts, y el panel la
// consume (TarjetaPlan, panel/plan.tsx).
// ===================================================================
import { NextResponse } from 'next/server'
import { obtenerPlataforma, plataformaConfigurada } from '@/infraestructura/auth'
import { obtenerPrisma } from '@/lib/db'
import { fdHabilitado, flujoRevertido } from '@/infraestructura/flags'
import { estadoPlan, rolEnModulo, type EstadoPlan, type RolModulo } from '@/infraestructura/plan/roles-plan'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  // Fail-closed: sin la plataforma configurada nada responde (503).
  if (!plataformaConfigurada()) {
    return NextResponse.json({ error: 'Plataforma no configurada' }, { status: 503 })
  }
  // Bandera por flujo: FD-12 revertido → 404 (patrón F-E).
  if (!fdHabilitado('FD-12')) return flujoRevertido()
  // Las cabeceras de la PETICIÓN (la cookie de plataforma incluida) —
  // nunca unas vacías: sin ellas la sesión siempre sale null.
  const sesion = await obtenerPlataforma().api.getSession({ headers: request.headers })
  const uid = (sesion?.user as { id?: string } | undefined)?.id
  if (!uid) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }
  const prisma = obtenerPrisma()
  const u = await prisma.user.findUnique({
    where: { id: uid },
    select: { rol: true, rolesPorModulo: true, plan: true, planPruebaDesde: true },
  })
  if (!u) return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 })
  const estado: EstadoPlan = estadoPlan(u.plan, u.planPruebaDesde)
  const roles: Record<string, RolModulo> = {
    gestion: rolEnModulo(u.rolesPorModulo, 'gestion', u.rol),
    obra: rolEnModulo(u.rolesPorModulo, 'obra', u.rol),
    precons: rolEnModulo(u.rolesPorModulo, 'precons', u.rol),
  }
  return NextResponse.json({
    plan: estado.plan,
    diasRestantes: estado.diasRestantes,
    vencida: estado.vencida,
    rolGlobal: u.rol,
    rolesPorModulo: roles,
    fd: 'FD-12',
  })
}
