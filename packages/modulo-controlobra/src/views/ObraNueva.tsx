'use client'

/** Registro de datos de la obra: nombre, constructor, contrato, ubicación…
 * Los campos catalogables traen listas desplegables (datalist) con los valores
 * del módulo de Configuración + los ya usados en otras obras. Los valores
 * nuevos se incorporan al catálogo automáticamente (aprendizaje). */
import { useEffect, useState } from 'react'
import { db, uuid, nowISO } from '../db'
import { encolar } from '../sync/engine'
import { aprenderDeObra, valoresSugeridos } from '../domain/catalogo'
import type { Obra, TipoCatalogo } from '../shared/types'
import TopBar from './TopBar'

export default function ObraNueva({ navigate }: { navigate: (to: string) => void }) {
  const [form, setForm] = useState({
    nombre: '', codigoObra: '', constructor: '', numeroContrato: '',
    objetoObra: '', ubicacion: '', inversionista: '', fechaContrato: '',
  })
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [sugerencias, setSugerencias] = useState<Record<TipoCatalogo, string[]>>({
    constructor: [], objetoObra: [], ubicacion: [], inversionista: [],
  })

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

  const valido = form.nombre.trim() && form.constructor.trim() && form.numeroContrato.trim()

  async function guardar() {
    if (!valido || guardando) return
    setGuardando(true)
    setError('')
    try {
      const ts = nowISO()
      const obra: Obra = {
        id: uuid(),
        nombre: form.nombre.trim(),
        codigoObra: form.codigoObra.trim() || undefined,
        constructor: form.constructor.trim(),
        numeroContrato: form.numeroContrato.trim(),
        objetoObra: form.objetoObra.trim() || undefined,
        ubicacion: form.ubicacion.trim() || undefined,
        inversionista: form.inversionista.trim() || undefined,
        fechaContrato: form.fechaContrato ? new Date(form.fechaContrato).toISOString() : undefined,
        montoContratoCUP: 0,
        montoSuplementosCUP: 0,
        createdAt: ts, updatedAt: ts, rev: 1, deleted: 0,
      }
      await db.obras.put(obra)
      await encolar('obra', obra.id, 'upsert', obra)
      // aprendizaje: los valores nuevos escritos entran al catálogo
      const aprendidos = await aprenderDeObra(obra)
      for (const item of aprendidos) await encolar('configItem', item.id, 'upsert', item)
      navigate(`/obras/${obra.id}`)
    } catch (e: any) {
      setError(String(e?.message || e))
      setGuardando(false)
    }
  }

  return (
    <div className="min-h-screen">
      <TopBar title="Registrar obra" onBack={() => navigate('/obras')} />
      <main className="px-4 md:px-8 pb-16 max-w-3xl mx-auto">
        <div className="glass p-6 md:p-8 fade-up">
          <h2 className="text-2xl font-extrabold mb-1">Datos de la obra</h2>
          <p className="text-sm text-slate-400 mb-8">
            Registra los datos del contrato estatal. Los campos con lista desplegable se completan con tus
            catálogos configurados (y lo que escribas nuevo se aprende automáticamente).
          </p>

          <div className="grid md:grid-cols-2 gap-5">
            <Field label="Nombre de la obra *" className="md:col-span-2">
              <input className="input-glass" placeholder="Ej. Hotel Colony" value={form.nombre} onChange={set('nombre')} autoFocus />
            </Field>
            <Field label="Constructor contratado *">
              <input className="input-glass" list="dl-constructor" placeholder="Ej. Mipyme Los Velazquez" value={form.constructor} onChange={set('constructor')} />
            </Field>
            <Field label="Número de contrato *">
              <input className="input-glass" placeholder="Ej. CT-2026-014" value={form.numeroContrato} onChange={set('numeroContrato')} />
            </Field>
            <Field label="Código de obra PRECONS">
              <input className="input-glass" placeholder="Ej. 02603" value={form.codigoObra} onChange={set('codigoObra')} />
            </Field>
            <Field label="Fecha del contrato">
              <input type="date" className="input-glass" value={form.fechaContrato} onChange={set('fechaContrato')} />
            </Field>
            <Field label="Ubicación">
              <input className="input-glass" list="dl-ubicacion" placeholder="Municipio, provincia" value={form.ubicacion} onChange={set('ubicacion')} />
            </Field>
            <Field label="Inversionista">
              <input className="input-glass" list="dl-inversionista" placeholder="Entidad inversionista" value={form.inversionista} onChange={set('inversionista')} />
            </Field>
            <Field label="Objeto de obra" className="md:col-span-2">
              <input className="input-glass" list="dl-objetoObra" placeholder="Descripción del objeto de obra…" value={form.objetoObra} onChange={set('objetoObra')} />
            </Field>
          </div>

          {/* Listas desplegables (catálogo de configuración + valores ya usados) */}
          <Datalist id="dl-constructor" valores={sugerencias.constructor} />
          <Datalist id="dl-objetoObra" valores={sugerencias.objetoObra} />
          <Datalist id="dl-ubicacion" valores={sugerencias.ubicacion} />
          <Datalist id="dl-inversionista" valores={sugerencias.inversionista} />

          {error && <p className="mt-4 text-sm text-red-400">{error}</p>}

          <div className="mt-8 flex flex-col-reverse md:flex-row justify-end gap-3">
            <button className="btn-ghost" onClick={() => history.back()}>Cancelar</button>
            <button className="btn-primary" disabled={!valido || guardando} onClick={guardar}>
              {guardando ? 'Guardando…' : 'Registrar obra'}
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}

function Datalist({ id, valores }: { id: string; valores: string[] }) {
  return (
    <datalist id={id}>
      {valores.map((v) => <option key={v} value={v} />)}
    </datalist>
  )
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="label-glass">{label}</label>
      {children}
    </div>
  )
}
