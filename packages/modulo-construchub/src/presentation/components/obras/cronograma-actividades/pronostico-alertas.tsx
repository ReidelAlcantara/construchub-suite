'use client'

// ===================================================================
// PRONÓSTICO Y ALERTAS DEL CRONOGRAMA (v1.33.0)
// ===================================================================
// La pregunta de toda reunión de obra — ¿cuándo terminamos DE
// VERDAD? — respondida con la evidencia del propio cronograma:
//
//   - STRIP de estado: fin del plan → fin PRONOSTICADO al ritmo
//     real, desvío contra el plazo del objeto y SPI de contexto.
//   - ALERTAS proactivas (danger → warning → info), cada una con
//     su acción: abrir el parte de avance o editar la actividad.
//   - TABLA de proyecciones: por actividad, fin plan vs fin
//     pronosticado, desfase y la base del pronóstico (ritmo real,
//     ventana desplazada o plan).
//
// El cálculo ya viene hecho (calcularPronostico/construirAlertas,
// dominio puro); aquí solo se presenta. Compartido web + desktop.
// ===================================================================

import {
  CalendarClock,
  TriangleAlert,
  X,
  ClipboardCheck,
  PencilLine,
  TrendingUp,
} from 'lucide-react'
import {
  type PronosticoCronograma,
  type AlertaCronograma,
  type ProyeccionActividad,
} from '../../../../domain/cronograma-actividades'
import { GlowBadge } from '../../ui-futurista'
import { Button } from '../../../../components/ui/button'
import { cn } from '../../../../lib/utils'

interface PronosticoAlertasProps {
  pronostico: PronosticoCronograma
  alertas: readonly AlertaCronograma[]
  /** SPI global de la curva S (contexto del desvío). */
  spi: number | null
  onCerrar: () => void
  onAbrirParte: () => void
  onAbrirActividad: (actividadId: string) => void
}

/** "5/2" — fecha corta legible (día/mes). */
function dmy(f: Date | null): string {
  if (!f) return '—'
  return `${f.getUTCDate()}/${f.getUTCMonth() + 1}`
}

const ETIQUETA_BASE: Record<ProyeccionActividad['base'], string> = {
  terminada: 'terminada',
  ritmo: 'ritmo real',
  desplazada: 'desplazada',
  plan: 'plan',
  'sin-plan': '—',
}

/** Estilos por severidad de la alerta. */
function clasesAlerta(severidad: AlertaCronograma['severidad']): string {
  if (severidad === 'danger') {
    return 'border-destructive/40 bg-destructive/10 text-destructive'
  }
  if (severidad === 'warning') {
    return 'border-yellow-500/40 bg-yellow-500/10 text-yellow-600 dark:text-yellow-400'
  }
  return 'border-primary/30 bg-primary/5 text-primary'
}

export function PronosticoAlertas({
  pronostico,
  alertas,
  spi,
  onCerrar,
  onAbrirParte,
  onAbrirActividad,
}: PronosticoAlertasProps) {
  const desvioPlazo = pronostico.desvioPlazoDias
  const fueraDePlazo = desvioPlazo !== null && desvioPlazo > 0

  // Proyecciones de las actividades VIVAS con pronóstico, primero
  // las que más se alargan (las que explican el desvío).
  const filas = pronostico.proyecciones
    .filter((p) => p.base !== 'terminada' && p.finPronostico)
    .slice()
    .sort(
      (a, b) =>
        (b.desfaseDias ?? 0) - (a.desfaseDias ?? 0) ||
        (b.finPronostico?.getTime() ?? 0) - (a.finPronostico?.getTime() ?? 0),
    )

  return (
    <div className="rounded-lg border border-amber-400/40 bg-amber-400/5 p-3">
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <CalendarClock className="size-4 text-amber-500" aria-hidden />
          Pronóstico de terminación
          {pronostico.conRitmo > 0 ? (
            <span className="text-[0.6875rem] font-normal text-muted-foreground">
              ({pronostico.conRitmo} {pronostico.conRitmo === 1 ? 'actividad' : 'actividades'} al
              ritmo real)
            </span>
          ) : null}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="size-7 p-0"
          onClick={onCerrar}
          aria-label="Cerrar el pronóstico"
        >
          <X className="size-3.5" />
        </Button>
      </div>

      {/* Strip de estado: plan → pronóstico vs plazo */}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <GlowBadge variant="default">plan {dmy(pronostico.finPlan)}</GlowBadge>
        <GlowBadge variant="info">
          <span className="inline-flex items-center gap-1">
            <TrendingUp className="size-3" aria-hidden />
            pronóstico {dmy(pronostico.finPronostico)}
          </span>
        </GlowBadge>
        {pronostico.finPlazo ? (
          <GlowBadge variant={fueraDePlazo ? 'danger' : 'success'}>
            {fueraDePlazo
              ? `se pasa ${desvioPlazo} ${desvioPlazo === 1 ? 'día' : 'días'} del plazo (${dmy(pronostico.finPlazo)})`
              : `dentro del plazo (${dmy(pronostico.finPlazo)})`}
          </GlowBadge>
        ) : (
          <GlowBadge variant="default">sin plazo del objeto</GlowBadge>
        )}
        {spi !== null ? (
          <GlowBadge variant={spi < 0.9 ? 'danger' : spi < 1 ? 'warning' : 'success'}>
            SPI {spi.toFixed(2)}
          </GlowBadge>
        ) : null}
        {alertas.length > 0 ? (
          <GlowBadge variant={alertas.some((a) => a.severidad === 'danger') ? 'danger' : 'warning'}>
            {alertas.length} {alertas.length === 1 ? 'alerta' : 'alertas'}
          </GlowBadge>
        ) : (
          <GlowBadge variant="success">sin alertas</GlowBadge>
        )}
      </div>
      <p className="mt-1.5 text-xs leading-snug text-muted-foreground">{pronostico.resumen}</p>

      {/* Alertas activas */}
      {alertas.length > 0 ? (
        <div className="mt-2.5">
          <p className="text-xs font-medium">Alertas — lo que hay que mirar hoy</p>
          <ul className="mt-1 max-h-60 space-y-1 overflow-y-auto pr-1">
            {alertas.map((al) => (
              <li
                key={al.key}
                className={cn(
                  'flex flex-wrap items-start justify-between gap-2 rounded-md border p-2 text-xs',
                  clasesAlerta(al.severidad),
                )}
              >
                <div className="min-w-0 flex-1">
                  <span className="inline-flex items-start gap-1.5 font-medium">
                    {al.severidad !== 'info' ? (
                      <TriangleAlert className="mt-0.5 size-3.5 flex-shrink-0" aria-hidden />
                    ) : null}
                    {al.titulo}
                  </span>
                  <span className="mt-0.5 block leading-snug opacity-90">{al.detalle}</span>
                </div>
                {al.accion && al.actividadId ? (
                  al.accion === 'parte-avance' ? (
                    <Button
                      type="button"
                      size="sm"
                      className="h-6 gap-1 whitespace-nowrap text-[0.6875rem]"
                      onClick={onAbrirParte}
                    >
                      <ClipboardCheck className="size-3" aria-hidden />
                      Parte de avance
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      className="h-6 gap-1 whitespace-nowrap text-[0.6875rem]"
                      onClick={() => onAbrirActividad(al.actividadId as string)}
                    >
                      <PencilLine className="size-3" aria-hidden />
                      Editar actividad
                    </Button>
                  )
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Tabla de proyecciones */}
      {filas.length > 0 ? (
        <div className="mt-2.5 overflow-x-auto rounded-md border">
          <table className="w-full min-w-[430px] text-xs">
            <thead>
              <tr className="border-b bg-muted/50 text-left text-[0.6875rem] uppercase tracking-wide text-muted-foreground">
                <th className="px-2 py-1.5 font-medium">Actividad</th>
                <th className="px-2 py-1.5 text-center font-medium">Fin plan</th>
                <th className="px-2 py-1.5 text-center font-medium">Fin pron.</th>
                <th className="px-2 py-1.5 text-center font-medium">Desfase</th>
                <th className="px-2 py-1.5 font-medium">Base</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((p) => (
                <tr
                  key={p.actividadId}
                  className="border-b last:border-0 hover:bg-accent/5"
                  title={p.descripcion}
                >
                  <td className="max-w-[190px] truncate px-2 py-1.5">{p.nombre}</td>
                  <td className="px-2 py-1.5 text-center tabular-nums">{dmy(p.finPlan)}</td>
                  <td className="px-2 py-1.5 text-center font-medium tabular-nums text-amber-600 dark:text-amber-400">
                    {dmy(p.finPronostico)}
                  </td>
                  <td
                    className={cn(
                      'px-2 py-1.5 text-center tabular-nums',
                      (p.desfaseDias ?? 0) > 0 && 'font-medium text-destructive',
                    )}
                  >
                    {p.desfaseDias !== null && p.desfaseDias > 0
                      ? `+${p.desfaseDias} d`
                      : '—'}
                  </td>
                  <td className="px-2 py-1.5 text-muted-foreground">{ETIQUETA_BASE[p.base]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <p className="mt-2 text-[0.6875rem] leading-snug text-muted-foreground">
        El pronóstico proyecta cada actividad con su ritmo real observado (avance ÷ días
        contables ejecutados, sin los días de paro); las que no han comenzado se proyectan desde
        hoy con su duración de plan, y las futuras siguen el plan. Actualícelo llenando el parte
        de avance: mientras más fresco el registro, más afinada la proyección.
      </p>
    </div>
  )
}
