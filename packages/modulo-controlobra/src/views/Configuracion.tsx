'use client'

/**
 * Módulo de Configuración (#/config) — catálogos de la app.
 * El inversionista gestiona los valores reutilizables (constructores, objetos
 * de obra, ubicaciones, inversionistas) que se despliegan como listas al
 * registrar/editar obras. La app también aprende valores nuevos sola.
 */
import { useEffect, useState } from 'react'
import { db } from '../db'
import { encolar } from '../sync/engine'
import { TIPOS_CATALOGO, agregarCatalogo, editarCatalogo, eliminarCatalogo, valoresSugeridos } from '../domain/catalogo'
import type { ConfigItem, TipoCatalogo } from '../shared/types'
import { fecha } from '../format'
import TopBar from './TopBar'

export default function Configuracion({ navigate }: { navigate: (to: string) => void }) {
  const [tipo, setTipo] = useState<TipoCatalogo>('constructor')
  const [items, setItems] = useState<ConfigItem[]>([])
  const [nObrasPorValor, setNObrasPorValor] = useState<Map<string, number>>(new Map())
  const [nuevo, setNuevo] = useState({ valor: '', descripcion: '' })
  const [editando, setEditando] = useState<ConfigItem | null>(null)
  const [borrando, setBorrando] = useState<ConfigItem | null>(null)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [busy, setBusy] = useState(false)
  const [tick] = useState(0)

  const meta = TIPOS_CATALOGO.find((t) => t.tipo === tipo)!

  useEffect(() => {
    let alive = true
    void (async () => {
      const its = (await db.configItems.where('tipo').equals(tipo).toArray())
        .filter((c) => !c.deleted)
        .sort((a, b) => a.valor.localeCompare(b.valor, 'es'))
      // ¿en cuántas obras se usa cada valor? (dato informativo)
      const campo = { constructor: 'constructor', objetoObra: 'objetoObra', ubicacion: 'ubicacion', inversionista: 'inversionista' }[tipo] as keyof import('../shared/types').Obra
      const obras = (await db.obras.toArray()).filter((o) => !o.deleted)
      const uso = new Map<string, number>()
      for (const o of obras) {
        const v = String(o[campo] || '').trim()
        if (!v) continue
        uso.set(v.toLowerCase(), (uso.get(v.toLowerCase()) || 0) + 1)
      }
      if (!alive) return
      setItems(its)
      setNObrasPorValor(uso)
    })()
    return () => { alive = false }
  }, [tipo, tick])

  async function guardarNuevo() {
    if (!nuevo.valor.trim()) { setError('Escribe un valor para agregar.'); return }
    setBusy(true); setError(''); setAviso('')
    try {
      const item = await agregarCatalogo(tipo, nuevo.valor, nuevo.descripcion)
      if (!item) { setError(`«${nuevo.valor.trim()}» ya existe en este catálogo.`) }
      else {
        await encolar('configItem', item.id, 'upsert', item)
        setAviso(`«${item.valor}» agregado a ${meta.plural}.`)
        setNuevo({ valor: '', descripcion: '' })
      }
    } catch (e: any) {
      setError(String(e?.message || e))
    } finally {
      setBusy(false)
    }
  }

  async function guardarEdicion() {
    if (!editando) return
    setBusy(true); setError('')
    try {
      const editado = await editarCatalogo(editando.id, {
        valor: editando.valor.trim(),
        descripcion: editando.descripcion?.trim() || undefined,
      })
      await encolar('configItem', editado.id, 'upsert', editado)
      setEditando(null)
      setAviso('Cambios guardados.')
    } catch (e: any) {
      setError(String(e?.message || e))
    } finally {
      setBusy(false)
    }
  }

  async function confirmarBorrado() {
    if (!borrando) return
    setBusy(true)
    try {
      const borrado = await eliminarCatalogo(borrando.id)
      await encolar('configItem', borrado.id, 'delete', null)
      setBorrando(null)
      setAviso('Elemento eliminado del catálogo.')
    } catch (e: any) {
      setError(String(e?.message || e))
    } finally {
      setBusy(false)
    }
  }

  const nObras = (v: string) => nObrasPorValor.get(v.trim().toLowerCase()) || 0

  return (
    <div className="min-h-screen">
      <TopBar title="Configuración" onBack={() => navigate('/obras')} />
      <main className="px-4 md:px-8 pb-16 max-w-5xl mx-auto">
        <div className="glass p-5 md:p-6 mb-5 fade-up">
          <h2 className="text-2xl font-extrabold mb-1">Catálogos de la aplicación</h2>
          <p className="text-sm text-slate-400">
            Configura los valores que se despliegan como listas al registrar una obra.
            Cualquier valor nuevo que escribas en un formulario se incorpora automáticamente aquí.
          </p>
        </div>

        {/* Tabs por catálogo */}
        <div className="glass inline-flex gap-1 p-1 mb-5 flex-wrap fade-up" style={{ animationDelay: '.05s' }}>
          {TIPOS_CATALOGO.map((t) => (
            <button
              key={t.tipo}
              onClick={() => { setTipo(t.tipo); setError(''); setAviso('') }}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                tipo === t.tipo ? 'bg-sky-500/25 text-sky-200 border border-sky-400/30' : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {/* Alta de valores */}
        <div className="glass p-5 md:p-6 mb-5 fade-up" style={{ animationDelay: '.1s' }}>
          <h3 className="font-bold mb-1">Agregar a {meta.label.toLowerCase()}</h3>
          <p className="text-xs text-slate-500 mb-4">{meta.ayuda}</p>
          <div className="grid md:grid-cols-[2fr_2fr_auto] gap-3 items-end">
            <div>
              <label className="label-glass">Valor *</label>
              <input
                className="input-glass w-full"
                placeholder={tipo === 'constructor' ? 'Ej. Mipyme Los Velazquez' : tipo === 'ubicacion' ? 'Ej. La Coloma, Pinar del Río' : 'Valor nuevo…'}
                value={nuevo.valor}
                onChange={(e) => setNuevo((f) => ({ ...f, valor: e.target.value }))}
                onKeyDown={(e) => { if (e.key === 'Enter') void guardarNuevo() }}
              />
            </div>
            <div>
              <label className="label-glass">Detalle (opcional)</label>
              <input
                className="input-glass w-full"
                placeholder={tipo === 'constructor' ? 'P.ej. NIT, contacto…' : 'Nota o aclaración…'}
                value={nuevo.descripcion}
                onChange={(e) => setNuevo((f) => ({ ...f, descripcion: e.target.value }))}
                onKeyDown={(e) => { if (e.key === 'Enter') void guardarNuevo() }}
              />
            </div>
            <button className="btn-primary" disabled={busy || !nuevo.valor.trim()} onClick={() => void guardarNuevo()}>
              {busy ? 'Guardando…' : 'Agregar'}
            </button>
          </div>
          {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
          {aviso && <p className="mt-3 text-sm text-emerald-300">{aviso}</p>}
        </div>

        {/* Listado del catálogo */}
        <div className="glass overflow-hidden fade-up" style={{ animationDelay: '.15s' }}>
          <div className="px-5 pt-4 pb-2 font-bold flex items-center justify-between">
            <span>{meta.icon} {meta.label} ({items.length})</span>
            <span className="text-[11px] font-normal text-slate-500">Se sincronizan entre tus dispositivos</span>
          </div>
          <div className="overflow-x-auto max-h-[55vh] overflow-y-auto">
            <table className="table-glass min-w-[640px]">
              <thead>
                <tr><th>Valor</th><th>Detalle</th><th className="num">Obras que lo usan</th><th>Actualizado</th><th className="w-20">Acciones</th></tr>
              </thead>
              <tbody>
                {items.map((c) => (
                  <tr key={c.id}>
                    <td className="font-semibold text-sky-200">{c.valor}</td>
                    <td className="text-slate-400 max-w-xs truncate" title={c.descripcion || ''}>{c.descripcion || '—'}</td>
                    <td className="num">{nObras(c.valor) || '—'}</td>
                    <td className="text-slate-500 text-xs">{fecha(c.updatedAt)}</td>
                    <td>
                      <div className="flex gap-1">
                        <button onClick={() => { setEditando({ ...c }); setError('') }} title="Editar" aria-label="Editar"
                          className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-sky-300 transition-colors">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
                        </button>
                        <button onClick={() => { setBorrando(c); setError('') }} title="Eliminar" aria-label="Eliminar"
                          className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-red-400 transition-colors">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr><td colSpan={5} className="text-center text-slate-500 py-8">
                    Sin valores configurados. Agrega uno arriba o registra una obra: la app aprende sola.
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Modal editar */}
      {editando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(2,6,23,0.7)', backdropFilter: 'blur(4px)' }} onClick={() => setEditando(null)}>
          <div className="glass p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-extrabold mb-4">Editar valor del catálogo</h3>
            {error && <p className="text-red-300 text-sm mb-4">{error}</p>}
            <label className="label-glass">Valor</label>
            <input className="input-glass w-full mb-4" value={editando.valor} onChange={(e) => setEditando({ ...editando, valor: e.target.value })} />
            <label className="label-glass">Detalle (opcional)</label>
            <input className="input-glass w-full mb-2" placeholder="Nota o aclaración…" value={editando.descripcion || ''} onChange={(e) => setEditando({ ...editando, descripcion: e.target.value })} />
            <p className="text-[11px] text-slate-500 mb-2">Las obras ya registradas conservan el valor anterior en su texto.</p>
            <div className="flex justify-end gap-3 mt-4">
              <button className="btn-ghost" onClick={() => setEditando(null)}>Cancelar</button>
              <button className="btn-primary" disabled={busy} onClick={() => void guardarEdicion()}>{busy ? 'Guardando…' : 'Guardar'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal borrar */}
      {borrando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(2,6,23,0.7)', backdropFilter: 'blur(4px)' }} onClick={() => setBorrando(null)}>
          <div className="glass p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-extrabold text-red-300 mb-2">⚠ Eliminar «{borrando.valor}»</h3>
            <p className="text-sm text-slate-300">
              Se quita del catálogo ({borrando.tipo === 'constructor' ? 'constructores' : borrando.tipo === 'objetoObra' ? 'objetos de obra' : borrando.tipo === 'ubicacion' ? 'ubicaciones' : 'inversionistas'}).
              Las obras registradas que lo usan NO se modifican.
              {nObras(borrando.valor) > 0 && <> Lo usan {nObras(borrando.valor)} obra{nObras(borrando.valor) !== 1 ? 's' : ''}.</>}
            </p>
            <div className="flex justify-end gap-3 mt-6">
              <button className="btn-ghost" onClick={() => setBorrando(null)}>Cancelar</button>
              <button className="btn-danger" disabled={busy} onClick={() => void confirmarBorrado()}>{busy ? 'Eliminando…' : 'Eliminar'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/** Sugerencias actuales de un catálogo (para datalists externos) — helper async */
export async function sugerenciasCatalogo(tipo: TipoCatalogo): Promise<string[]> {
  return valoresSugeridos(tipo)
}
