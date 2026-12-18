// Tarjeta «Tu suscripción» — el CONSUMIDOR del plan FD-12 (F-E.6).
'use client'

// Hallazgo n.º 1 del informe de integraciones (sesión 33): la ruta
// /panel/api/plan respondía 401 siempre y «FD-12 carecía de consumidor».
// Este componente lo consume desde el panel: estado del plan (prueba de
// 30 días con cuenta atrás, activa o vencida — cálculo en runtime, sin
// cron) y el rol del usuario en cada módulo. Si el flujo está revertido
// (FD-12 fuera) o la petición falla, la tarjeta simplemente no aparece:
// nada de errores visibles al usuario.

import { useEffect, useState } from 'react'

/** Lo que responde GET /panel/api/plan (FD-12). */
interface RespuestaPlan {
  plan: 'PRUEBA_30' | 'ACTIVO' | 'EXPIRADO'
  diasRestantes: number | null
  vencida: boolean
  rolGlobal: string
  rolesPorModulo: Record<'gestion' | 'obra' | 'precons', 'ADMIN' | 'EDITOR' | 'LECTOR'>
  fd: string
}

const MODULOS: { clave: keyof RespuestaPlan['rolesPorModulo']; etiqueta: string }[] = [
  { clave: 'gestion', etiqueta: 'Gestión' },
  { clave: 'obra', etiqueta: 'Obra' },
  { clave: 'precons', etiqueta: 'Precons' },
]

const ETIQUETA_ROL: Record<'ADMIN' | 'EDITOR' | 'LECTOR', string> = {
  ADMIN: 'Administrador',
  EDITOR: 'Editor',
  LECTOR: 'Lector',
}

export default function TarjetaPlan() {
  const [plan, setPlan] = useState<RespuestaPlan | null>(null)

  useEffect(() => {
    let vivo = true
    fetch('/panel/api/plan', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: RespuestaPlan | null) => {
        if (vivo && d && typeof d.plan === 'string') setPlan(d)
      })
      .catch(() => {
        /* sin plan que mostrar: la tarjeta no aparece */
      })
    return () => {
      vivo = false
    }
  }, [])

  if (!plan) return null

  const dias =
    plan.plan === 'PRUEBA_30' && !plan.vencida && plan.diasRestantes !== null
      ? plan.diasRestantes
      : null

  return (
    <section
      aria-label="Tu suscripción"
      className="ui-brillo mt-8 rounded-[var(--ui-radio)] border border-[var(--ui-glass-borde)] bg-[var(--ui-glass)] p-5 backdrop-blur-[var(--ui-glass-blur)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">Tu suscripción</h2>
        {plan.plan === 'ACTIVO' ? (
          <span className="ui-insignia ui-insignia--exito">Suscripción activa</span>
        ) : plan.plan === 'PRUEBA_30' && !plan.vencida ? (
          <span className="ui-insignia ui-insignia--marca">
            Prueba de 30 días
            {dias !== null && (
              <span className="tabular-nums"> · quedan {dias} día{dias !== 1 ? 's' : ''}</span>
            )}
          </span>
        ) : (
          <span className="ui-insignia ui-insignia--peligro">Prueba vencida</span>
        )}
      </div>

      <p className="mt-2 text-xs leading-relaxed text-[var(--ui-texto-suave)]">
        La cuenta atrás corre desde el alta del usuario, sin cron: la pasarela de pago
        escribirá la transición a plan activo. Tu rol global es{' '}
        <strong>{plan.rolGlobal}</strong> y este es tu acceso por módulo:
      </p>

      <ul className="mt-3 flex flex-wrap gap-2" aria-label="Roles por módulo">
        {MODULOS.map(({ clave, etiqueta }) => (
          <li
            key={clave}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--ui-borde)] bg-[var(--ui-superficie)] px-3 py-1.5 text-xs"
          >
            <span className="font-semibold">{etiqueta}</span>
            <span
              className={`ui-insignia ${
                plan.rolesPorModulo[clave] === 'ADMIN'
                  ? 'ui-insignia--marca'
                  : plan.rolesPorModulo[clave] === 'EDITOR'
                    ? 'ui-insignia--alerta'
                    : 'ui-insignia--neutro'
              }`}
            >
              {ETIQUETA_ROL[plan.rolesPorModulo[clave]]}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
