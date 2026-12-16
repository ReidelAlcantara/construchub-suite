// ===================================================================
// COMPONENTE: ControlObraSeccion — «Presupuesto y Certificaciones»
// (F-E.3 · FD-2)
// ===================================================================
// «La pestaña "Presupuesto y Certificaciones" del detalle de obra
// muestra contratado vs certificado, % de ejecución, saldos por código
// RC, alertas al 90 % y tope del concepto 17» (FD-2) — el control
// presupuestario del módulo del INVERSIONISTA, visible dentro de la
// obra de ConstrucHub (FD-2): lectura directa entre módulos sobre la
// base consolidada, matcheados por número de contrato. Solo se monta
// si FD-2 está habilitado en el despliegue (bandera por flujo).
// ===================================================================

'use client'

import { useEffect, useState } from 'react'
import {
  TrendingUp, Wallet, AlertTriangle, ChevronDown, Building2,
  Gauge, Loader2,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card'
import { GradientText, GlowBadge } from '../ui-futurista'
import { formatCUP } from '../../../lib/format'
import { fdHabilitado } from '../../../flags'
import { useControlObra } from '../../viewmodels/control-obra.viewmodel'

/** Barra de ejecución con color según el estado de la actividad. */
function BarraEjecucion({ pct, estado }: { pct: number; estado: 'excedida' | 'al-limite' | 'saldo' }) {
  const visible = Math.min(pct, 100)
  const color =
    estado === 'excedida'
      ? 'bg-red-500'
      : estado === 'al-limite'
        ? 'bg-amber-500'
        : 'bg-emerald-500'
  return (
    <div className="h-2 w-full rounded-full bg-muted overflow-hidden" title={`${pct.toFixed(1)} %`}>
      <div className={`h-full ${color} transition-all`} style={{ width: `${visible}%` }} />
    </div>
  )
}

/** KPI compacto de la sección. */
function Kpi({ icon: Icon, label, value, danger }: { icon: typeof Wallet; label: string; value: string; danger?: boolean }) {
  return (
    <div className="glass p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
        <Icon className={`h-4 w-4 ${danger ? 'text-red-400' : 'text-muted-foreground'}`} />
      </div>
      <p className={`mt-1.5 text-xl font-extrabold ${danger ? 'text-red-400' : 'text-foreground'}`}>{value}</p>
    </div>
  )
}

/** Una actividad (código RC) de la tabla de saldos. */
function FilaSaldo({ s }: { s: import('../../viewmodels/control-obra.viewmodel').SaldoControlObra }) {
  return (
    <tr className="border-b border-border/50 hover:bg-muted/30">
      <td className="px-3 py-2 font-mono text-xs">{s.codigo}</td>
      <td className="px-3 py-2 text-xs" title={s.descripcion}>
        {s.descripcion.length > 48 ? `${s.descripcion.slice(0, 45)}…` : s.descripcion}
        {s.etapa && <span className="ml-1 text-muted-foreground">({s.etapa})</span>}
      </td>
      <td className="px-3 py-2 text-xs text-muted-foreground">{s.um}</td>
      <td className="px-3 py-2 text-right text-xs font-semibold">{s.contratado.toFixed(2)}</td>
      <td className="px-3 py-2 text-right text-xs">{s.certificadoAcumulado.toFixed(2)}</td>
      <td className="px-3 py-2 text-right text-xs">{s.saldoCantidad.toFixed(2)}</td>
      <td className="px-3 py-2 text-right text-xs">{formatCUP(s.importeSaldo)}</td>
      <td className="px-3 py-2 w-32">
        <div className="flex items-center gap-2">
          <BarraEjecucion pct={s.pctEjecutado} estado={s.estado} />
          <span
            className={`text-[11px] font-semibold tabular-nowrap ${
              s.estado === 'excedida'
                ? 'text-red-400'
                : s.estado === 'al-limite'
                  ? 'text-amber-400'
                  : 'text-emerald-400'
            }`}
          >
            {s.pctEjecutado >= 9999 ? '∞' : `${Math.round(s.pctEjecutado)}%`}
          </span>
        </div>
      </td>
    </tr>
  )
}

export function ControlObraSeccion({ obraId }: { obraId: string }) {
  const { data, isLoading, error } = useControlObra(obraId)

  // Bandera por flujo: sin FD-2 la sección no existe (ni el query corre).
  if (!fdHabilitado('FD-2')) return null

  const [abierto, setAbierto] = useState<string | null>(null)
  // Al cargar, despliega el primer objeto vinculado (el que tiene datos).
  useEffect(() => {
    if (abierto === null && data) {
      setAbierto(data.objetos.find((o) => o.vinculada)?.objetoId ?? data.objetos[0]?.objetoId ?? null)
    }
  }, [abierto, data])

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
          Cargando el control presupuestario del inversionista…
        </CardContent>
      </Card>
    )
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          <AlertTriangle className="mx-auto mb-2 h-5 w-5 text-amber-400" />
          El control de certificaciones del inversionista no está disponible ahora.
        </CardContent>
      </Card>
    )
  }

  const pctGlobal =
    data.resumen.contratadoCup > 0
      ? (data.resumen.certificadoCup / data.resumen.contratadoCup) * 100
      : 0

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Gauge className="h-5 w-5 text-primary" />
          <GradientText>Presupuesto y Certificaciones</GradientText>
        </CardTitle>
        <CardDescription>
          Control del inversionista por número de contrato: contratado vs certificado, saldos por
          código RC y tope del concepto 17. Umbral de alerta: {data.umbralAlLimitePct} %.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Resumen de la obra */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi icon={Building2} label="Objetos vinculados" value={`${data.resumen.objetosVinculados}`} />
          <Kpi icon={Wallet} label="Contratado" value={formatCUP(data.resumen.contratadoCup)} />
          <Kpi icon={TrendingUp} label="Certificado" value={formatCUP(data.resumen.certificadoCup)} />
          <Kpi
            icon={AlertTriangle}
            label="Alertas (exc./límite)"
            value={`${data.resumen.excedidas} / ${data.resumen.alLimite}`}
            danger={data.resumen.excedidas > 0}
          />
        </div>

        {/* Por objeto */}
        {data.objetos.length === 0 && (
          <p className="text-center text-sm text-muted-foreground py-6">
            La obra no tiene objetos en el ejercicio activo.
          </p>
        )}

        {data.objetos.map((obj) => (
          <div key={obj.objetoId} className="glass p-4 space-y-3">
            <button
              className="flex w-full items-center justify-between gap-3 text-left"
              onClick={() => setAbierto(abierto === obj.objetoId ? null : obj.objetoId)}
            >
              <div>
                <p className="text-sm font-semibold">{obj.nombre}</p>
                <p className="text-xs text-muted-foreground">
                  {obj.constructor} · Contrato {obj.numeroContrato}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {obj.vinculada ? (
                  <>
                    {obj.alertas && obj.alertas.excedidas > 0 && (
                      <GlowBadge variant="danger">{obj.alertas.excedidas} excedidas</GlowBadge>
                    )}
                    {obj.alertas && obj.alertas.alLimite > 0 && (
                      <GlowBadge variant="warning">{obj.alertas.alLimite} al límite</GlowBadge>
                    )}
                    {obj.concepto17 && obj.concepto17.sobregiroCup > 0 && (
                      <GlowBadge variant="danger">concepto 17 sobregirado</GlowBadge>
                    )}
                  </>
                ) : (
                  <GlowBadge variant="default">sin obra en el módulo del inversionista</GlowBadge>
                )}
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                    abierto === obj.objetoId ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {abierto === obj.objetoId && obj.vinculada && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <Kpi icon={Wallet} label="Contratado" value={formatCUP(obj.contratadoCup ?? 0)} />
                  <Kpi icon={TrendingUp} label="Certificado" value={formatCUP(obj.certificadoCup ?? 0)} />
                  <Kpi
                    icon={Gauge}
                    label="Ejecución"
                    value={`${pctGlobal.toFixed(1)} %`}
                  />
                  <Kpi
                    icon={AlertTriangle}
                    label="C17: sobregiro"
                    value={formatCUP(obj.concepto17?.sobregiroCup ?? 0)}
                    danger={(obj.concepto17?.sobregiroCup ?? 0) > 0}
                  />
                </div>

                {/* Saldos por código RC */}
                {obj.saldos && obj.saldos.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-border">
                    <table className="w-full min-w-[720px] text-xs">
                      <thead>
                        <tr className="border-b border-border bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                          <th className="px-3 py-2">Código</th>
                          <th className="px-3 py-2">Descripción</th>
                          <th className="px-3 py-2">UM</th>
                          <th className="px-3 py-2 text-right">Contratado</th>
                          <th className="px-3 py-2 text-right">Certificado</th>
                          <th className="px-3 py-2 text-right">Saldo cant.</th>
                          <th className="px-3 py-2 text-right">Saldo CUP</th>
                          <th className="px-3 py-2">Ejecución</th>
                        </tr>
                      </thead>
                      <tbody>
                        {obj.saldos.map((s) => (
                          <FilaSaldo key={`${s.codigo}-${s.etapa ?? ''}`} s={s} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-center text-xs text-muted-foreground py-4">
                    El inversionista todavía no ha importado las partidas de este contrato.
                  </p>
                )}
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
