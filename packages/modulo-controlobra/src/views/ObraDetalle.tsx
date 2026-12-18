'use client'

/** Detalle de obra: pestañas Resumen · Partidas · Suplementos · Certificaciones · Estadísticas · Normativa */
import { Fragment, useEffect, useMemo, useState } from 'react'
import { db } from '../db'
import { calcularSaldos, resumirObra, compararNormativa, estadoActividad, resumirAlertas, UMBRAL_AL_LIMITE_PCT } from '../domain/motor'
import { eliminarCertificacion, eliminarSuplemento, editarSuplemento, editarCertificacion, reanalizarCertificacionesObra } from '../importador/orquestador'
import { exportarObraExcel } from '../domain/exportar'
import { clasificarLineasCert, consolidarNoContratadas } from '../domain/desglose-cert'
import { encolar } from '../sync/engine'
import type { Obra, Partida, Suplemento, Certificacion, LineaCertificacion, ConceptoNormativo, SaldoPartida } from '../shared/types'
import type { ComparacionNormativa } from '../shared/types'

type SaldoPartidaView = SaldoPartida
import { money, moneyCompact, qty, pct, fecha } from '../format'
import { fdHabilitado } from '../flags'
import { cargarPreciosOficiales, esPrecioModificado, type ValidacionPrecios } from '../domain/precios-oficiales'
import {
  compararManoObra, cargarPreciosOficialesMO, type ResumenComparativaMO,
} from '../domain/comparativa-mo'
import TopBar from './TopBar'

type Tab = 'resumen' | 'partidas' | 'suplementos' | 'certificaciones' | 'estadisticas' | 'normativa'

export default function ObraDetalle({ id, tab, navigate }: { id: string; tab: Tab; navigate: (to: string) => void }) {
  const [obra, setObra] = useState<Obra | null>(null)
  const [partidas, setPartidas] = useState<Partida[]>([])
  const [suplementos, setSuplementos] = useState<Suplemento[]>([])
  const [certs, setCerts] = useState<Certificacion[]>([])
  const [lineas, setLineas] = useState<LineaCertificacion[]>([])
  const [conceptos, setConceptos] = useState<ConceptoNormativo[]>([])
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let alive = true
    void (async () => {
      const o = await db.obras.get(id)
      if (!alive) return
      setObra(o ?? null)
      setPartidas((await db.partidas.where('obraId').equals(id).toArray()).filter((p) => !p.deleted))
      setSuplementos((await db.suplementos.where('obraId').equals(id).toArray()).filter((s) => !s.deleted))
      const certificaciones = (await db.certificaciones.where('obraId').equals(id).toArray()).filter((c) => !c.deleted)
      setCerts(certificaciones)
      const certIds = certificaciones.map((c) => c.id)
      setLineas(certIds.length ? await db.lineasCert.where('certificacionId').anyOf(certIds).toArray() : [])
      setConceptos((await db.conceptosNormativa.where('obraId').equals(id).toArray()).filter((c) => !c.deleted))
    })()
    return () => { alive = false }
  }, [id, tick])

  const resumen = useMemo(
    () => obra ? resumirObra(obra, partidas, suplementos, certs, lineas, conceptos) : null,
    [obra, partidas, suplementos, certs, lineas, conceptos],
  )
  const saldos = useMemo(() => calcularSaldos(partidas, lineas), [partidas, lineas]) as SaldoPartidaView[]
  const alertas = useMemo(() => resumirAlertas(saldos), [saldos])
  const comparNorm = useMemo<ComparacionNormativa | undefined>(
    () => conceptos.length ? compararNormativa(conceptos, certs.reduce((a, c) => a + c.montoCUP, 0)) : undefined,
    [conceptos, certs],
  )

  if (!obra) {
    return (
      <div className="min-h-screen">
        <TopBar title="Obra" onBack={() => navigate('/obras')} />
        <p className="text-center text-slate-400 py-20">Obra no encontrada.</p>
      </div>
    )
  }

  const tabs: { key: Tab; label: string; badge?: string }[] = [
    { key: 'resumen', label: 'Resumen' },
    { key: 'partidas', label: 'Partidas', badge: saldos.length ? String(saldos.length) : undefined },
    { key: 'suplementos', label: 'Suplementos', badge: suplementos.length ? String(suplementos.length) : undefined },
    { key: 'certificaciones', label: 'Certificaciones', badge: certs.length ? String(certs.length) : undefined },
    { key: 'estadisticas', label: 'Estadísticas' },
    ...(conceptos.length ? [{ key: 'normativa' as Tab, label: 'Normativa', badge: String(conceptos.length) }] : []),
  ]

  return (
    <div className="min-h-screen">
      <TopBar title={obra.nombre} onBack={() => navigate('/obras')} />
      <main className="px-4 md:px-8 pb-16 max-w-7xl mx-auto">
        {/* Cabecera de la obra */}
        <div className="glass p-5 md:p-6 mb-5 fade-up">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold">{obra.nombre}</h2>
              <p className="text-slate-400 text-sm mt-1">
                {obra.constructor} · Contrato <span className="text-sky-300 font-semibold">{obra.numeroContrato}</span>
                {obra.codigoObra && <> · Código {obra.codigoObra}</>}
              </p>
              {obra.ubicacion && <p className="text-slate-500 text-xs mt-0.5">{obra.ubicacion}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                className="btn-primary"
                onClick={() => navigate(`/obras/${id}/importar/contrato`)}
                title="Importar presupuesto, suplemento, certificación o tabla normativa"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>
                Importar documento
              </button>
              <button
                className="btn-ghost"
                onClick={() => { if (resumen) void exportarObraExcel(obra, resumen, saldos, certs, conceptos, comparNorm, lineas) }}
                disabled={!resumen}
                title="Descarga la hoja de resumen completa en Excel (resumen, saldos, alertas, certificaciones, no contratadas y normativa)"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>
                <span className="hidden sm:inline">Exportar Excel</span>
                <span className="sm:hidden">Excel</span>
              </button>
              <button
                className="btn-ghost"
                onClick={() => navigate(`/obras/${id}/reporte`)}
                title="Hoja de resumen imprimible (Ctrl+P → «Guardar como PDF»)"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/></svg>
                <span className="hidden sm:inline">Imprimir / PDF</span>
                <span className="sm:hidden">PDF</span>
              </button>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="glass inline-flex gap-1 p-1 mb-5 flex-wrap fade-up" style={{ animationDelay: '.05s' }}>
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => navigate(`/obras/${id}/${t.key === 'resumen' ? '' : t.key}`)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                tab === t.key ? 'bg-sky-500/25 text-sky-200 border border-sky-400/30' : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {t.label}
              {t.badge && <span className="ml-1.5 text-[10px] opacity-70">{t.badge}</span>}
            </button>
          ))}
        </div>

        {tab === 'resumen' && resumen && (
          <TabResumen r={resumen} navigate={navigate} id={id} normativa={comparNorm} alertas={alertas} />
        )}
        {tab === 'partidas' && <TabPartidas saldos={saldos} partidas={partidas} />}
        {tab === 'suplementos' && (
          <TabSuplementos suplementos={suplementos} partidas={partidas} obraId={id} onChanged={() => setTick((t) => t + 1)} />
        )}
        {tab === 'certificaciones' && (
          <TabCertificaciones certs={certs} lineas={lineas} partidas={partidas} onDeleted={() => setTick((t) => t + 1)} obraId={id} />
        )}
        {tab === 'estadisticas' && resumen && (
          <TabEstadisticas r={resumen} saldos={saldos} certs={certs} alertas={alertas} />
        )}
        {tab === 'normativa' && <TabNormativa conceptos={conceptos} comparacion={comparNorm} certificadoAcumulado={resumen?.certificadoAcumuladoCUP ?? 0} />}
      </main>
    </div>
  )
}

/* --------------------------------------------------------------- */

function TabResumen({ r, navigate, id, normativa, alertas }: {
  r: ReturnType<typeof resumirObra>
  navigate: (to: string) => void
  id: string
  normativa?: ComparacionNormativa
  alertas: ReturnType<typeof resumirAlertas>
}) {
  const ejec = Math.min(100, r.pctEjecutado)
  const pctSumin = r.presupuestoTotalCUP > 0 ? (r.presupuestoSuministrosCUP / r.presupuestoTotalCUP) * 100 : 0
  return (
    <div className="fade-up space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Kpi label="Presupuesto contrato" value={`${money(r.presupuestoContratoCUP)} CUP`} />
        <Kpi label="Suplementos" value={`${money(r.presupuestoSuplementosCUP)} CUP`} accent />
        <Kpi label="Certificado acumulado" value={`${money(r.certificadoAcumuladoCUP)} CUP`} />
        <Kpi
          label={r.saldoPorCertificarCUP >= 0 ? 'Saldo por certificar' : 'Exceso sobre presupuesto'}
          value={`${money(Math.abs(r.saldoPorCertificarCUP))} CUP`}
          danger={r.saldoPorCertificarCUP < 0}
          ok={r.saldoPorCertificarCUP >= 0}
        />
      </div>

      {/* Control contra la tabla normativa (concepto 17) */}
      {normativa && (
        <div className={`glass p-5 border-l-4 ${normativa.pasado ? '!border-red-500' : '!border-emerald-500'}`}
          style={{ background: normativa.pasado ? 'rgba(239,68,68,0.08)' : 'rgba(16,185,129,0.06)' }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className={`font-bold ${normativa.pasado ? 'text-red-300' : 'text-emerald-300'}`}>
                {normativa.pasado ? '⚠ Pasado del Precio del Servicio (normativa)' : '✓ Dentro del Precio del Servicio (normativa)'}
              </h3>
              <p className="text-sm text-slate-300 mt-1.5">
                Certificado acumulado <strong className="num">{money(normativa.valorAcumuladoCUP)}</strong> de{' '}
                <strong className="num">{money(normativa.valorNormativaCUP)}</strong> CUP (concepto {normativa.concepto}).
                {normativa.pasado
                  ? <span className="text-red-300 font-bold"> Pasado por {money(normativa.diferenciaCUP)} CUP.</span>
                  : <span> Quedan <strong className="num text-emerald-300">{money(-normativa.diferenciaCUP)} CUP</strong>.</span>}
              </p>
            </div>
            <button className="btn-ghost !text-xs" onClick={() => navigate(`/obras/${id}/normativa`)}>Ver tabla →</button>
          </div>
          {!normativa.pasado && (
            <div className="mt-3 h-2 rounded-full bg-white/5 overflow-hidden">
              <div className="h-full rounded-full" style={{
                width: `${Math.min(100, (normativa.valorAcumuladoCUP / Math.max(1, normativa.valorNormativaCUP)) * 100)}%`,
                background: 'linear-gradient(90deg,#10b981,#34d399)',
              }} />
            </div>
          )}
        </div>
      )}

      {/* Composición del presupuesto: renglones certificables vs suministros */}
      <div className="glass p-6">
        <div className="flex justify-between text-sm mb-2">
          <span className="text-slate-400 font-semibold">Composición del presupuesto</span>
          <span className="text-xs text-slate-500">renglones RC/UO vs suministros (materiales)</span>
        </div>
        <div className="h-3 rounded-full bg-white/5 overflow-hidden flex">
          <div className="h-full" style={{
            width: `${Math.min(100, 100 - pctSumin)}%`,
            background: 'linear-gradient(90deg,#0ea5e9,#38bdf8)',
            boxShadow: '0 0 12px rgba(56,189,248,0.4)',
          }} title={`Renglones: ${money(r.presupuestoRenglonesCUP)} CUP`} />
          <div className="h-full" style={{ width: `${Math.min(100, pctSumin)}%`, background: 'linear-gradient(90deg,#f59e0b,#fbbf24)' }}
            title={`Suministros: ${money(r.presupuestoSuministrosCUP)} CUP`} />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4 text-sm">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-500">Renglones presupuestados</p>
            <p className="font-bold num text-sky-300">{money(r.presupuestoRenglonesCUP)} <span className="text-xs text-slate-500">CUP</span></p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-500">Suministros presupuestados</p>
            <p className="font-bold num text-amber-300">{money(r.presupuestoSuministrosCUP)} <span className="text-xs text-slate-500">CUP</span></p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-500">Certificado en renglones</p>
            <p className="font-bold num">{money(r.certificadoRenglonesCUP)} <span className="text-xs text-slate-500">CUP</span></p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-500">Certificado en suministros</p>
            <p className="font-bold num text-amber-300">{money(r.certificadoSuministrosCUP)} <span className="text-xs text-slate-500">CUP</span></p>
          </div>
        </div>
      </div>

      <div className="glass p-6">
        <div className="flex justify-between text-sm mb-2">
          <span className="text-slate-400 font-semibold">Ejecución del presupuesto</span>
          <span className={`font-extrabold ${r.pctEjecutado > 100 ? 'text-red-400' : 'text-sky-300'}`}>{pct(r.pctEjecutado)}</span>
        </div>
        <div className="h-3 rounded-full bg-white/5 overflow-hidden">
          <div
            className="h-full rounded-full"
            style={{
              width: `${ejec}%`,
              background: r.pctEjecutado > 100 ? 'linear-gradient(90deg,#f87171,#dc2626)' : 'linear-gradient(90deg,#0ea5e9,#38bdf8,#7dd3fc)',
              boxShadow: '0 0 12px rgba(56,189,248,0.4)',
            }}
          />
        </div>
        <div className="flex justify-between mt-2 text-[11px] text-slate-500">
          <span>{money(r.certificadoAcumuladoCUP)} certificado</span>
          <span>{money(r.presupuestoTotalCUP)} presupuesto total</span>
        </div>
      </div>

      {/* Alerta de excesos — lo que el inversionista necesita ver primero */}
      {r.nPartidasExcedidas > 0 && (
        <div className="glass p-6 border-l-4 border-red-500" style={{ background: 'rgba(239,68,68,0.08)' }}>
          <h3 className="font-bold text-red-300 flex items-center gap-2">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
            El constructor se ha excedido en {r.nPartidasExcedidas} actividad{r.nPartidasExcedidas !== 1 ? 'es' : ''}
          </h3>
          <p className="text-sm text-slate-300 mt-2">
            Los excesos acumulados representan <strong className="text-red-300">{money(r.valorTotalExcesosCUP)} CUP</strong> por encima de los volúmenes contratados y suplementados.
          </p>
          {alertas.excedidas.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-xs font-semibold text-red-300 select-none">
                Ver {alertas.excedidas.length} actividad{alertas.excedidas.length !== 1 ? 'es' : ''} excedida{alertas.excedidas.length !== 1 ? 's' : ''} →
              </summary>
              <div className="mt-3 overflow-x-auto">
                <table className="table-glass min-w-[700px]">
                  <thead><tr><th>Código</th><th>Descripción</th><th className="num">Contratado</th><th className="num">Certificado</th><th className="num">Exceso</th><th className="num">Valor exceso</th></tr></thead>
                  <tbody>
                    {alertas.excedidas.map((s) => (
                      <tr key={s.partidaId}>
                        <td className="font-mono text-sky-300">{s.codigo}</td>
                        <td className="max-w-xs truncate" title={s.descripcion}>{s.descripcion}</td>
                        <td className="num">{qty(s.contratado)} {s.um}</td>
                        <td className="num">{qty(s.certificadoAcumulado)}</td>
                        <td className="num text-red-400 font-semibold">+{qty(s.certificadoAcumulado - s.contratado)}</td>
                        <td className="num text-red-400 font-bold">{money(Math.max(0, s.importeCertificado - s.importeContratado))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
          <button className="btn-ghost mt-4 !text-red-300" onClick={() => navigate(`/obras/${id}/partidas`)}>
            Ver detalle de partidas →
          </button>
        </div>
      )}

      {/* Alerta temprana: actividades cerca del techo (≥90% sin exceder) — v1.4.0 */}
      {alertas.alLimite.length > 0 && (
        <div className="glass p-6 border-l-4 !border-amber-500" style={{ background: 'rgba(245,158,11,0.07)' }}>
          <h3 className="font-bold text-amber-300 flex items-center gap-2">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
            {alertas.alLimite.length} actividad{alertas.alLimite.length !== 1 ? 'es' : ''} al límite del techo (≥{UMBRAL_AL_LIMITE_PCT}% ejecutado)
          </h3>
          <p className="text-sm text-slate-300 mt-2">
            Están a punto de agotar su volumen contratado: les queda <strong className="text-amber-300">{money(alertas.pendienteAlLimiteCUP)} CUP</strong> por certificar.
            Revisa el contrato antes de la próxima certificación (solicita suplemento o frena esa actividad).
          </p>
          <details className="mt-3">
            <summary className="cursor-pointer text-xs font-semibold text-amber-300 select-none">
              Ver {alertas.alLimite.length} actividad{alertas.alLimite.length !== 1 ? 'es' : ''} al límite →
            </summary>
            <div className="mt-3 overflow-x-auto">
              <table className="table-glass min-w-[760px]">
                <thead><tr><th>Código</th><th>Descripción</th><th className="num">Contratado</th><th className="num">Certificado</th><th className="num">Pendiente</th><th className="num">% Ejec.</th><th className="num">Pendiente (CUP)</th></tr></thead>
                <tbody>
                  {alertas.alLimite.map((s) => (
                    <tr key={s.partidaId}>
                      <td className="font-mono text-sky-300">{s.codigo}</td>
                      <td className="max-w-xs truncate" title={s.descripcion}>{s.descripcion}</td>
                      <td className="num">{qty(s.contratado)} {s.um}</td>
                      <td className="num">{qty(s.certificadoAcumulado)}</td>
                      <td className="num text-amber-300 font-semibold">{qty(Math.max(0, s.saldoCantidad))}</td>
                      <td className="num font-bold">{pct(s.pctEjecutado)}</td>
                      <td className="num text-amber-300 font-bold">{money(Math.max(0, s.importeSaldo))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-3 md:gap-4">
        <Kpi label="Partidas presupuestadas" value={String(r.nPartidas)} />
        <Kpi label="Certificaciones presentadas" value={String(r.nCertificaciones)} />
        <Kpi
          label="Última certificación"
          value={r.ultimaCertificacion ? `No. ${r.ultimaCertificacion.numero} · ${r.ultimaCertificacion.periodo}` : '—'}
        />
      </div>
    </div>
  )
}

function TabPartidas({ saldos, partidas }: { saldos: SaldoPartidaView[]; partidas: Partida[] }) {
  const [q, setQ] = useState('')
  const [soloExcedidas, setSoloExcedidas] = useState(false)
  const [soloAlLimite, setSoloAlLimite] = useState(false)
  const [etapa, setEtapa] = useState('')
  /** fila expandida para ver los suministros anidados bajo su renglón RC */
  const [expandida, setExpandida] = useState<string | null>(null)
  const [verSuministros, setVerSuministros] = useState(true)
  // FD-3 · validación de precios contra el renglón oficial (F-E.2)
  const [validacion, setValidacion] = useState<ValidacionPrecios | null>(null)
  const [cargandoPrecios, setCargandoPrecios] = useState(false)
  // FD-3b · comparativa de mano de obra contra PreconsNav (umbral 5×)
  const [comparativaMO, setComparativaMO] = useState<ResumenComparativaMO | null>(null)
  const [cargandoMO, setCargandoMO] = useState(false)
  const etapas = [...new Set(saldos.map((s) => s.etapa).filter(Boolean))] as string[]

  const filtrados = saldos.filter((s) => {
    if (soloExcedidas && !s.excedida) return false
    if (soloAlLimite && estadoActividad(s) !== 'Al límite') return false
    if (etapa && s.etapa !== etapa) return false
    const t = q.trim().toLowerCase()
    if (!t) return true
    return s.codigo.includes(t) || s.descripcion.toLowerCase().includes(t)
  })

  // Suministros por código RC (los anida bajo su renglón constructivo)
  const sumisPorRC = useMemo(() => {
    const m = new Map<string, Partida[]>()
    for (const p of partidas) {
      if (p.deleted || !p.codigoSuministro) continue
      const arr = m.get(p.codigo) || []
      arr.push(p)
      m.set(p.codigo, arr)
    }
    return m
  }, [partidas])

  // Precio unitario importado por código RC (para la validación FD-3)
  const precioPorCodigo = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of partidas) {
      if (p.deleted || p.codigoSuministro) continue
      if (!m.has(p.codigo)) m.set(p.codigo, p.precioUnitario)
    }
    return m
  }, [partidas])

  async function validarPrecios() {
    setCargandoPrecios(true)
    try {
      const v = await cargarPreciosOficiales([...precioPorCodigo.keys()])
      setValidacion(v)
    } finally {
      setCargandoPrecios(false)
    }
  }

  // FD-3b: comparativa de mano de obra de las partidas vivas contra el
  // componente MO oficial de PreconsNav (umbral 5×).
  async function compararManoObraPartidas() {
    setCargandoMO(true)
    try {
      const v = await cargarPreciosOficialesMO([...precioPorCodigo.keys()])
      if (!v) { setComparativaMO(null); return }
      const renglones = [...precioPorCodigo.entries()].map(([codigo, precioUnitario]) => ({
        codigo,
        descripcion: saldos.find((s) => s.codigo === codigo)?.descripcion ?? '',
        precioUnitario,
      }))
      setComparativaMO(compararManoObra(renglones, v.precios, v.versionBaseVigente))
    } finally {
      setCargandoMO(false)
    }
  }

  const nModificados = validacion
    ? [...precioPorCodigo.entries()].filter(([codigo, precio]) =>
        esPrecioModificado(codigo, precio, validacion.precios),
      ).length
    : 0

  // Totales del subconjunto filtrado (información de control al pie)
  const totales = useMemo(() => filtrados.reduce((acc, s) => ({
    contratado: acc.contratado + s.importeContratado,
    certificado: acc.certificado + s.importeCertificado,
    saldo: acc.saldo + Math.max(0, s.importeSaldo),
    exceso: acc.exceso + Math.max(0, -(s.importeSaldo)),
  }), { contratado: 0, certificado: 0, saldo: 0, exceso: 0 }), [filtrados])

  return (
    <div className="fade-up space-y-4">
      <div className="glass flex flex-col md:flex-row gap-3 p-4">
        <input className="input-glass flex-1" placeholder="Buscar código o descripción…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input-glass md:w-64!" value={etapa} onChange={(e) => setEtapa(e.target.value)}>
          <option value="">Todas las etapas</option>
          {etapas.map((e2) => <option key={e2} value={e2}>{e2}</option>)}
        </select>
        <label className="btn-ghost cursor-pointer select-none whitespace-nowrap">
          <input type="checkbox" className="accent-red-500" checked={soloExcedidas} onChange={(e) => setSoloExcedidas(e.target.checked)} />
          Solo excedidas
        </label>
        <label className="btn-ghost cursor-pointer select-none whitespace-nowrap" title={`Actividades con ≥${UMBRAL_AL_LIMITE_PCT}% ejecutado, sin exceder`}>
          <input type="checkbox" className="accent-amber-500" checked={soloAlLimite} onChange={(e) => setSoloAlLimite(e.target.checked)} />
          Solo al límite
        </label>
        <label className="btn-ghost cursor-pointer select-none whitespace-nowrap" title="Muestra los suministros (materiales) anidados bajo cada renglón">
          <input type="checkbox" className="accent-sky-500" checked={verSuministros} onChange={(e) => setVerSuministros(e.target.checked)} />
          Ver suministros
        </label>
        {fdHabilitado('FD-3') && (
          <button
            className="btn-ghost whitespace-nowrap"
            disabled={cargandoPrecios || saldos.length === 0}
            title="FD-3: compara el precio unitario importado contra el renglón oficial del PRECONS vigente y marca las desviaciones como «precio modificado»"
            onClick={() => void validarPrecios()}
          >
            {cargandoPrecios ? 'Validando…' : validacion ? 'Revalidar precios' : 'Validar precios oficiales'}
          </button>
        )}
        {fdHabilitado('FD-3') && (
          <button
            className="btn-ghost whitespace-nowrap"
            disabled={cargandoMO || saldos.length === 0}
            title="Compara el precio de mano de obra de cada partida contra el componente oficial de la base PreconsNav. Advierte si excede 5 veces (indicando por cuánto va multiplicado); hasta 5× es correcto y se notifica igual."
            onClick={() => void compararManoObraPartidas()}
          >
            {cargandoMO ? 'Comparando…' : comparativaMO ? 'Recomparar mano de obra' : 'Comparar mano de obra'}
          </button>
        )}
      </div>

      {fdHabilitado('FD-3') && validacion && (
        <div className={`glass p-3 text-sm ${nModificados > 0 ? 'border-l-4 !border-amber-500 text-amber-300' : 'text-emerald-300'}`}>
          {nModificados > 0 ? (
            <p>
              ⚠ <strong>{nModificados}</strong> renglón{nModificados !== 1 ? 'es' : ''} con precio modificado respecto al renglón oficial
              {validacion.versionBaseVigente ? ` (base PRECONS v${validacion.versionBaseVigente})` : ''}.
            </p>
          ) : (
            <p>
              ✓ Precios verificados contra el renglón oficial
              {validacion.versionBaseVigente ? ` (base PRECONS v${validacion.versionBaseVigente})` : ''} — sin desviaciones.
            </p>
          )}
        </div>
      )}

      {comparativaMO && comparativaMO.total > 0 && (
        <div
          className={`glass p-3 text-sm border-l-4 ${comparativaMO.tieneExcedidas ? '!border-red-500 text-red-300' : '!border-emerald-500 text-emerald-300'}`}
          style={comparativaMO.tieneExcedidas ? { background: 'rgba(239,68,68,0.07)' } : undefined}
        >
          {comparativaMO.tieneExcedidas ? (
            <>
              <p>
                ⚠ Mano de obra: <strong>{comparativaMO.excedidas}</strong> de {comparativaMO.total} renglones
                {' '}EXCEDEN 5 veces el precio oficial de PreconsNav
                {comparativaMO.versionBaseVigente ? ` (base v${comparativaMO.versionBaseVigente})` : ''}.
                {' '}Revise las partidas marcadas con el multiplicador.
              </p>
              <div className="mt-2 max-h-40 overflow-y-auto text-xs text-slate-300">
                {comparativaMO.renglones
                  .filter((x) => x.nivel === 'alerta')
                  .sort((a, b) => (b.multiplicador ?? 0) - (a.multiplicador ?? 0))
                  .map((x) => (
                    <p key={x.codigo} className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sky-300">{x.codigo}</span>
                      <span>importado {money(x.precioImportado)}</span>
                      <span className="text-slate-600">vs MO oficial</span>
                      <span>{money(x.moOficial ?? 0)}</span>
                      <span className="text-red-400 font-bold">→ ×{x.multiplicadorTxt} (máx. 5,00)</span>
                    </p>
                  ))}
              </div>
            </>
          ) : (
            <p>
              ✓ Mano de obra verificada contra PreconsNav
              {comparativaMO.versionBaseVigente ? ` (base v${comparativaMO.versionBaseVigente})` : ''}
              {': '}
              <strong>
                {comparativaMO.dentroDeRango === comparativaMO.total
                  ? `los ${comparativaMO.total} renglones dentro del límite de 5 veces el precio oficial`
                  : `${comparativaMO.dentroDeRango} dentro del límite de 5×`}
              </strong>
              {comparativaMO.sinCotejo > 0 && ` y ${comparativaMO.sinCotejo} sin cotejo posible (código no está en la base).`}
            </p>
          )}
        </div>
      )}

      <div className="glass overflow-hidden">
        <div className="overflow-x-auto max-h-[70vh] overflow-y-auto">
          <table className="table-glass min-w-[900px]">
            <thead>
              <tr>
                <th>Código</th><th>Descripción</th><th>UM</th><th>Etapa</th>
                <th className="num">Contratado</th><th className="num">Certificado</th>
                <th className="num">Saldo</th><th className="num">% Ejec.</th><th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((s) => {
                const sumis = verSuministros ? (sumisPorRC.get(s.codigo) || []) : []
                const abierta = expandida === s.codigo && sumis.length > 0
                return (
                  <Fragment key={s.partidaId + s.codigo}>
                    <tr className={abierta ? '!bg-sky-500/10' : ''}>
                      <td className="font-mono text-sky-300 font-semibold">
                        {sumis.length > 0 && verSuministros ? (
                          <button
                            className="inline-flex items-center gap-1.5 hover:text-sky-100 transition-colors"
                            onClick={() => setExpandida(abierta ? null : s.codigo)}
                            title={`${sumis.length} suministro${sumis.length !== 1 ? 's' : ''} anidado${sumis.length !== 1 ? 's' : ''}`}
                          >
                            <span className="text-[9px] text-slate-500">{abierta ? '▼' : '▶'}</span>
                            {s.codigo}
                          </button>
                        ) : s.codigo}
                        {validacion
                          && validacion.precios.has(s.codigo)
                          && esPrecioModificado(
                            s.codigo,
                            precioPorCodigo.get(s.codigo) ?? 0,
                            validacion.precios,
                          ) && (
                          <span
                            className="badge badge-warn ml-1.5 !text-[9px] !px-1.5 !py-0"
                            title={`Precio importado ${precioPorCodigo.get(s.codigo) ?? 0} vs oficial ${
                              validacion.precios.get(s.codigo)?.precio ?? '—'
                            } — «precio modificado» (FD-3)`}
                          >
                            precio modificado
                          </span>
                        )}
                        {comparativaMO && (() => {
                          const r = comparativaMO.renglones.find((x) => x.codigo === s.codigo)
                          if (!r || (r.nivel !== 'alerta' && r.nivel !== 'correcto')) return null
                          const excede = r.nivel === 'alerta'
                          return (
                            <span
                              className={`badge ml-1.5 !text-[9px] !px-1.5 !py-0 ${excede ? 'badge-danger' : 'badge-ok'}`}
                              title={r.mensaje}
                            >
                              MO ×{r.multiplicadorTxt}{excede ? ' — excede 5× PreconsNav' : ''}
                            </span>
                          )
                        })()}
                      </td>
                      <td className="max-w-xs truncate" title={s.descripcion}>{s.descripcion}</td>
                      <td className="text-slate-400">{s.um}</td>
                      <td className="text-slate-400 text-xs max-w-32 truncate" title={s.etapa}>{s.etapa}</td>
                      <td className="num">{qty(s.contratado)}</td>
                      <td className="num">{qty(s.certificadoAcumulado)}</td>
                      <td className={`num font-semibold ${s.saldoCantidad < 0 ? 'text-red-400' : 'text-emerald-400'}`}>{qty(s.saldoCantidad)}</td>
                      <td className={`num ${s.pctEjecutado > 100 ? 'text-red-400 font-bold' : ''}`}>{pct(s.pctEjecutado)}</td>
                      <td>
                        {estadoActividad(s) === 'Excedida' ? <span className="badge badge-danger">Excedida</span>
                          : estadoActividad(s) === 'Al límite' ? <span className="badge badge-warn" title={`≥${UMBRAL_AL_LIMITE_PCT}% ejecutado — cerca del techo`}>Al límite</span>
                          : <span className="badge badge-ok">Saldo</span>}
                      </td>
                    </tr>
                    {abierta && sumis.map((p) => (
                      <tr key={p.id} className="!bg-amber-500/5">
                        <td className="pl-8 font-mono text-amber-300 text-xs" title="Código del suministro (materiales)">{p.codigoSuministro}</td>
                        <td className="text-xs text-slate-400 max-w-xs truncate" title={p.descripcion}>
                          <span className="badge badge-warn !text-[9px] !px-1.5 !py-0 mr-1.5">SUM</span>{p.descripcion}
                        </td>
                        <td className="text-xs text-slate-500">{p.um}</td>
                        <td className="text-xs text-slate-600" />
                        <td colSpan={3} className="text-xs text-slate-600">Suministro (materiales) del renglón — no certificable solo</td>
                        <td className="num text-xs text-amber-300">{money(p.importe)}</td>
                        <td />
                      </tr>
                    ))}
                  </Fragment>
                )
              })}
              {filtrados.length === 0 && (
                <tr><td colSpan={9} className="text-center text-slate-500 py-8">Sin partidas que coincidan.</td></tr>
              )}
            </tbody>
            <tfoot>
              <tr className="!border-t !border-white/10">
                <td colSpan={4} className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  {filtrados.length} actividades · totales del filtro
                </td>
                <td className="num font-bold">{money(totales.contratado)}</td>
                <td className="num font-bold">{money(totales.certificado)}</td>
                <td className={`num font-bold ${totales.exceso > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                  {money(totales.exceso > 0 ? totales.exceso : totales.saldo)}
                </td>
                <td className="num font-bold">{pct(totales.contratado > 0 ? (totales.certificado / totales.contratado) * 100 : 0)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <p className="text-xs text-slate-500">
        Los renglones RC/UO (código de 6 dígitos) son certificables; los suministros anidados (código de ~10 dígitos,
        marcados <span className="badge badge-warn !text-[9px] !px-1.5 !py-0">SUM</span>) son materiales del renglón:
        aportan valor al presupuesto pero no se certifican solos. Pulsa un código con ▶ para desplegar sus suministros.
      </p>
    </div>
  )
}

function TabSuplementos({ suplementos, partidas, obraId, onChanged }: {
  suplementos: Suplemento[]
  partidas: Partida[]
  obraId: string
  onChanged: () => void
}) {
  const [borrando, setBorrando] = useState<Suplemento | null>(null)
  const [editando, setEditando] = useState<Suplemento | null>(null)
  const [error, setError] = useState('')

  async function confirmarBorrado() {
    if (!borrando) return
    try {
      const { obraId: obraDeSupl, partidaIds } = await eliminarSuplemento(borrando.id)
      await encolar('suplemento', borrando.id, 'delete', null)
      for (const pid of partidaIds) await encolar('partida', pid, 'delete', null)
      const obra = await db.obras.get(obraDeSupl)
      if (obra) await encolar('obra', obraDeSupl, 'upsert', obra)
      // REANÁLISIS RETROACTIVO: sin este suplemento, las certificaciones
      // presentadas antes de él deben reverificarse contra el presupuesto restante.
      const re = await reanalizarCertificacionesObra(obraId)
      for (const c of re.certs) await encolar('certificacion', c.id, 'upsert', c)
      for (const l of re.lineasRematcheadas) await encolar('lineaCert', l.id, 'upsert', l)
      setBorrando(null)
      onChanged()
    } catch (e: any) {
      setError(String(e?.message || e))
      setBorrando(null)
    }
  }

  if (suplementos.length === 0) {
    return (
      <div className="glass p-10 text-center fade-up">
        <div className="text-4xl mb-3">📎</div>
        <h3 className="font-bold">Sin suplementos importados</h3>
        <p className="text-slate-400 text-sm mt-2">Importa los suplementos del contrato para adicionar volúmenes y partidas nuevas.</p>
      </div>
    )
  }
  return (
    <div className="space-y-4 fade-up">
      {error && <p className="text-red-300 text-sm glass !rounded-xl p-3" style={{ background: 'rgba(239,68,68,0.08)' }}>{error}</p>}
      {suplementos.sort((a, b) => a.numero - b.numero).map((s) => {
        const parts = partidas.filter((p) => p.origen.tipo === 'suplemento' && p.origen.suplementoId === s.id && !p.codigoSuministro)
        const sums = partidas.filter((p) => p.origen.tipo === 'suplemento' && p.origen.suplementoId === s.id && p.codigoSuministro)
        return (
          <div key={s.id} className="glass glass-hover p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="badge badge-info">Suplemento No. {s.numero}</span>
                <h3 className="font-bold text-lg mt-2">{s.descripcion}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {fecha(s.fecha)} · {parts.length} partidas + {sums.length} suministros · {s.nListados} listado{s.nListados !== 1 ? 's' : ''}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">Valor total</p>
                  <p className="text-xl font-extrabold num text-sky-300">{money(s.montoCUP)} <span className="text-xs text-slate-400">CUP</span></p>
                  <p className="text-[11px] text-slate-500 num">renglones {money(s.montoRenglonesCUP)}</p>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => { setEditando(s); setError('') }} title="Editar suplemento" aria-label="Editar suplemento"
                    className="p-2 rounded-lg hover:bg-white/10 text-slate-400 hover:text-sky-300 transition-colors">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
                  </button>
                  <button onClick={() => { setBorrando(s); setError('') }} title="Eliminar suplemento (devuelve volúmenes)" aria-label="Eliminar suplemento"
                    className="p-2 rounded-lg hover:bg-white/10 text-slate-400 hover:text-red-400 transition-colors">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      })}

      {/* Modal borrar suplemento */}
      {borrando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(2,6,23,0.7)', backdropFilter: 'blur(4px)' }} onClick={() => setBorrando(null)}>
          <div className="glass p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-extrabold text-red-300">⚠ Eliminar Suplemento No. {borrando.numero}</h3>
            <p className="text-sm text-slate-300 mt-3">
              Se eliminarán sus partidas y suministros ({money(borrando.montoCUP)} CUP) y los volúmenes
              volverán al presupuesto. Si ya certificaste contra partidas de este suplemento, revisa los
              saldos después (podrían quedar actividades excedidas).
            </p>
            <div className="flex justify-end gap-3 mt-6">
              <button className="btn-ghost" onClick={() => setBorrando(null)}>Cancelar</button>
              <button className="btn-danger" onClick={() => void confirmarBorrado()}>Eliminar suplemento</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal editar suplemento */}
      {editando && (
        <EditarSuplementoModal
          supl={editando}
          onClose={() => setEditando(null)}
          onSaved={() => { setEditando(null); onChanged() }}
        />
      )}
    </div>
  )
}

function EditarSuplementoModal({ supl, onClose, onSaved }: { supl: Suplemento; onClose: () => void; onSaved: () => void }) {
  const [numero, setNumero] = useState<number | ''>(supl.numero)
  const [descripcion, setDescripcion] = useState(supl.descripcion)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function guardar() {
    if (numero === '' || !descripcion.trim()) { setError('Nº y descripción son obligatorios.'); return }
    setBusy(true); setError('')
    try {
      const editado = await editarSuplemento(supl.id, { numero: Number(numero), descripcion: descripcion.trim() })
      await encolar('suplemento', supl.id, 'upsert', editado)
      onSaved()
    } catch (e: any) {
      setError(String(e?.message || e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(2,6,23,0.7)', backdropFilter: 'blur(4px)' }} onClick={onClose}>
      <div className="glass p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-extrabold mb-4">Editar Suplemento No. {supl.numero}</h3>
        {error && <p className="text-red-300 text-sm mb-4">{error}</p>}
        <label className="label-glass">Número de suplemento</label>
        <input type="number" min={1} className="input-glass w-full mb-4" value={numero} onChange={(e) => setNumero(e.target.value === '' ? '' : Number(e.target.value))} />
        <label className="label-glass">Descripción</label>
        <input className="input-glass w-full" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        <div className="flex justify-end gap-3 mt-6">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" disabled={busy} onClick={() => void guardar()}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  )
}

function TabCertificaciones({ certs, lineas, partidas, onDeleted, obraId }: {
  certs: Certificacion[]
  lineas: LineaCertificacion[]
  partidas: Partida[]
  onDeleted: () => void
  obraId: string
}) {
  const [confirmar, setConfirmar] = useState<string | null>(null)
  const [editando, setEditando] = useState<Certificacion | null>(null)
  /** Certificación cuyo desglose está expandido (null = todas plegadas) */
  const [expandida, setExpandida] = useState<string | null>(null)

  async function borrar(certId: string) {
    await eliminarCertificacion(obraId, certId)
    const c = certs.find((x) => x.id === certId)
    if (c) await encolar('certificacion', c.id, 'delete', null)
    const lineasBorradas = await db.lineasCert.where('certificacionId').equals(certId).toArray()
    for (const l of lineasBorradas) await encolar('lineaCert', l.id, 'delete', null)
    // REANÁLISIS RETROACTIVO: al quitar una certificación, las siguientes
    // pierden «previas» y deben recalcularse sus excesos/acumulado.
    const re = await reanalizarCertificacionesObra(obraId)
    for (const cc of re.certs) await encolar('certificacion', cc.id, 'upsert', cc)
    for (const l of re.lineasRematcheadas) await encolar('lineaCert', l.id, 'upsert', l)
    setConfirmar(null)
    onDeleted()
  }

  // Desglose por certificación (memoizado: se recalcula solo si cambian
  // certs/lineas/partidas — p.ej. tras borrar una certificación).
  const desgloses = useMemo(() => {
    const m = new Map<string, ReturnType<typeof clasificarLineasCert>>()
    for (const c of certs) m.set(c.id, clasificarLineasCert(partidas, lineas, c))
    return m
  }, [certs, lineas, partidas])

  // Consolidado de actividades no contratadas de TODA la obra
  const noContratadasObra = useMemo(() => consolidarNoContratadas(certs, lineas), [certs, lineas])
  const valorNoContratadoObra = noContratadasObra.reduce((a, n) => a + n.importe, 0)

  if (certs.length === 0) {
    return (
      <div className="glass p-10 text-center fade-up">
        <div className="text-4xl mb-3">🧾</div>
        <h3 className="font-bold">Sin certificaciones importadas</h3>
        <p className="text-slate-400 text-sm mt-2 max-w-md mx-auto">
          Importa cada certificación que presente el constructor. La app descuenta automáticamente los saldos y te alerta de excesos.
        </p>
      </div>
    )
  }

  const sorted = [...certs].sort((a, b) => a.numero - b.numero)
  return (
    <div className="space-y-4 fade-up">
      {/* ── Consolidado de actividades NO contratadas de toda la obra ── */}
      {noContratadasObra.length > 0 && (
        <div className="glass p-5 border-l-4 !border-amber-500" style={{ background: 'rgba(245,158,11,0.06)' }}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-bold text-amber-300">
                ⚠ {noContratadasObra.length} actividad{noContratadasObra.length !== 1 ? 'es' : ''} certificada{noContratadasObra.length !== 1 ? 's' : ''} sin contrato en toda la obra
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                El constructor certificó actividades que no están en el presupuesto ni en suplementos. Revisa cada una: exige suplemento o corrección de la certificación.
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider text-slate-500">Valor sin contrato</p>
              <p className="text-xl font-extrabold num text-amber-300">{money(valorNoContratadoObra)} <span className="text-xs text-slate-400">CUP</span></p>
            </div>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="table-glass min-w-[820px]">
              <thead>
                <tr>
                  <th>Código</th><th>Descripción</th><th>UM</th>
                  <th className="num">Cantidad</th><th className="num">Precio unit.</th>
                  <th className="num">Importe (CUP)</th><th className="num">Aparece en certs.</th>
                </tr>
              </thead>
              <tbody>
                {noContratadasObra.map((n) => (
                  <tr key={n.codigo}>
                    <td className="font-mono text-amber-300">{n.codigo}</td>
                    <td className="max-w-xs truncate" title={n.descripcion}>{n.descripcion}</td>
                    <td className="text-slate-400 text-xs">{n.um}</td>
                    <td className="num">{qty(n.cantidad)}</td>
                    <td className="num">{money(n.precioUnitario)}</td>
                    <td className="num text-amber-300 font-bold">{money(n.importe)}</td>
                    <td className="num text-slate-400">{n.certificaciones.join(' · ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500 mt-3">
            Este consolidado también sale en la hoja «No contratadas» del Excel de la obra (botón Excel arriba).
          </p>
        </div>
      )}

      {sorted.map((c) => {
        const d = desgloses.get(c.id)
        const abierto = expandida === c.id
        return (
        <div key={c.id} className="glass p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-3">
                <span className="badge badge-info">Certificación No. {c.numero}</span>
                <span className="text-slate-300 font-semibold">{c.periodo}</span>
              </div>
              <p className="text-xs text-slate-500 mt-1.5">Registrada: {fecha(c.fechaRegistro)}</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Valor total</p>
                <p className="text-xl font-extrabold num">{money(c.montoCUP)} <span className="text-xs text-slate-400">CUP</span></p>
                <p className="text-[11px] text-slate-500 num">renglones {money(c.montoRenglonesCUP)}</p>
              </div>
              <div className="flex gap-1">
                <button onClick={() => setEditando(c)} title="Editar certificación" aria-label="Editar certificación"
                  className="p-2 rounded-lg hover:bg-white/10 text-slate-400 hover:text-sky-300 transition-colors">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
                </button>
                {confirmar === c.id ? (
                  <div className="flex gap-2">
                    <button className="btn-danger !px-3 !py-1.5 !text-xs" onClick={() => void borrar(c.id)}>Confirmar</button>
                    <button className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => setConfirmar(null)}>Cancelar</button>
                  </div>
                ) : (
                  <button className="p-2 rounded-lg hover:bg-white/10 text-slate-400 hover:text-red-400 transition-colors" onClick={() => setConfirmar(c.id)} title="Eliminar certificación (devuelve saldos)" aria-label="Eliminar certificación">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Resumen del análisis congelado + desglose calculado de las líneas */}
          <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <MiniStat label="Líneas certificadas" value={String(c.analisis.nLineas + c.analisis.nLineasSuministro)} />
            <MiniStat
              label="Actividades en exceso"
              value={String(c.analisis.nActividadesExceso)}
              danger={c.analisis.nActividadesExceso > 0}
            />
            <MiniStat
              label="Valor en exceso"
              value={`${money(c.analisis.valorExcesoCUP)} CUP`}
              danger={c.analisis.valorExcesoCUP > 0}
            />
            <MiniStat
              label="No presupuestadas"
              value={`${c.analisis.nNoEncontradas}${d && d.noContratadas.length ? ` (${money(d.valorNoContratadasCUP)} CUP)` : ''}`}
              danger={c.analisis.nNoEncontradas > 0}
            />
          </div>

          {/* Desglose completo: contratadas / excedidas / no contratadas / suministros */}
          <button
            onClick={() => setExpandida(abierto ? null : c.id)}
            className="mt-4 w-full flex items-center justify-between text-sm font-semibold text-sky-300 hover:text-sky-200 transition-colors"
          >
            <span>
              {abierto ? 'Ocultar detalle de la certificación' : 'Ver detalle completo de la certificación'}
              {!abierto && d && (
                <span className="ml-2 text-xs font-normal text-slate-500">
                  {d.contratadas.length} contratada{d.contratadas.length !== 1 ? 's' : ''}
                  {d.excedidas.length > 0 && <span className="text-red-400"> · {d.excedidas.length} excedida{d.excedidas.length !== 1 ? 's' : ''}</span>}
                  {d.noContratadas.length > 0 && <span className="text-amber-400"> · {d.noContratadas.length} sin contrato</span>}
                  {d.suministros.length > 0 && <span> · {d.suministros.length} suministro{d.suministros.length !== 1 ? 's' : ''}</span>}
                </span>
              )}
            </span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
              className={`transition-transform ${abierto ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6"/></svg>
          </button>

          {abierto && d && (
            <div className="mt-3 space-y-5">
              {/* No contratadas (el foco de esta revisión) */}
              {d.noContratadas.length > 0 ? (
                <details open className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                  <summary className="cursor-pointer text-sm font-bold text-amber-300 select-none">
                    ⚠ Actividades SIN contrato ({d.noContratadas.length}) — {money(d.valorNoContratadasCUP)} CUP
                  </summary>
                  <p className="text-xs text-slate-400 mt-2 mb-3">
                    Certificadas fuera del presupuesto y los suplementos. Verifica si falta un suplemento o si el código está mal escrito en el archivo del constructor.
                  </p>
                  <div className="overflow-x-auto">
                    <table className="table-glass min-w-[760px]">
                      <thead><tr><th>Código</th><th>Descripción</th><th>UM</th><th className="num">Cantidad</th><th className="num">Precio unit.</th><th className="num">Importe (CUP)</th>{/* nLineas solo visible si >1 */}</tr></thead>
                      <tbody>
                        {d.noContratadas.map((x) => (
                          <tr key={x.codigo}>
                            <td className="font-mono text-amber-300">{x.codigo}</td>
                            <td className="max-w-xs truncate" title={x.descripcion}>{x.descripcion}</td>
                            <td className="text-slate-400 text-xs">{x.um}</td>
                            <td className="num">{qty(x.cantidad)}</td>
                            <td className="num">{money(x.precioUnitario)}</td>
                            <td className="num text-amber-300 font-bold">{money(x.importe)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              ) : (
                <p className="text-sm text-emerald-300">✓ Ninguna actividad sin contrato en esta certificación.</p>
              )}

              {/* Excedidas */}
              {d.excedidas.length > 0 && (
                <details className="rounded-xl border border-red-500/30 bg-red-500/5 p-4">
                  <summary className="cursor-pointer text-sm font-bold text-red-300 select-none">
                    ⚠ Actividades excedidas ({d.excedidas.length}) — {money(d.valorExcedidasCUP)} CUP de exceso
                  </summary>
                  <div className="mt-3 overflow-x-auto">
                    <table className="table-glass min-w-[820px]">
                      <thead><tr><th>Código</th><th>Descripción</th><th className="num">Contratado</th><th className="num">Certif. acum.</th><th className="num">Certifica ahora</th><th className="num">Exceso</th><th className="num">Valor exceso</th></tr></thead>
                      <tbody>
                        {d.excedidas.map((x) => (
                          <tr key={x.codigo}>
                            <td className="font-mono text-sky-300">{x.codigo}</td>
                            <td className="max-w-xs truncate" title={x.descripcion}>{x.descripcion}</td>
                            <td className="num">{qty(x.contratado ?? 0)} {x.um}</td>
                            <td className="num">{qty(x.certificadoAcumulado ?? 0)}</td>
                            <td className="num">{qty(x.cantidad)}</td>
                            <td className="num text-red-400 font-bold">+{qty(x.excesoCantidad ?? 0)}</td>
                            <td className="num text-red-400 font-bold">{money((x.excesoCantidad ?? 0) * x.precioUnitario)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}

              {/* Contratadas (dentro del techo) */}
              <details className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <summary className="cursor-pointer text-sm font-bold text-slate-300 select-none">
                  ✓ Actividades contratadas ({d.contratadas.length})
                </summary>
                {d.contratadas.length === 0 ? (
                  <p className="text-xs text-slate-500 mt-3">Ningún renglón matcheado dentro del techo contratado en esta certificación.</p>
                ) : (
                  <div className="mt-3 overflow-x-auto max-h-72 overflow-y-auto">
                    <table className="table-glass min-w-[820px]">
                      <thead><tr><th>Código</th><th>Descripción</th><th className="num">Certifica ahora</th><th className="num">Importe (CUP)</th><th className="num">Contratado</th><th className="num">Certif. acum.</th><th className="num">Restante</th></tr></thead>
                      <tbody>
                        {d.contratadas.map((x) => {
                          const restante = Math.max(0, (x.contratado ?? 0) - (x.certificadoAcumulado ?? 0))
                          return (
                            <tr key={x.codigo}>
                              <td className="font-mono text-sky-300">{x.codigo}</td>
                              <td className="max-w-xs truncate" title={x.descripcion}>{x.descripcion}</td>
                              <td className="num">{qty(x.cantidad)} {x.um}</td>
                              <td className="num">{money(x.importe)}</td>
                              <td className="num text-slate-400">{qty(x.contratado ?? 0)}</td>
                              <td className="num text-slate-400">{qty(x.certificadoAcumulado ?? 0)}</td>
                              <td className="num text-emerald-300">{qty(restante)}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </details>

              {/* Suministros */}
              {d.suministros.length > 0 && (
                <details className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                  <summary className="cursor-pointer text-sm font-bold text-slate-300 select-none">
                    Suministros certificados ({d.suministros.length}) — {money(d.suministros.reduce((a, x) => a + x.linea.importe, 0))} CUP
                  </summary>
                  <div className="mt-3 overflow-x-auto max-h-72 overflow-y-auto">
                    <table className="table-glass min-w-[760px]">
                      <thead><tr><th>Suministro</th><th>Del renglón</th><th className="num">Cantidad</th><th className="num">Precio unit.</th><th className="num">Importe (CUP)</th></tr></thead>
                      <tbody>
                        {d.suministros.map((x) => (
                          <tr key={x.linea.id}>
                            <td className="max-w-xs truncate" title={x.linea.codigoSuministro}>{x.linea.codigoSuministro}</td>
                            <td className="font-mono text-slate-400 text-xs">{x.linea.codigo}</td>
                            <td className="num">{qty(x.linea.cantidad)} {x.linea.um}</td>
                            <td className="num">{money(x.linea.precioUnitario)}</td>
                            <td className="num">{money(x.linea.importe)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
            </div>
          )}
        </div>
        )
      })}

      {editando && (
        <EditarCertModal
          cert={editando}
          onClose={() => setEditando(null)}
          onSaved={() => { setEditando(null); onDeleted() }}
        />
      )}
    </div>
  )
}

function EditarCertModal({ cert, onClose, onSaved }: { cert: Certificacion; onClose: () => void; onSaved: () => void }) {
  const [numero, setNumero] = useState<number | ''>(cert.numero)
  const [periodo, setPeriodo] = useState(cert.periodo)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function guardar() {
    if (numero === '' || !periodo.trim()) { setError('Nº y periodo son obligatorios.'); return }
    setBusy(true); setError('')
    try {
      const editada = await editarCertificacion(cert.id, { numero: Number(numero), periodo: periodo.trim() })
      await encolar('certificacion', cert.id, 'upsert', editada)
      onSaved()
    } catch (e: any) {
      setError(String(e?.message || e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(2,6,23,0.7)', backdropFilter: 'blur(4px)' }} onClick={onClose}>
      <div className="glass p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-extrabold mb-4">Editar Certificación No. {cert.numero}</h3>
        {error && <p className="text-red-300 text-sm mb-4">{error}</p>}
        <label className="label-glass">Número de certificación</label>
        <input type="number" min={1} className="input-glass w-full mb-4" value={numero} onChange={(e) => setNumero(e.target.value === '' ? '' : Number(e.target.value))} />
        <label className="label-glass">Periodo que certifica</label>
        <input className="input-glass w-full" value={periodo} onChange={(e) => setPeriodo(e.target.value)} placeholder="Ej. Noviembre 2026" />
        <div className="flex justify-end gap-3 mt-6">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" disabled={busy} onClick={() => void guardar()}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Pestaña Estadísticas: información y análisis para el inversionista   */
/* ------------------------------------------------------------------ */

function TabEstadisticas({ r, saldos, certs, alertas }: {
  r: ReturnType<typeof resumirObra>
  saldos: SaldoPartidaView[]
  certs: Certificacion[]
  alertas: ReturnType<typeof resumirAlertas>
}) {
  // --- Ejecución por etapa (importe contratado vs certificado) ---
  const porEtapa = useMemo(() => {
    const m = new Map<string, { contratado: number; certificado: number; n: number }>()
    for (const s of saldos) {
      const k = s.etapa || 'Sin etapa'
      const acc = m.get(k) || { contratado: 0, certificado: 0, n: 0 }
      acc.contratado += s.importeContratado
      acc.certificado += s.importeCertificado
      acc.n += 1
      m.set(k, acc)
    }
    return [...m.entries()].sort((a, b) => b[1].contratado - a[1].contratado)
  }, [saldos])

  // --- Evolución de certificaciones (valor por periodo) ---
  const certsOrdenadas = useMemo(
    () => [...certs].sort((a, b) => a.numero - b.numero),
    [certs],
  )

  // --- Top actividades ---
  const topSaldo = useMemo(
    () => [...saldos].filter((s) => s.importeSaldo > 0).sort((a, b) => b.importeSaldo - a.importeSaldo).slice(0, 5),
    [saldos],
  )
  const topExceso = useMemo(
    () => [...saldos].filter((s) => s.excedida)
      .sort((a, b) => (b.importeCertificado - b.importeContratado) - (a.importeCertificado - a.importeContratado)).slice(0, 5),
    [saldos],
  )
  const topPeso = useMemo(
    () => [...saldos].sort((a, b) => b.importeContratado - a.importeContratado).slice(0, 5),
    [saldos],
  )
  const totalContratado = r.presupuestoTotalCUP || 1
  const maxMonto = certs.reduce((a, c) => Math.max(a, c.montoCUP), 0)

  return (
    <div className="fade-up space-y-5">
      {/* KPIs rápidos de estadística */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Kpi label="Media por certificación" value={certs.length ? `${money(r.certificadoAcumuladoCUP / certs.length)} CUP` : '—'} />
        <Kpi label="Mayor certificación" value={certs.length ? `${money(maxMonto)} CUP` : '—'} accent />
        <Kpi label={`Actividades al límite (≥${UMBRAL_AL_LIMITE_PCT}%)`} value={String(alertas.alLimite.length)} />
        <Kpi label="Sin ejecutar (0%)" value={String(saldos.filter((s) => s.certificadoAcumulado <= 0).length)} />
      </div>

      {/* Evolución de certificaciones: barras por certificación + línea de acumulado (SVG) */}
      <div className="glass p-6">
        <h3 className="font-bold mb-1">Evolución de certificaciones</h3>
        <p className="text-xs text-slate-500 mb-5">
          Barras: valor de cada certificación (renglones + suministros). Línea: certificado acumulado.
        </p>
        {certsOrdenadas.length === 0 ? (
          <p className="text-sm text-slate-500">Aún no hay certificaciones importadas.</p>
        ) : (
          <GraficoEvolucion certs={certsOrdenadas} />
        )}
      </div>

      {/* Ejecución por etapa */}
      <div className="glass p-6">
        <h3 className="font-bold mb-1">Ejecución por etapa</h3>
        <p className="text-xs text-slate-500 mb-5">Presupuesto certificado por etapa o especialidad PRECONS.</p>
        {porEtapa.length === 0 ? (
          <p className="text-sm text-slate-500">Sin partidas importadas.</p>
        ) : (
          <div className="space-y-4">
            {porEtapa.map(([et, v]) => {
              const p = v.contratado > 0 ? (v.certificado / v.contratado) * 100 : 0
              const w = Math.min(100, p)
              return (
                <div key={et}>
                  <div className="flex flex-wrap justify-between text-sm mb-1.5 gap-x-3">
                    <span className="font-semibold truncate" title={et}>{et} <span className="text-slate-500 font-normal">({v.n} act.)</span></span>
                    <span className="num text-slate-400">{money(v.certificado)} / {money(v.contratado)} CUP</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/5 overflow-hidden">
                    <div className="h-full rounded-full" style={{
                      width: `${Math.max(2, w)}%`,
                      background: p > 100 ? 'linear-gradient(90deg,#f87171,#dc2626)' : 'linear-gradient(90deg,#0ea5e9,#38bdf8)',
                    }} />
                  </div>
                  <p className={`text-[11px] mt-1 num ${p > 100 ? 'text-red-400 font-bold' : 'text-slate-500'}`}>{pct(p)} ejecutado</p>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Actividades al límite del techo (alerta temprana v1.4.0) */}
      {alertas.alLimite.length > 0 && (
        <div className="glass p-6 border-l-4 !border-amber-500" style={{ background: 'rgba(245,158,11,0.06)' }}>
          <h3 className="font-bold text-amber-300 mb-1">
            {alertas.alLimite.length} actividad{alertas.alLimite.length !== 1 ? 'es' : ''} al límite del techo (≥{UMBRAL_AL_LIMITE_PCT}%)
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Les queda {money(alertas.pendienteAlLimiteCUP)} CUP por certificar: conviene gestionar suplemento antes de la próxima certificación.
          </p>
          <div className="overflow-x-auto">
            <table className="table-glass min-w-[760px]">
              <thead>
                <tr><th>Código</th><th>Descripción</th><th>Etapa</th><th className="num">Contratado</th><th className="num">Certificado</th><th className="num">Pendiente</th><th className="num">% Ejec.</th><th className="num">Pendiente (CUP)</th></tr>
              </thead>
              <tbody>
                {alertas.alLimite.map((s) => (
                  <tr key={s.partidaId}>
                    <td className="font-mono text-sky-300">{s.codigo}</td>
                    <td className="max-w-xs truncate" title={s.descripcion}>{s.descripcion}</td>
                    <td className="text-slate-400 text-xs">{s.etapa}</td>
                    <td className="num">{qty(s.contratado)} {s.um}</td>
                    <td className="num">{qty(s.certificadoAcumulado)}</td>
                    <td className="num text-amber-300 font-semibold">{qty(Math.max(0, s.saldoCantidad))}</td>
                    <td className="num font-bold">{pct(s.pctEjecutado)}</td>
                    <td className="num text-amber-300 font-bold">{money(Math.max(0, s.importeSaldo))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {/* Top 5 por saldo pendiente */}
        <TopLista
          titulo="Mayores saldos por certificar"
          ayuda="Actividades con más valor pendiente de certificación."
          vacio="No hay saldos pendientes."
          filas={topSaldo.map((s) => ({
            codigo: s.codigo,
            desc: s.descripcion,
            valor: s.importeSaldo,
            extra: `${qty(s.saldoCantidad)} ${s.um} pendientes`,
          }))}
        />
        {/* Top 5 excedidas */}
        <TopLista
          titulo="Mayores excesos"
          ayuda="Actividades certificadas por encima del presupuesto."
          vacio="Ninguna actividad está excedida. ✓"
          filas={topExceso.map((s) => ({
            codigo: s.codigo,
            desc: s.descripcion,
            valor: Math.max(0, s.importeCertificado - s.importeContratado),
            extra: `${qty(s.certificadoAcumulado - s.contratado)} ${s.um} de más`,
            peligro: true,
          }))}
        />
      </div>

      {/* Concentración del presupuesto */}
      <TopLista
        titulo="Concentración del presupuesto"
        ayuda="Las 5 actividades con mayor peso dentro del presupuesto total (incluye suministros anidados)."
        vacio="Sin partidas importadas."
        filas={topPeso.map((s) => ({
          codigo: s.codigo,
          desc: s.descripcion,
          valor: s.importeContratado,
          extra: `${pct((s.importeContratado / totalContratado) * 100)} del presupuesto · ${pct(s.pctEjecutado)} ejecutado`,
        }))}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Gráfico de evolución: barras por certificación + línea acumulada     */
/* ------------------------------------------------------------------ */

/**
 * SVG responsivo sin dependencias. Barras = valor de cada certificación;
 * línea punteada = certificado acumulado (misma escala). Etiquetas de
 * valor sobre cada barra y tooltip nativo por certificación.
 */
function GraficoEvolucion({ certs }: { certs: Certificacion[] }) {
  const W = 720
  const H = 240
  const PAD_L = 56   // eje Y
  const PAD_R = 14
  const PAD_T = 26   // etiquetas de valor
  const PAD_B = 42   // eje X
  const anchoUtil = W - PAD_L - PAD_R
  const altoUtil = H - PAD_T - PAD_B

  const maxMonto = certs.reduce((a, c) => Math.max(a, c.montoCUP), 0) || 1
  let acumul = 0
  const puntos = certs.map((c) => {
    acumul += c.montoCUP
    return { cert: c, monto: c.montoCUP, acumulado: acumul }
  })
  const maxAcum = acumul || 1
  // Escala común: el mayor acumulado define el techo del eje
  const escala = Math.max(maxMonto, maxAcum)
  const paso = certs.length > 0 ? anchoUtil / certs.length : anchoUtil
  const barW = Math.min(46, paso * 0.56)

  // 4 líneas de guía + etiquetas del eje Y (en CUP compactos)
  const guias = [0.25, 0.5, 0.75, 1].map((f) => ({
    y: PAD_T + altoUtil * (1 - f),
    v: escala * f,
  }))
  const fmtEje = (v: number) => {
    if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`
    if (v >= 1e3) return `${(v / 1e3).toFixed(0)}k`
    return String(Math.round(v))
  }

  // Puntos de la línea de acumulado (centrados sobre cada barra)
  const lineaPts = puntos.map((p, i) => {
    const x = PAD_L + paso * (i + 0.5)
    const y = PAD_T + altoUtil * (1 - p.acumulado / escala)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Evolución de certificaciones: barras por certificación y línea de acumulado"
        style={{ width: '100%', minWidth: 560, height: 'auto' }}
      >
        {/* Guías horizontales */}
        {guias.map((g, i) => (
          <g key={i}>
            <line x1={PAD_L} x2={W - PAD_R} y1={g.y} y2={g.y} stroke="rgba(255,255,255,0.07)" strokeWidth={1} />
            <text x={PAD_L - 8} y={g.y + 4} textAnchor="end" fontSize={10} fill="#64748b" className="num">
              {fmtEje(g.v)}
            </text>
          </g>
        ))}

        {/* Barras + etiquetas */}
        {puntos.map((p, i) => {
          const x = PAD_L + paso * (i + 0.5) - barW / 2
          const h = Math.max(3, altoUtil * (p.monto / escala))
          const y = PAD_T + altoUtil - h
          return (
            <g key={p.cert.id}>
              <rect
                x={x} y={y} width={barW} height={h} rx={6}
                fill="url(#gradBar)"
                opacity={0.92}
              >
                <title>{`No. ${p.cert.numero} · ${p.cert.periodo}\nValor: ${money(p.monto)} CUP\nAcumulado: ${money(p.acumulado)} CUP`}</title>
              </rect>
              <text x={x + barW / 2} y={y - 6} textAnchor="middle" fontSize={10} fill="#cbd5e1" className="num">
                {moneyCompact(p.monto)}
              </text>
              <text x={x + barW / 2} y={H - PAD_B + 16} textAnchor="middle" fontSize={10} fill="#94a3b8" fontFamily="monospace">
                No. {p.cert.numero}
              </text>
              <text x={x + barW / 2} y={H - PAD_B + 30} textAnchor="middle" fontSize={9} fill="#475569">
                {p.cert.periodo.length > 14 ? `${p.cert.periodo.slice(0, 13)}…` : p.cert.periodo}
              </text>
            </g>
          )
        })}

        {/* Línea de acumulado */}
        {puntos.length > 1 && (
          <>
            <polyline
              points={lineaPts.join(' ')}
              fill="none" stroke="#fbbf24" strokeWidth={2.5}
              strokeDasharray="7 5" strokeLinecap="round"
            />
            {puntos.map((p, i) => {
              const [x, y] = lineaPts[i].split(',').map(Number)
              return (
                <circle key={p.cert.id} cx={x} cy={y} r={4} fill="#fbbf24" stroke="#0b1220" strokeWidth={2}>
                  <title>{`Acumulado tras No. ${p.cert.numero}: ${money(p.acumulado)} CUP`}</title>
                </circle>
              )
            })}
            {/* Etiqueta de leyenda de la línea */}
            <text x={W - PAD_R} y={PAD_T - 10} textAnchor="end" fontSize={10} fill="#fbbf24">
              ― ― acumulado: {moneyCompact(acumul)} CUP
            </text>
          </>
        )}

        {/* Eje X base */}
        <line x1={PAD_L} x2={W - PAD_R} y1={PAD_T + altoUtil} y2={PAD_T + altoUtil} stroke="rgba(255,255,255,0.16)" strokeWidth={1.5} />

        <defs>
          <linearGradient id="gradBar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  )
}

function TopLista({ titulo, ayuda, vacio, filas }: {
  titulo: string
  ayuda: string
  vacio: string
  filas: { codigo: string; desc: string; valor: number; extra: string; peligro?: boolean }[]
}) {
  const max = filas.reduce((a, f) => Math.max(a, f.valor), 0) || 1
  return (
    <div className="glass p-6">
      <h3 className="font-bold mb-1">{titulo}</h3>
      <p className="text-xs text-slate-500 mb-4">{ayuda}</p>
      {filas.length === 0 ? (
        <p className="text-sm text-slate-500">{vacio}</p>
      ) : (
        <ol className="space-y-3.5">
          {filas.map((f, i) => (
            <li key={f.codigo + i} className="flex items-center gap-3">
              <span className="text-[10px] font-mono text-slate-600 w-4">{i + 1}.</span>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between gap-3 text-sm">
                  <span className="truncate"><span className="font-mono text-sky-300">{f.codigo}</span> — <span className="text-slate-300" title={f.desc}>{f.desc}</span></span>
                  <span className={`num font-bold shrink-0 ${f.peligro ? 'text-red-400' : 'text-slate-200'}`}>{money(f.valor)}</span>
                </div>
                <div className="h-1.5 mt-1.5 rounded-full bg-white/5 overflow-hidden">
                  <div className="h-full rounded-full" style={{
                    width: `${Math.max(3, (f.valor / max) * 100)}%`,
                    background: f.peligro ? 'linear-gradient(90deg,#f87171,#dc2626)' : 'linear-gradient(90deg,#38bdf8,#0ea5e9)',
                  }} />
                </div>
                <p className="text-[10px] text-slate-600 mt-1">{f.extra}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Tabla normativa (conceptos 1-23)                                    */
/* ------------------------------------------------------------------ */

function TabNormativa({ conceptos, comparacion, certificadoAcumulado }: {
  conceptos: ConceptoNormativo[]
  comparacion?: ComparacionNormativa
  certificadoAcumulado: number
}) {
  const c17 = conceptos.find((c) => c.numero === '17')
  const ordenados = [...conceptos].sort((a, b) => a.numero.localeCompare(b.numero, undefined, { numeric: true }))
  const totalTabla = ordenados.reduce((a, c) => a + c.importeCUP, 0)
  const top3 = [...ordenados].sort((a, b) => b.importeCUP - a.importeCUP).slice(0, 3)
  return (
    <div className="space-y-4 fade-up">
      {comparacion && (
        <div className={`glass p-6 border-l-4 ${comparacion.pasado ? '!border-red-500' : '!border-emerald-500'}`}
          style={{ background: comparacion.pasado ? 'rgba(239,68,68,0.08)' : 'rgba(16,185,129,0.06)' }}>
          <h3 className={`text-lg font-extrabold ${comparacion.pasado ? 'text-red-300' : 'text-emerald-300'}`}>
            {comparacion.pasado ? '⚠ Certificado acumulado PASADO del tope normativo' : '✓ Certificado acumulado dentro del tope normativo'}
          </h3>
          <p className="text-sm text-slate-300 mt-2">
            Concepto {comparacion.concepto} «{comparacion.descripcion}»: tope{' '}
            <strong className="num">{money(comparacion.valorNormativaCUP)} CUP</strong> · certificado acumulado{' '}
            <strong className="num">{money(comparacion.valorAcumuladoCUP)} CUP</strong>
            {comparacion.pasado
              ? <> · <span className="text-red-300 font-bold">pasado por {money(comparacion.diferenciaCUP)} CUP</span></>
              : <> · quedan <strong className="num text-emerald-300">{money(-comparacion.diferenciaCUP)} CUP</strong></>}
          </p>
          {!comparacion.pasado && (
            <div className="mt-3 h-2.5 rounded-full bg-white/5 overflow-hidden">
              <div className="h-full rounded-full" style={{
                width: `${Math.min(100, (comparacion.valorAcumuladoCUP / Math.max(1, comparacion.valorNormativaCUP)) * 100)}%`,
                background: 'linear-gradient(90deg,#10b981,#34d399)',
                boxShadow: '0 0 12px rgba(52,211,153,0.4)',
              }} />
            </div>
          )}
        </div>
      )}

      {/* KPIs de la tabla: total y conceptos de mayor peso */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MiniStat label="Total de la tabla" value={`${money(totalTabla)} CUP`} />
        <MiniStat label="Conceptos" value={String(ordenados.length)} />
        {top3.map((c) => (
          <MiniStat
            key={c.id}
            label={`No. ${c.numero} · ${pct(totalTabla > 0 ? (c.importeCUP / totalTabla) * 100 : 0)} de la tabla`}
            value={`${money(c.importeCUP)} CUP`}
          />
        ))}
      </div>

      <div className="glass overflow-hidden">
        <div className="px-5 pt-4 pb-2 font-bold">Tabla resumen normativa del constructor ({ordenados.length} conceptos)</div>
        <div className="overflow-x-auto max-h-[65vh] overflow-y-auto">
          <table className="table-glass min-w-[820px]">
            <thead><tr><th className="w-20">No.</th><th>Concepto</th><th className="num">Importe (CUP)</th><th className="num">% de la tabla</th><th className="w-40">Peso</th></tr></thead>
            <tbody>
              {ordenados.map((c) => {
                const share = totalTabla > 0 ? (c.importeCUP / totalTabla) * 100 : 0
                return (
                  <tr key={c.id} className={c.numero === '17' ? '!bg-sky-500/10' : ''}>
                    <td className="font-mono text-sky-300 font-semibold">{c.numero}</td>
                    <td className="max-w-lg" title={c.descripcion}>{c.descripcion}</td>
                    <td className="num font-semibold">{money(c.importeCUP)}</td>
                    <td className="num text-slate-400">{pct(share)}</td>
                    <td>
                      <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                        <div className="h-full rounded-full" style={{
                          width: `${Math.max(1, Math.min(100, share))}%`,
                          background: c.numero === '17' ? 'linear-gradient(90deg,#38bdf8,#0ea5e9)' : 'linear-gradient(90deg,#64748b,#94a3b8)',
                        }} />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="!border-t !border-white/10">
                <td colSpan={2} className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total de la tabla resumen</td>
                <td className="num font-bold">{money(totalTabla)}</td>
                <td className="num font-bold">100%</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      {c17 && (
        <p className="text-xs text-slate-500">
          El control «pasado» compara el certificado acumulado ({money(certificadoAcumulado)} CUP) contra el
          concepto 17 «{c17.descripcion}» ({money(c17.importeCUP)} CUP), que es el Precio del Servicio de
          Construcción pactado en la tabla resumen.
        </p>
      )}
    </div>
  )
}

/* --------------------------------------------------------------- */

function Kpi({ label, value, danger, ok, accent }: { label: string; value: string; danger?: boolean; ok?: boolean; accent?: boolean }) {
  return (
    <div className="glass glass-hover p-4 md:p-5">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-2 text-lg md:text-xl font-extrabold num ${danger ? 'text-red-400' : ok ? 'text-emerald-400' : accent ? 'text-amber-300' : 'text-white'}`}>{value}</p>
    </div>
  )
}

function MiniStat({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className="glass !rounded-xl p-3">
      <p className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">{label}</p>
      <p className={`mt-1 font-bold num ${danger ? 'text-red-400' : 'text-slate-200'}`}>{value}</p>
    </div>
  )
}
