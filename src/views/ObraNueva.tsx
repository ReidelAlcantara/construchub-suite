/** Registro de datos de la obra: nombre, constructor, contrato, ubicación… */
import { useState } from 'react'
import { db, uuid, nowISO } from '@/db'
import { encolar } from '@/sync/engine'
import type { Obra } from '@/shared/types'
import TopBar from '@/views/TopBar'

export default function ObraNueva({ navigate }: { navigate: (to: string) => void }) {
  const [form, setForm] = useState({
    nombre: '', codigoObra: '', constructor: '', numeroContrato: '',
    objetoObra: '', ubicacion: '', inversionista: '', fechaContrato: '',
  })
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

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
            Registra los datos del contrato estatal. Después podrás importar el presupuesto PRECONS III.
          </p>

          <div className="grid md:grid-cols-2 gap-5">
            <Field label="Nombre de la obra *" className="md:col-span-2">
              <input className="input-glass" placeholder="Ej. Hotel Colony" value={form.nombre} onChange={set('nombre')} autoFocus />
            </Field>
            <Field label="Constructor contratado *">
              <input className="input-glass" placeholder="Ej. Mipyme Los Velazquez" value={form.constructor} onChange={set('constructor')} />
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
            <Field label="Ubicación" className="md:col-span-2">
              <input className="input-glass" placeholder="Municipio, provincia" value={form.ubicacion} onChange={set('ubicacion')} />
            </Field>
            <Field label="Objeto de obra" className="md:col-span-2">
              <textarea className="input-glass min-h-20 resize-y" placeholder="Descripción del objeto de obra…" value={form.objetoObra} onChange={set('objetoObra')} />
            </Field>
            <Field label="Inversionista" className="md:col-span-2">
              <input className="input-glass" placeholder="Entidad inversionista" value={form.inversionista} onChange={set('inversionista')} />
            </Field>
          </div>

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

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="label-glass">{label}</label>
      {children}
    </div>
  )
}
