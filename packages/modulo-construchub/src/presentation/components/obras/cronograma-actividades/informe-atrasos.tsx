'use client'

// ===================================================================
// INFORME DE ACTIVIDADES ATRASADAS (v1.28.0)
// ===================================================================
// LA función pedida por el dueño: al MARCAR actividades (casillas de
// la tabla), el sistema detecta cuáles están ATRASADAS y explica
// cada atraso en DÍAS, SEMANAS y MESES, con:
//   - Resumen: cuántas marcadas, cuántas atrasadas, cuántas en la
//     RUTA CRÍTICA, peor atraso y promedio.
//   - Una fila por actividad atrasada (de peor a mejor) con el
//     desglose triple y la fecha plan.
//   - Botón «Copiar informe» (portapapeles) para pegarlo en un
//     correo, informe mensual o chat.
// ===================================================================

import { useState } from 'react'
import { AlertTriangle, Copy, Check, X } from 'lucide-react'
import {
  type InformeAtrasos,
  type ActividadMarcada,
} from '../../../../domain/cronograma-actividades'
import { GlowBadge } from '../../ui-futurista'
import { Button } from '../../../../components/ui/button'
import { cn } from '../../../../lib/utils'

interface InformeAtrasosPanelProps {
  informe: InformeAtrasos
  /** Desmarcar de un clic desde el informe. */
  onDesmarcar: (id: string) => void
  onLimpiar: () => void
}

/** Texto plano del informe (para el portapapeles). */
function textoInforme(informe: InformeAtrasos): string {
  const lineas: string[] = [
    `INFORME DE ACTIVIDADES ATRASADAS — ${informe.totalMarcadas} marcadas, ${informe.atrasadas} atrasadas`,
    '',
  ]
  for (const { actividad, info } of informe.filas) {
    const d = info.desglose
    const unidades = [
      d.dias !== null ? `${d.dias} días` : null,
      d.semanas !== null ? `${d.semanas} semanas` : null,
      d.textoMeses ? `${d.textoMeses} calendario` : null,
    ]
      .filter(Boolean)
      .join(' · ')
    lineas.push(
      `• ${actividad.codigo ? `${actividad.codigo} — ` : ''}${actividad.nombre}` +
        (info.critica ? ' [RUTA CRÍTICA]' : '') +
        `: ${info.descripcion}` +
        (unidades ? ` (${unidades})` : ''),
    )
  }
  lineas.push('', informe.resumen)
  return lineas.join('\n')
}

export function InformeAtrasosPanel({
  informe,
  onDesmarcar,
  onLimpiar,
}: InformeAtrasosPanelProps) {
  const [copiado, setCopiado] = useState(false)

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(textoInforme(informe))
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      // Portapapeles bloqueado: se puede seleccionar el texto a mano.
    }
  }

  return (
    <div
      className={cn(
        'rounded-lg border p-3',
        informe.atrasadas > 0
          ? 'border-destructive/40 bg-destructive/5'
          : 'border-accent/40 bg-accent/5',
      )}
    >
      {/* Cabecera */}
      <div className="flex flex-wrap items-center gap-2">
        <AlertTriangle
          className={cn(
            'size-4',
            informe.atrasadas > 0 ? 'text-destructive' : 'text-accent',
          )}
          aria-hidden
        />
        <span className="text-sm font-semibold">
          Informe de atrasos · {informe.totalMarcadas} marcada
          {informe.totalMarcadas === 1 ? '' : 's'}
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={copiar}
          >
            {copiado ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copiado ? 'Copiado' : 'Copiar'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={onLimpiar}
          >
            <X className="size-3.5" />
            Limpiar
          </Button>
        </div>
      </div>

      {/* Métricas */}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <GlowBadge variant={informe.atrasadas > 0 ? 'danger' : 'success'}>
          {informe.atrasadas} atrasada{informe.atrasadas === 1 ? '' : 's'}
        </GlowBadge>
        {informe.atrasadasCriticas > 0 ? (
          <GlowBadge variant="danger">{informe.atrasadasCriticas} en ruta crítica</GlowBadge>
        ) : null}
        {informe.terminadasConAtraso > 0 ? (
          <GlowBadge variant="warning">{informe.terminadasConAtraso} terminada(s) con atraso</GlowBadge>
        ) : null}
        {informe.peorAtrasoDias !== null ? (
          <GlowBadge variant="default">Peor atraso: {informe.peorAtrasoDias} días</GlowBadge>
        ) : null}
        {informe.atrasoPromedioDias !== null ? (
          <GlowBadge variant="default">Promedio: {informe.atrasoPromedioDias} días</GlowBadge>
        ) : null}
      </div>
      <p className="mt-1.5 text-xs leading-snug text-muted-foreground">{informe.resumen}</p>

      {/* Detalle por actividad atrasada */}
      {informe.filas.length > 0 ? (
        <div className="mt-2 flex flex-col gap-1.5">
          {informe.filas.map(({ actividad, info }: ActividadMarcada) => (
            <div
              key={actividad.id}
              className="rounded-md border border-border/60 bg-card/80 p-2"
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="truncate text-xs font-medium">
                      {actividad.codigo ? (
                        <span className="mr-1 font-mono text-[0.625rem] text-muted-foreground">
                          {actividad.codigo}
                        </span>
                      ) : null}
                      {actividad.nombre}
                    </span>
                    {info.critica ? (
                      <span className="rounded-sm border border-destructive/40 bg-destructive/10 px-1 text-[0.5625rem] font-medium text-destructive uppercase">
                        crítica
                      </span>
                    ) : null}
                    <span
                      className={cn(
                        'rounded-sm px-1 text-[0.5625rem] font-medium uppercase',
                        info.estado === 'vencida'
                          ? 'bg-destructive/15 text-destructive'
                          : info.estado === 'terminada-atraso'
                            ? 'bg-yellow-500/15 text-yellow-500'
                            : 'bg-yellow-500/10 text-muted-foreground',
                      )}
                    >
                      {info.estado === 'vencida'
                        ? 'vencida'
                        : info.estado === 'terminada-atraso'
                          ? 'terminada con atraso'
                          : 'avance atrasado'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[0.6875rem] leading-snug text-muted-foreground">
                    {info.descripcion}
                  </p>
                  {/* Desglose días · semanas · meses */}
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.6875rem]">
                    {info.desglose.dias !== null ? (
                      <span className="font-medium tabular-nums text-destructive">
                        {info.desglose.dias} {info.desglose.dias === 1 ? 'día' : 'días'}
                      </span>
                    ) : null}
                    {info.desglose.semanas !== null ? (
                      <span className="tabular-nums text-muted-foreground">
                        ≈ {info.desglose.semanas} {info.desglose.semanas === 1 ? 'semana' : 'semanas'}
                      </span>
                    ) : null}
                    {info.desglose.textoMeses ? (
                      <span className="tabular-nums text-muted-foreground">
                        ≈ {info.desglose.textoMeses}
                      </span>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDesmarcar(actividad.id)}
                  className="shrink-0 rounded-sm p-1 text-muted-foreground hover:bg-accent/10 hover:text-foreground"
                  aria-label={`Quitar ${actividad.nombre} de las marcadas`}
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
