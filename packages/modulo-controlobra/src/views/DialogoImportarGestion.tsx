'use client'

/**
 * FD-1 · Importar la estructura de obras de ConstrucHub (F-E.3)
 *
 * «La estructura de obras de ConstrucHub llega al módulo del
 * inversionista sin re-digitar»: el inversionista elige la obra y el
 * objeto que la gestión ya tiene registrados y el alta local nace
 * LLENA (constructor, contrato, inversionista, monto, fechas) — sin
 * digitar nada. Los datos viajan por /obra/api/gestion/obras (lectura
 * directa entre módulos sobre la base consolidada). Solo se ofrece si
 * FD-1 está habilitado en el despliegue (bandera por flujo).
 */
import { useEffect, useState } from 'react'
import { db, uuid, nowISO } from '../db'
import { encolar } from '../sync/engine'
import { rutaInterna } from '../rutas'
import { fdHabilitado } from '../flags'
import { aprenderDeObra } from '../domain/catalogo'
import type { Obra } from '../shared/types'
import { money } from '../format'

/** Un objeto de obra de gestión, según el contrato de /obra/api/gestion/obras. */
interface ObjetoGestion {
  id: string
  nombre: string
  constructorContratado: string
  constructorNit: string | null
  numeroContrato: string
  inversionista: string | null
  inversionistaNit: string | null
  valorContratoCup: number
  fechaInicio: string | null
  fechaFin: string | null
  terminada: boolean
  /** FD-7: taxonomía del cronograma (nombres de actividades). */
  etapas: string[]
  /** FD-7: responsables (brigadas). */
  brigadas: string[]
}

interface ObraGestion {
  id: string
  nombre: string
  instalacionHotelera: string
  cadenaHotelera: string
  habitacionesTotales: number
  objetos: ObjetoGestion[]
}

interface Props {
  onCreada: (obraId: string) => void
  onCerrar: () => void
}

export default function DialogoImportarGestion({ onCreada, onCerrar }: Props) {
  const [obras, setObras] = useState<ObraGestion[] | null>(null)
  const [error, setError] = useState('')
  const [seleccion, setSeleccion] = useState<{ obra: ObraGestion; objeto: ObjetoGestion } | null>(null)
  const [creando, setCreando] = useState(false)

  useEffect(() => {
    let vivo = true
    void (async () => {
      try {
        const res = await fetch(rutaInterna('/api/gestion/obras'), { credentials: 'include' })
        if (!res.ok) throw new Error(`No se pudo leer la estructura de obras (${res.status})`)
        const data = (await res.json()) as { obras: ObraGestion[] }
        if (vivo) setObras(data.obras)
      } catch (e: unknown) {
        if (vivo) setError(e instanceof Error ? e.message : String(e))
      }
    })()
    return () => { vivo = false }
  }, [])

  async function importar() {
    if (!seleccion || creando) return
    setCreando(true)
    setError('')
    try {
      const { obra: g, objeto: obj } = seleccion
      const ts = nowISO()
      // El alta local nace LLENA con la estructura de gestión — sin
      // re-digitar (FD-1). El nombre distingue el objeto elegido; el
      // contrato es la LLAVE del match con la gestión (FD-2).
      const nueva: Obra = {
        id: uuid(),
        nombre: `${g.nombre} — ${obj.nombre}`,
        codigoObra: undefined,
        constructor: obj.constructorContratado,
        numeroContrato: obj.numeroContrato,
        objetoObra: obj.nombre,
        ubicacion: g.instalacionHotelera,
        inversionista: obj.inversionista ?? undefined,
        fechaContrato: obj.fechaInicio ?? undefined,
        montoContratoCUP: obj.valorContratoCup,
        montoSuplementosCUP: 0,
        createdAt: ts, updatedAt: ts, rev: 1, deleted: 0,
      }
      await db.obras.put(nueva)
      await encolar('obra', nueva.id, 'upsert', nueva)
      // Aprendizaje: el constructor/objeto/ubicación nuevos entran al
      // catálogo global (FD-8) igual que en el alta manual.
      const aprendidos = await aprenderDeObra(nueva)
      for (const item of aprendidos) await encolar('configItem', item.id, 'upsert', item)
      onCreada(nueva.id)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
      setCreando(false)
    }
  }

  const objsGestion = obras?.reduce((s, o) => s + o.objetos.length, 0) ?? 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      onClick={onCerrar}>
      <div className="glass max-h-[85vh] w-full max-w-2xl overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-white">Importar de ConstrucHub</h2>
            <p className="mt-1 text-sm text-slate-400">
              La estructura de obras de la gestión, sin re-digitar: elija el objeto y el alta nace
              con su contrato, constructor, inversionista y monto.
            </p>
          </div>
          <button className="btn-ghost shrink-0" onClick={onCerrar} aria-label="Cerrar">✕</button>
        </div>

        {fdHabilitado('FD-1') === false && (
          <p className="mt-4 rounded-xl bg-amber-500/10 p-3 text-sm text-amber-300">
            El flujo FD-1 está deshabilitado en este despliegue.
          </p>
        )}

        {error && (
          <p className="mt-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>
        )}

        {obras === null && !error && (
          <p className="py-10 text-center text-sm text-slate-400">Cargando la estructura de obras…</p>
        )}

        {obras !== null && objsGestion === 0 && !error && (
          <p className="py-10 text-center text-sm text-slate-400">
            La gestión todavía no tiene obras con objetos registrados.
          </p>
        )}

        {obras !== null && (
          <div className="mt-4 space-y-3">
            {obras.filter((o) => o.objetos.length > 0).map((obra) => (
              <div key={obra.id} className="glass p-4">
                <p className="font-semibold text-white">{obra.nombre}</p>
                <p className="text-xs text-slate-400">
                  {obra.instalacionHotelera} · {obra.cadenaHotelera} · {obra.habitacionesTotales} hab.
                </p>
                <div className="mt-3 space-y-2">
                  {obra.objetos.map((obj) => {
                    const activo = seleccion?.obra.id === obra.id && seleccion.objeto.id === obj.id
                    return (
                      <button
                        key={obj.id}
                        onClick={() => setSeleccion({ obra, objeto: obj })}
                        className={`w-full rounded-xl border p-3 text-left transition ${
                          activo
                            ? 'border-cyan-400/60 bg-cyan-400/10'
                            : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-white">{obj.nombre}</p>
                            <p className="text-xs text-slate-400">
                              {obj.constructorContratado} · Contrato {obj.numeroContrato}
                              {obj.terminada ? ' · terminado' : ''}
                            </p>
                          </div>
                          <span className="text-sm font-bold text-cyan-300">
                            {money(obj.valorContratoCup)}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button className="btn-ghost" onClick={onCerrar}>Cancelar</button>
          <button
            className="btn-primary"
            disabled={!seleccion || creando}
            onClick={() => void importar()}
          >
            {creando ? 'Importando…' : 'Importar y abrir'}
          </button>
        </div>
      </div>
    </div>
  )
}
