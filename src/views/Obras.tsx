/** Dashboard de obras: tarjetas glass, filtro por constructor, búsqueda y KPIs */
import { useEffect, useMemo, useState } from 'react'
import { db } from '@/db'
import { resumirObra } from '@/domain/motor'
import type { Obra, Partida, Suplemento, Certificacion, LineaCertificacion } from '@/shared/types'
import { money, moneyCompact, fecha, pct } from '@/format'
import TopBar from '@/views/TopBar'

export default function Obras({ navigate }: { navigate: (to: string) => void }) {
  const [obras, setObras] = useState<Obra[]>([])
  const [partidas, setPartidas] = useState<Map<string, Partida[]>>(new Map())
  const [suplementos, setSuplementos] = useState<Suplemento[]>([])
  const [certs, setCerts] = useState<Certificacion[]>([])
  const [lineas, setLineas] = useState<LineaCertificacion[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [filtroConstructor, setFiltroConstructor] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    void (async () => {
      const obs = (await db.obras.toArray()).filter((o) => !o.deleted)
      const parts = await db.partidas.toArray()
      const byObra = new Map<string, Partida[]>()
      for (const p of parts) {
        if (p.deleted) continue
        const arr = byObra.get(p.obraId) || []
        arr.push(p)
        byObra.set(p.obraId, arr)
      }
      if (!alive) return
      setObras(obs)
      setPartidas(byObra)
      setSuplementos((await db.suplementos.toArray()).filter((s) => !s.deleted))
      const cs = (await db.certificaciones.toArray()).filter((c) => !c.deleted)
      setCerts(cs)
      setLineas(await db.lineasCert.toArray())
      setLoading(false)
    })()
    // Dexie: db.on('versionchange') no devuelve unsub; usamos versionchange del navegador
    return () => { alive = false }
  }, [])

  const constructores = useMemo(
    () => [...new Set(obras.map((o) => o.constructor))].sort(),
    [obras],
  )

  const resumenes = useMemo(
    () => obras.map((o) => resumirObra(
      o,
      partidas.get(o.id) || [],
      suplementos.filter((s) => s.obraId === o.id),
      certs.filter((c) => c.obraId === o.id),
      lineas.filter((l) => l.obraId === o.id),
    )),
    [obras, partidas, suplementos, certs, lineas],
  )

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return resumenes.filter((r) => {
      if (filtroConstructor && r.obra.constructor !== filtroConstructor) return false
      if (!q) return true
      return (
        r.obra.nombre.toLowerCase().includes(q) ||
        r.obra.constructor.toLowerCase().includes(q) ||
        r.obra.numeroContrato.toLowerCase().includes(q) ||
        (r.obra.codigoObra || '').includes(q)
      )
    })
  }, [resumenes, busqueda, filtroConstructor])

  const kpis = useMemo(() => ({
    nObras: resumenes.length,
    presupuesto: resumenes.reduce((a, r) => a + r.presupuestoTotalCUP, 0),
    certificado: resumenes.reduce((a, r) => a + r.certificadoAcumuladoCUP, 0),
    excesos: resumenes.reduce((a, r) => a + r.nPartidasExcedidas, 0),
  }), [resumenes])

  return (
    <div className="min-h-screen">
      <TopBar title="Mis Obras" />

      <main className="px-4 md:px-8 pb-16 max-w-7xl mx-auto">
        {/* KPIs globales */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-6 fade-up">
          <KpiCard label="Obras registradas" value={String(kpis.nObras)} icon="🏗️" />
          <KpiCard label="Presupuesto total" value={`${moneyCompact(kpis.presupuesto)} CUP`} icon="📋" />
          <KpiCard label="Certificado acumulado" value={`${moneyCompact(kpis.certificado)} CUP`} icon="✅" />
          <KpiCard label="Actividades excedidas" value={String(kpis.excesos)} icon="⚠️" danger={kpis.excesos > 0} />
        </div>

        {/* Filtros */}
        <div className="glass flex flex-col md:flex-row gap-3 p-4 mb-6 fade-up" style={{ animationDelay: '.08s' }}>
          <div className="flex-1 relative">
            <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input
              className="input-glass !pl-10"
              placeholder="Buscar obra, constructor o contrato…"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <select
            className="input-glass md:w-72"
            value={filtroConstructor}
            onChange={(e) => setFiltroConstructor(e.target.value)}
          >
            <option value="">Todos los constructores</option>
            {constructores.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button className="btn-primary shrink-0" onClick={() => navigate('/obras/nueva')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
            Nueva obra
          </button>
        </div>

        {/* Grid de obras */}
        {loading ? (
          <p className="text-center text-slate-400 py-20">Cargando obras…</p>
        ) : filtrados.length === 0 ? (
          <EmptyState onNueva={() => navigate('/obras/nueva')} hayObras={obras.length > 0} />
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtrados.map((r, i) => (
              <ObraCard key={r.obra.id} r={r} onClick={() => navigate(`/obras/${r.obra.id}`)} delay={i * 0.05} />
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

function KpiCard({ label, value, icon, danger }: { label: string; value: string; icon: string; danger?: boolean }) {
  return (
    <div className="glass glass-hover p-4 md:p-5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
        <span className="text-lg">{icon}</span>
      </div>
      <p className={`mt-2 text-xl md:text-2xl font-extrabold ${danger ? 'text-red-400' : 'text-white'}`}>{value}</p>
    </div>
  )
}

function ObraCard({ r, onClick, delay }: { r: ReturnType<typeof resumirObra>; onClick: () => void; delay: number }) {
  const ejec = Math.min(100, r.pctEjecutado)
  return (
    <button
      onClick={onClick}
      className="glass glass-hover p-5 text-left fade-up w-full"
      style={{ animationDelay: `${delay}s` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-bold text-lg truncate">{r.obra.nombre}</h3>
          <p className="text-sm text-slate-400 truncate">{r.obra.constructor}</p>
        </div>
        {r.nPartidasExcedidas > 0
          ? <span className="badge badge-danger shrink-0">⚠ {r.nPartidasExcedidas} exc.</span>
          : <span className="badge badge-ok shrink-0">OK</span>}
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-400">
        <span className="glass !rounded-lg px-2 py-0.5">Contrato {r.obra.numeroContrato}</span>
        {r.obra.codigoObra && <span className="glass !rounded-lg px-2 py-0.5">Obra {r.obra.codigoObra}</span>}
        {r.nCertificaciones > 0 && <span className="glass !rounded-lg px-2 py-0.5">{r.nCertificaciones} cert.</span>}
        {r.presupuestoSuplementosCUP > 0 && <span className="glass !rounded-lg px-2 py-0.5">+ supl.</span>}
      </div>

      {/* Barra de ejecución */}
      <div className="mt-4">
        <div className="flex justify-between text-xs mb-1.5">
          <span className="text-slate-400">Ejecutado</span>
          <span className={`font-bold ${r.pctEjecutado > 100 ? 'text-red-400' : 'text-sky-300'}`}>{pct(r.pctEjecutado)}</span>
        </div>
        <div className="h-2 rounded-full bg-white/5 overflow-hidden">
          <div
            className="h-full rounded-full"
            style={{
              width: `${ejec}%`,
              background: r.pctEjecutado > 100
                ? 'linear-gradient(90deg,#f87171,#dc2626)'
                : 'linear-gradient(90deg,#0ea5e9,#38bdf8)',
            }}
          />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Presupuesto</p>
          <p className="font-semibold num">{money(r.presupuestoTotalCUP)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Por certificar</p>
          <p className={`font-semibold num ${r.saldoPorCertificarCUP < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
            {money(r.saldoPorCertificarCUP)}
          </p>
        </div>
      </div>

      {r.ultimaCertificacion && (
        <p className="mt-3 text-[11px] text-slate-500">
          Última certificación: No. {r.ultimaCertificacion.numero} · {r.ultimaCertificacion.periodo} · {fecha(r.ultimaCertificacion.fecha)}
        </p>
      )}
    </button>
  )
}

function EmptyState({ onNueva, hayObras }: { onNueva: () => void; hayObras: boolean }) {
  return (
    <div className="glass p-12 text-center fade-up">
      <div className="text-5xl mb-4">🏗️</div>
      <h3 className="text-xl font-bold">{hayObras ? 'Ninguna obra coincide con el filtro' : 'Aún no hay obras registradas'}</h3>
      <p className="text-slate-400 mt-2 max-w-md mx-auto text-sm">
        {hayObras
          ? 'Prueba con otro término de búsqueda o cambia el constructor seleccionado.'
          : 'Registra tu primera obra con los datos del contrato, importa el presupuesto PRECONS III y comienza a controlar las certificaciones.'}
      </p>
      {!hayObras && (
        <button className="btn-primary mt-6" onClick={onNueva}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
          Registrar obra
        </button>
      )}
    </div>
  )
}
