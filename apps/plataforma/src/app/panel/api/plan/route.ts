// ===================================================================
// RUTA: /panel/api/plan — FD-12 (F-E.6)
// ===================================================================
// El panel del shell lee el estado del plan de suscripción (prueba
// de 30 días con cuenta atrás en runtime) y los roles por módulo de
// la identidad de plataforma. La pasarela de pago futura escribirá
// plan='ACTIVO' por webhook — este endpoint solo LEE.
// ===================================================================
import { NextResponse } from 'next/server'
import { obtenerPlataforma } from '@/infraestructura/auth'
import { obtenerPrisma } from '@/lib/db'
import { estadoPlan, rolEnModulo, type EstadoPlan, type RolModulo } from '@/infraestructura/plan/roles-plan'

export const dynamic = 'force-dynamic'

export async function GET() {
  const sesion = await obtenerPlataforma().api.getSession({ headers: new Headers() })
  const uid = (sesion?.user as { id?: string } | undefined)?.id
  if (!uid) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }
  const prisma = obtenerPrisma()
  const u = await (prisma as unknown as {
    user: { findUnique: Function }
  }).user.findUnique({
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
