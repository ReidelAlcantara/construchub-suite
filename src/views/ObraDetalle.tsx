/** Detalle de obra: pestañas Resumen · Partidas · Suplementos · Certificaciones · Normativa */
import { useEffect, useMemo, useState } from 'react'
import { db } from '@/db'
import { calcularSaldos, resumirObra, compararNormativa } from '@/domain/motor'
import { eliminarCertificacion, eliminarSuplemento, editarSuplemento, editarCertificacion } from '@/importador/orquestador'
import { encolar } from '@/sync/engine'
import type { Obra, Partida, Suplemento, Certificacion, LineaCertificacion, ConceptoNormativo, SaldoPartida } from '@/shared/types'
import type { ComparacionNormativa } from '@/shared/types'

type SaldoPartidaView = SaldoPartida
import { money, qty, pct, fecha } from '@/format'
import TopBar from '@/views/TopBar'

type Tab = 'resumen' | 'partidas' | 'suplementos' | 'certificaciones' | 'normativa'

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
            <div className="flex gap-2">
              <button className="btn-primary" onClick={() => navigate(`/obras/${id}/importar/contrato`)}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>
                Importar documento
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

        {tab === 'resumen' && resumen && <TabResumen r={resumen} navigate={navigate} id={id} normativa={comparNorm} />}
        {tab === 'partidas' && <TabPartidas saldos={saldos} />}
        {tab === 'suplementos' && (
          <TabSuplementos suplementos={suplementos} partidas={partidas} onChanged={() => setTick((t) => t + 1)} />
        )}
        {tab === 'certificaciones' && (
          <TabCertificaciones certs={certs} onDeleted={() => setTick((t) => t + 1)} obraId={id} />
        )}
        {tab === 'normativa' && <TabNormativa conceptos={conceptos} comparacion={comparNorm} certificadoAcumulado={resumen?.certificadoAcumuladoCUP ?? 0} />}
      </main>
    </div>
  )
}

/* --------------------------------------------------------------- */

function TabResumen({ r, navigate, id, normativa }: {
  r: ReturnType<typeof resumirObra>
  navigate: (to: string) => void
  id: string
  normativa?: ComparacionNormativa
}) {
  const ejec = Math.min(100, r.pctEjecutado)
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
          <button className="btn-ghost mt-4 !text-red-300" onClick={() => navigate(`/obras/${id}/partidas`)}>
            Ver detalle de partidas →
          </button>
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

function TabPartidas({ saldos }: { saldos: SaldoPartidaView[] }) {
  const [q, setQ] = useState('')
  const [soloExcedidas, setSoloExcedidas] = useState(false)
  const [etapa, setEtapa] = useState('')
  const etapas = [...new Set(saldos.map((s) => s.etapa).filter(Boolean))] as string[]

  const filtrados = saldos.filter((s) => {
    if (soloExcedidas && !s.excedida) return false
    if (etapa && s.etapa !== etapa) return false
    const t = q.trim().toLowerCase()
    if (!t) return true
    return s.codigo.includes(t) || s.descripcion.toLowerCase().includes(t)
  })

  return (
    <div className="fade-up space-y-4">
      <div className="glass flex flex-col md:flex-row gap-3 p-4">
        <input className="input-glass flex-1" placeholder="Buscar código o descripción…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input-glass md:w-64" value={etapa} onChange={(e) => setEtapa(e.target.value)}>
          <option value="">Todas las etapas</option>
          {etapas.map((e2) => <option key={e2} value={e2}>{e2}</option>)}
        </select>
        <label className="btn-ghost cursor-pointer select-none whitespace-nowrap">
          <input type="checkbox" className="accent-red-500" checked={soloExcedidas} onChange={(e) => setSoloExcedidas(e.target.checked)} />
          Solo excedidas
        </label>
      </div>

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
              {filtrados.map((s) => (
                <tr key={s.partidaId + s.codigo}>
                  <td className="font-mono text-sky-300 font-semibold">{s.codigo}</td>
                  <td className="max-w-xs truncate" title={s.descripcion}>{s.descripcion}</td>
                  <td className="text-slate-400">{s.um}</td>
                  <td className="text-slate-400 text-xs max-w-32 truncate" title={s.etapa}>{s.etapa}</td>
                  <td className="num">{qty(s.contratado)}</td>
                  <td className="num">{qty(s.certificadoAcumulado)}</td>
                  <td className={`num font-semibold ${s.saldoCantidad < 0 ? 'text-red-400' : 'text-emerald-400'}`}>{qty(s.saldoCantidad)}</td>
                  <td className={`num ${s.pctEjecutado > 100 ? 'text-red-400 font-bold' : ''}`}>{pct(s.pctEjecutado)}</td>
                  <td>
                    {s.excedida ? <span className="badge badge-danger">Excedida</span>
                      : s.pctEjecutado >= 95 ? <span className="badge badge-warn">Al tope</span>
                      : <span className="badge badge-ok">Saldo</span>}
                  </td>
                </tr>
              ))}
              {filtrados.length === 0 && (
                <tr><td colSpan={9} className="text-center text-slate-500 py-8">Sin partidas que coincidan.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function TabSuplementos({ suplementos, partidas, onChanged }: {
  suplementos: Suplemento[]
  partidas: Partida[]
  onChanged: () => void
}) {
  const [borrando, setBorrando] = useState<Suplemento | null>(null)
  const [editando, setEditando] = useState<Suplemento | null>(null)
  const [error, setError] = useState('')

  async function confirmarBorrado() {
    if (!borrando) return
    try {
      const { obraId, partidaIds } = await eliminarSuplemento(borrando.id)
      await encolar('suplemento', borrando.id, 'delete', null)
      for (const pid of partidaIds) await encolar('partida', pid, 'delete', null)
      const obra = await db.obras.get(obraId)
      if (obra) await encolar('obra', obraId, 'upsert', obra)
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

function TabCertificaciones({ certs, onDeleted, obraId }: { certs: Certificacion[]; onDeleted: () => void; obraId: string }) {
  const [confirmar, setConfirmar] = useState<string | null>(null)
  const [editando, setEditando] = useState<Certificacion | null>(null)

  async function borrar(certId: string) {
    await eliminarCertificacion(obraId, certId)
    const c = certs.find((x) => x.id === certId)
    if (c) await encolar('certificacion', c.id, 'delete', null)
    const lineas = await db.lineasCert.where('certificacionId').equals(certId).toArray()
    for (const l of lineas) await encolar('lineaCert', l.id, 'delete', null)
    setConfirmar(null)
    onDeleted()
  }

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
      {sorted.map((c) => (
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

          {/* Resumen del análisis congelado */}
          <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <MiniStat label="Líneas certificadas" value={String(c.analisis.nLineas)} />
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
              value={String(c.analisis.nNoEncontradas)}
              danger={c.analisis.nNoEncontradas > 0}
            />
          </div>

          {c.analisis.excesos.length > 0 && (
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-semibold text-red-300 select-none">
                Ver {c.analisis.excesos.length} actividad{c.analisis.excesos.length !== 1 ? 'es' : ''} excedida{c.analisis.excesos.length !== 1 ? 's' : ''} en esta certificación
              </summary>
              <div className="mt-3 overflow-x-auto">
                <table className="table-glass min-w-[760px]">
                  <thead><tr><th>Código</th><th>Descripción</th><th className="num">Contratado</th><th className="num">Certif. acum.</th><th className="num">Exceso</th><th className="num">Valor exceso</th></tr></thead>
                  <tbody>
                    {c.analisis.excesos.map((e, i) => (
                      <tr key={i}>
                        <td className="font-mono text-sky-300">{e.codigo}</td>
                        <td className="max-w-xs truncate" title={e.descripcion}>{e.descripcion}</td>
                        <td className="num">{qty(e.volumenContratado)} {e.um}</td>
                        <td className="num">{qty(e.certificadoAcumulado)}</td>
                        <td className="num text-red-400 font-semibold">+{qty(e.excesoCantidad)}</td>
                        <td className="num text-red-400 font-bold">{money(e.valorExcesoCUP)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </div>
      ))}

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
/* Tabla normativa (conceptos 1-23)                                    */
/* ------------------------------------------------------------------ */

function TabNormativa({ conceptos, comparacion, certificadoAcumulado }: {
  conceptos: ConceptoNormativo[]
  comparacion?: ComparacionNormativa
  certificadoAcumulado: number
}) {
  const c17 = conceptos.find((c) => c.numero === '17')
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

      <div className="glass overflow-hidden">
        <div className="px-5 pt-4 pb-2 font-bold">Tabla resumen normativa del constructor ({conceptos.length} conceptos)</div>
        <div className="overflow-x-auto max-h-[65vh] overflow-y-auto">
          <table className="table-glass min-w-[720px]">
            <thead><tr><th className="w-20">No.</th><th>Concepto</th><th className="num">Importe (CUP)</th></tr></thead>
            <tbody>
              {conceptos.sort((a, b) => a.numero.localeCompare(b.numero, undefined, { numeric: true })).map((c) => (
                <tr key={c.id} className={c.numero === '17' ? '!bg-sky-500/10' : ''}>
                  <td className="font-mono text-sky-300 font-semibold">{c.numero}</td>
                  <td className="max-w-lg" title={c.descripcion}>{c.descripcion}</td>
                  <td className="num font-semibold">{money(c.importeCUP)}</td>
                </tr>
              ))}
            </tbody>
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
