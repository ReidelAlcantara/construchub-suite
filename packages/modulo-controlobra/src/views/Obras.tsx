'use client'

/** Dashboard de obras: tarjetas glass, filtro por constructor, búsqueda y KPIs */
import { useEffect, useMemo, useState } from 'react'
import { db } from '../db'
import { resumirObra } from '../domain/motor'
import { eliminarObra, editarObra } from '../importador/orquestador'
import { aprenderDeObra, valoresSugeridos } from '../domain/catalogo'
import { encolar, sincronizar } from '../sync/engine'
import { fdHabilitado } from '../flags'
import DialogoImportarGestion from './DialogoImportarGestion'
import type { Obra, Partida, Suplemento, Certificacion, LineaCertificacion, TipoCatalogo } from '../shared/types'
import { money, moneyCompact, fecha, pct } from '../format'
import TopBar from './TopBar'

export default function Obras({ navigate }: { navigate: (to: string) => void }) {
  const [obras, setObras] = useState<Obra[]>([])
  const [partidas, setPartidas] = useState<Map<string, Partida[]>>(new Map())
  const [suplementos, setSuplementos] = useState<Suplemento[]>([])
  const [certs, setCerts] = useState<Certificacion[]>([])
  const [lineas, setLineas] = useState<LineaCertificacion[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [filtroConstructor, setFiltroConstructor] = useState('')
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)
  // edición / borrado de obra
  const [editando, setEditando] = useState<Obra | null>(null)
  const [borrando, setBorrando] = useState<Obra | null>(null)
  // FD-1 · importar la estructura de obras de gestión (F-E.3)
  const [importandoGestion, setImportandoGestion] = useState(false)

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
  }, [tick])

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
          <button className="btn-ghost shrink-0" onClick={() => navigate('/config')} title="Catálogos: constructores, objetos de obra, ubicaciones…">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            Configuración
          </button>
          <button className="btn-primary shrink-0" onClick={() => navigate('/obras/nueva')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
            Nueva obra
          </button>
          {/* FD-1 · la estructura de obras de la gestión llega sin re-digitar */}
          {fdHabilitado('FD-1') && (
            <button className="btn-ghost shrink-0" onClick={() => setImportandoGestion(true)} title="Importar una obra de ConstrucHub: nace llena con su contrato, constructor e inversionista">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              Importar de ConstrucHub
            </button>
          )}
        </div>

        {/* Grid de obras */}
        {loading ? (
          <p className="text-center text-slate-400 py-20">Cargando obras…</p>
        ) : filtrados.length === 0 ? (
          <EmptyState onNueva={() => navigate('/obras/nueva')} hayObras={obras.length > 0} />
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtrados.map((r, i) => (
              <ObraCard
                key={r.obra.id}
                r={r}
                onClick={() => navigate(`/obras/${r.obra.id}`)}
                onEdit={() => setEditando(r.obra)}
                onDelete={() => setBorrando(r.obra)}
                delay={i * 0.05}
              />
            ))}
          </div>
        )}
      </main>

      {/* Modal editar obra */}
      {editando && (
        <EditarObraModal
          obra={editando}
          onClose={() => setEditando(null)}
          onSaved={() => { setEditando(null); setTick((t) => t + 1) }}
        />
      )}
      {/* Modal borrar obra */}
      {borrando && (
        <BorrarObraModal
          obra={borrando}
          onClose={() => setBorrando(null)}
          onDeleted={() => { setBorrando(null); setTick((t) => t + 1) }}
        />
      )}

      {/* FD-1 · importar la estructura de obras de ConstrucHub (F-E.3) */}
      {importandoGestion && (
        <DialogoImportarGestion
          onCreada={(obraId) => navigate(`/obras/${obraId}`)}
          onCerrar={() => { setImportandoGestion(false); setTick((t) => t + 1) }}
        />
      )}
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

function ObraCard({
  r, onClick, onEdit, onDelete, delay,
}: { r: ReturnType<typeof resumirObra>; onClick: () => void; onEdit: () => void; onDelete: () => void; delay: number }) {
  const ejec = Math.min(100, r.pctEjecutado)
  return (
    <div
      className="glass glass-hover p-5 text-left fade-up relative"
      style={{ animationDelay: `${delay}s` }}
    >
      <div className="flex items-start justify-between gap-3">
        <button onClick={onClick} className="text-left min-w-0 flex-1">
          <h3 className="font-bold text-lg truncate hover:text-sky-300 transition-colors">{r.obra.nombre}</h3>
          <p className="text-sm text-slate-400 truncate">{r.obra.constructor}</p>
        </button>
        <div className="flex items-center gap-1.5 shrink-0">
          {r.nPartidasExcedidas > 0
            ? <span className="badge badge-danger shrink-0">⚠ {r.nPartidasExcedidas} exc.</span>
            : <span className="badge badge-ok shrink-0">OK</span>}
          <button onClick={onEdit} title="Editar obra" aria-label="Editar obra"
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-sky-300 transition-colors">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
          </button>
          <button onClick={onDelete} title="Eliminar obra" aria-label="Eliminar obra"
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-red-400 transition-colors">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </div>

      <button onClick={onClick} className="w-full text-left">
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
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Modales de obra                                                     */
/* ------------------------------------------------------------------ */

function EditarObraModal({ obra, onClose, onSaved }: { obra: Obra; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    nombre: obra.nombre, codigoObra: obra.codigoObra || '', constructor: obra.constructor,
    numeroContrato: obra.numeroContrato, objetoObra: obra.objetoObra || '',
    ubicacion: obra.ubicacion || '', inversionista: obra.inversionista || '',
  })
  const [sugerencias, setSugerencias] = useState<Record<TipoCatalogo, string[]>>({
    constructor: [], objetoObra: [], ubicacion: [], inversionista: [],
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    void (async () => {
      const tipos: TipoCatalogo[] = ['constructor', 'objetoObra', 'ubicacion', 'inversionista']
      const out = {} as Record<TipoCatalogo, string[]>
      for (const t of tipos) out[t] = await valoresSugeridos(t)
      if (alive) setSugerencias(out)
    })()
    return () => { alive = false }
  }, [])

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  async function guardar() {
    if (!form.nombre.trim() || !form.constructor.trim() || !form.numeroContrato.trim()) {
      setError('Nombre, constructor y nº de contrato son obligatorios.')
      return
    }
    setBusy(true); setError('')
    try {
      const editada = await editarObra(obra.id, {
        nombre: form.nombre.trim(),
        codigoObra: form.codigoObra.trim() || undefined,
        constructor: form.constructor.trim(),
        numeroContrato: form.numeroContrato.trim(),
        objetoObra: form.objetoObra.trim() || undefined,
        ubicacion: form.ubicacion.trim() || undefined,
        inversionista: form.inversionista.trim() || undefined,
      })
      await encolar('obra', obra.id, 'upsert', editada)
      // aprendizaje: valores nuevos escritos en la edición entran al catálogo
      const aprendidos = await aprenderDeObra(editada)
      for (const item of aprendidos) await encolar('configItem', item.id, 'upsert', item)
      onSaved()
    } catch (e: any) {
      setError(String(e?.message || e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(2,6,23,0.7)', backdropFilter: 'blur(4px)' }} onClick={onClose}>
      <div className="glass p-6 md:p-8 w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-xl font-extrabold mb-1">Editar obra</h3>
        <p className="text-sm text-slate-400 mb-6">Actualiza los datos del contrato. Los importes importados no se tocan.</p>
        {error && <p className="text-red-300 text-sm mb-4 glass !rounded-xl p-3" style={{ background: 'rgba(239,68,68,0.08)' }}>{error}</p>}
        <div className="grid md:grid-cols-2 gap-5">
          <Field label="Nombre de la obra *"><input className="input-glass w-full" value={form.nombre} onChange={set('nombre')} /></Field>
          <Field label="Constructor *"><input className="input-glass w-full" list="dl-ed-constructor" value={form.constructor} onChange={set('constructor')} /></Field>
          <Field label="Nº de contrato *"><input className="input-glass w-full" value={form.numeroContrato} onChange={set('numeroContrato')} /></Field>
          <Field label="Código de obra"><input className="input-glass w-full" value={form.codigoObra} onChange={set('codigoObra')} placeholder="Ej. 02603" /></Field>
          <Field label="Ubicación"><input className="input-glass w-full" list="dl-ed-ubicacion" value={form.ubicacion} onChange={set('ubicacion')} /></Field>
          <Field label="Inversionista"><input className="input-glass w-full" list="dl-ed-inversionista" value={form.inversionista} onChange={set('inversionista')} /></Field>
          <div className="md:col-span-2">
            <Field label="Objeto de obra"><input className="input-glass w-full" list="dl-ed-objetoObra" value={form.objetoObra} onChange={set('objetoObra')} /></Field>
          </div>
        </div>
        <Datalist id="dl-ed-constructor" valores={sugerencias.constructor} />
        <Datalist id="dl-ed-objetoObra" valores={sugerencias.objetoObra} />
        <Datalist id="dl-ed-ubicacion" valores={sugerencias.ubicacion} />
        <Datalist id="dl-ed-inversionista" valores={sugerencias.inversionista} />
        <div className="flex justify-end gap-3 mt-6">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" disabled={busy} onClick={() => void guardar()}>{busy ? 'Guardando…' : 'Guardar cambios'}</button>
        </div>
      </div>
    </div>
  )
}

function BorrarObraModal({ obra, onClose, onDeleted }: { obra: Obra; onClose: () => void; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false)
  const [confirmText, setConfirmText] = useState('')

  async function borrar() {
    setBusy(true)
    try {
      await eliminarObra(obra.id)
      // encolar deletes para el sync — TODAS las entidades de la obra
      await encolar('obra', obra.id, 'delete', null)
      const parts = await db.partidas.where('obraId').equals(obra.id).toArray()
      for (const p of parts) await encolar('partida', p.id, 'delete', null)
      const supls = await db.suplementos.where('obraId').equals(obra.id).toArray()
      for (const s of supls) await encolar('suplemento', s.id, 'delete', null)
      const cs = await db.certificaciones.where('obraId').equals(obra.id).toArray()
      for (const c of cs) await encolar('certificacion', c.id, 'delete', null)
      const lc = await db.lineasCert.where('obraId').equals(obra.id).toArray()
      for (const l of lc) await encolar('lineaCert', l.id, 'delete', null)
      const cn = await db.conceptosNormativa.where('obraId').equals(obra.id).toArray()
      for (const c of cn) await encolar('conceptoNormativo', c.id, 'delete', null)
      // disparar el push ya mismo: el usuario no debería ver la cola crecer
      void sincronizar()
      onDeleted()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(2,6,23,0.7)', backdropFilter: 'blur(4px)' }} onClick={onClose}>
      <div className="glass p-6 md:p-8 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-xl font-extrabold text-red-300">⚠ Eliminar obra completa</h3>
        <p className="text-sm text-slate-300 mt-3">
          Se eliminarán <strong>{obra.nombre}</strong> con todos sus presupuestos, suplementos,
          certificaciones y tabla normativa. Esta acción no se puede deshacer.
        </p>
        <p className="text-sm text-slate-400 mt-3">
          Escribe <strong className="text-red-300 font-mono">ELIMINAR</strong> para confirmar:
        </p>
        <input className="input-glass w-full mt-2 font-mono" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="ELIMINAR" />
        <div className="flex justify-end gap-3 mt-6">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn-danger" disabled={busy || confirmText !== 'ELIMINAR'} onClick={() => void borrar()}>
            {busy ? 'Eliminando…' : 'Eliminar definitivamente'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label-glass">{label}</span>
      {children}
    </label>
  )
}

function Datalist({ id, valores }: { id: string; valores: string[] }) {
  return (
    <datalist id={id}>
      {valores.map((v) => <option key={v} value={v} />)}
    </datalist>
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
