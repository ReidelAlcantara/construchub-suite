// ===================================================================
// COMPONENTE: EscenarioPreciosSeccion — what-if de reajuste (FD-11)
// ===================================================================
// Recálculo de las partidas del inversionista contra los precios
// oficiales VIGENTES de la base PRECONS para simular suplementos y
// reajustes. Cálculo EFÍMERO: nada se persiste — el inversionista ve
// el delta y decide. Se autodesmonta sin FD-11.
// ===================================================================
'use client'

import { useState } from 'react'
import { Calculator, Loader2, AlertTriangle, ChevronDown, Wallet } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card'
import { GradientText, GlowBadge } from '../ui-futurista'
import { formatCUP } from '../../../lib/format'
import { fdHabilitado } from '../../../flags'
import { useEscenarioPrecios } from '../../viewmodels/escenario-precios.viewmodel'

function Kpi({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className="glass p-4">
      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
      <p className={`mt-1.5 text-xl font-extrabold ${danger ? 'text-red-400' : 'text-foreground'}`}>{value}</p>
    </div>
  )
}

export function EscenarioPreciosSeccion({ obraId }: { obraId: string }) {
  const { data, isLoading, error } = useEscenarioPrecios(obraId)
  const [abierto, setAbierto] = useState<string | null>(null)
  if (!fdHabilitado('FD-11')) return null

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
          Calculando el escenario de precios…
        </CardContent>
      </Card>
    )
  }
  if (error || !data) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          <AlertTriangle className="mx-auto mb-2 h-5 w-5 text-amber-400" />
          El escenario de precios no está disponible ahora.
        </CardContent>
      </Card>
    )
  }

  const r = data.resumen
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calculator className="h-5 w-5 text-primary" />
          <GradientText>Escenario de precios (what-if)</GradientText>
        </CardTitle>
        <CardDescription>
          Recálculo de las partidas del inversionista contra los precios oficiales VIGENTES
          {data.versionVigente ? ` (VersionBase ${data.versionVigente})` : ''} de la base PRECONS —
          simulación de reajuste; nada se persiste.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi label="Contrato (importado)" value={formatCUP(r.totalOriginalCup)} />
          <Kpi label="Recalculado (oficial)" value={formatCUP(r.totalNuevoCup)} />
          <Kpi
            label={`Δ reajuste (${r.deltaPct >= 0 ? '+' : ''}${r.deltaPct.toFixed(1)} %)`}
            value={formatCUP(r.deltaCup)}
            danger={Math.abs(r.deltaCup) > 0.005}
          />
          <Kpi label="Partidas con delta" value={`${r.partidasAfectadas}`} />
        </div>

        {data.objetos.length === 0 && (
          <p className="text-center text-sm text-muted-foreground py-4">
            Ningún objeto de la obra tiene partidas del inversionista vinculadas por contrato.
          </p>
        )}

        {data.objetos.map((obj) => (
          <div key={obj.objetoId} className="glass p-4 space-y-3">
            <button className="flex w-full items-center justify-between gap-3 text-left"
              onClick={() => setAbierto(abierto === obj.objetoId ? null : obj.objetoId)}>
              <div>
                <p className="text-sm font-semibold">{obj.nombre}</p>
                <p className="text-xs text-muted-foreground">
                  Contrato {obj.numeroContrato} · {formatCUP(obj.contratadoCup)} → {formatCUP(obj.recalculadoCup)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {obj.recalculadoCup - obj.contratadoCup !== 0 && (
                  <GlowBadge variant={obj.recalculadoCup > obj.contratadoCup ? 'warning' : 'success'}>
                    Δ {formatCUP(obj.recalculadoCup - obj.contratadoCup)}
                  </GlowBadge>
                )}
                <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${abierto === obj.objetoId ? 'rotate-180' : ''}`} />
              </div>
            </button>
            {abierto === obj.objetoId && (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[680px] text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="px-3 py-2">Código</th>
                      <th className="px-3 py-2">Descripción</th>
                      <th className="px-3 py-2 text-right">Cant.</th>
                      <th className="px-3 py-2 text-right">P. original</th>
                      <th className="px-3 py-2 text-right">P. oficial</th>
                      <th className="px-3 py-2 text-right">Imp. original</th>
                      <th className="px-3 py-2 text-right">Imp. recalculado</th>
                      <th className="px-3 py-2 text-right">Δ importe</th>
                    </tr>
                  </thead>
                  <tbody>
                    {obj.filas.map((f) => (
                      <tr key={f.codigo} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="px-3 py-2 font-mono">{f.codigo}</td>
                        <td className="px-3 py-2" title={f.descripcion}>
                          {f.descripcion.length > 40 ? `${f.descripcion.slice(0, 37)}…` : f.descripcion}
                        </td>
                        <td className="px-3 py-2 text-right">{f.cantidad.toFixed(2)}</td>
                        <td className="px-3 py-2 text-right">{f.precioOriginal.toFixed(2)}</td>
                        <td className="px-3 py-2 text-right">{f.precioOficial.toFixed(2)}</td>
                        <td className="px-3 py-2 text-right">{formatCUP(f.importeOriginal)}</td>
                        <td className="px-3 py-2 text-right">{formatCUP(f.importeNuevo)}</td>
                        <td className={`px-3 py-2 text-right font-semibold ${f.deltaImporte > 0 ? 'text-amber-400' : f.deltaImporte < 0 ? 'text-emerald-400' : 'text-muted-foreground'}`}>
                          {f.deltaImporte >= 0 ? '+' : ''}{formatCUP(f.deltaImporte)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Wallet className="h-3.5 w-3.5" />
          {r.partidasSinOficial > 0
            ? `${r.partidasSinOficial} partidas (suministros o códigos fuera de la base) no se recalculan.`
            : 'Todas las partidas tienen precio oficial vigente.'}
        </p>
      </CardContent>
    </Card>
  )
}
