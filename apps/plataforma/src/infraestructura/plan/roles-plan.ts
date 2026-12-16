// ===================================================================
// FD-12 · Roles por módulo y plan de suscripción (F-E.6)
// -------------------------------------------------------------------
// «Roles por módulo y concepto de plan generalizando el patrón
// premium de CalcMat (prueba 30 días), preparado para pasarela de
// pago» (FD-12). La identidad de plataforma (plataforma_user) gana
// DOS ejes de autorización:
//
//   1. rolesPorModulo (JSONB): { gestion, obra, precons } → rol de
//      módulo ('ADMIN' | 'EDITOR' | 'LECTOR'), independiente del rol
//      global legacy (DUEÑO/USUARIO) que sigue en `rol`.
//   2. plan (texto) + planPruebaDesde (fecha): 'PRUEBA_30' al
//      registrarse — el panel avisa los días restantes y el estado
//      (PRUEBA/ACTIVO/EXPIRADO); la pasarela de pago futura solo
//      tendrá que escribir plan='ACTIVO' con su webhook (la columna
//      de pago en sí queda FUERA de este flujo: FD-12 la PREPARA).
//
// Dominio PURO: nada de esto toca la BD — helpers de decisión que
// rutas y UI consumen. El registro de usuarios de plataforma estampa
// la prueba; las rutas de módulo aún no GATEAN por rol (el plan de la
// Fase 2 lo pide «preparado», no impuesto: la regla de producción
// siempre viva prohíbe apagar acceso existente).
// ===================================================================

export type RolModulo = 'ADMIN' | 'EDITOR' | 'LECTOR'
export type ModuloKey = 'gestion' | 'obra' | 'precons'

/** El plan de suscripción del usuario de plataforma. */
export type PlanSuscripcion = 'PRUEBA_30' | 'ACTIVO' | 'EXPIRADO'

export interface EstadoPlan {
  plan: PlanSuscripcion
  /** Días restantes de la prueba (null si no está en prueba). */
  diasRestantes: number | null
  /** La prueba ya venció (plan sigue PRUEBA_30 en BD; el dominio lo EXPIRA en runtime). */
  vencida: boolean
}

const DIAS_PRUEBA = 30

/** Roles por módulo del usuario (JSONB; default: el rol heredado). */
export function rolEnModulo(
  rolesPorModulo: unknown,
  modulo: ModuloKey,
  rolGlobal?: string | null,
): RolModulo {
  if (rolesPorModulo && typeof rolesPorModulo === 'object') {
    const v = (rolesPorModulo as Record<string, unknown>)[modulo]
    if (v === 'ADMIN' || v === 'EDITOR' || v === 'LECTOR') return v
  }
  // Herencia: DUEÑO (legacy) o ADMIN de plataforma → ADMIN del módulo.
  return rolGlobal === 'DUEÑO' || rolGlobal === 'ADMIN' ? 'ADMIN' : 'LECTOR'
}

/** Estado del plan en runtime (la prueba vence POR CÁLCULO, no por cron). */
export function estadoPlan(
  plan: string | null | undefined,
  planPruebaDesde: Date | string | null | undefined,
  hoy: Date = new Date(),
): EstadoPlan {
  if (plan === 'ACTIVO') return { plan: 'ACTIVO', diasRestantes: null, vencida: false }
  if (plan === 'EXPIRADO') return { plan: 'EXPIRADO', diasRestantes: null, vencida: true }
  // PRUEBA_30 (o null durante la transición): cuenta atrás desde el
  // alta; vencida → el dominio la declara EXPIRADA en runtime.
  const desde = planPruebaDesde ? new Date(planPruebaDesde) : null
  if (!desde || Number.isNaN(desde.getTime())) {
    return { plan: 'PRUEBA_30', diasRestantes: DIAS_PRUEBA, vencida: false }
  }
  const ms = hoy.getTime() - desde.getTime()
  const dias = Math.floor(ms / 86_400_000)
  const restantes = DIAS_PRUEBA - dias
  return restantes > 0
    ? { plan: 'PRUEBA_30', diasRestantes: restantes, vencida: false }
    : { plan: 'EXPIRADO', diasRestantes: 0, vencida: true }
}

/** La pasarela de pago futura escribe plan='ACTIVO' con su webhook:
 *  este helper valida la transición permitida (PRUEBA/EXPIRADO→ACTIVO). */
export function transicionPlanValida(actual: PlanSuscripcion, nueva: PlanSuscripcion): boolean {
  if (nueva === 'ACTIVO') return actual !== 'ACTIVO'
  return false
}
