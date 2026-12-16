'use client'

// ===================================================================
// CLIENTE: /panel/catalogo — FD-8 · administración del catálogo (F-E.1)
// ===================================================================
// La UI de administración: pestañas por tipo, alta con un solo gesto
// (cae en los DOS almacenes), edición de valor/NIT/descripción,
// activar/desactivar y retiro. Todo pasa por /api/catalogo-global.
// Vestido con el ADN del shell (vidrio + insignias + tokens de
// @suite/ui), como el panel de la sesión 27.
// ===================================================================

import { useCallback, useEffect, useMemo, useState } from 'react'

interface EntradaCatalogo {
  valor: string
  origen: 'gestion' | 'obra' | 'ambos'
  gestionId?: string
  gestionActivo?: boolean
  gestionNit?: string | null
  gestionFactor?: number | null
  obraId?: string
  obraDeleted?: boolean
  descripcion?: string | null
}

interface Catalogo {
  tipo: string
  entradas: EntradaCatalogo[]
}

const TIPOS = [
  { id: 'CONSTRUCTOR', etiqueta: 'Constructores' },
  { id: 'OBJETO_OBRA', etiqueta: 'Objetos de obra' },
  { id: 'UBICACION', etiqueta: 'Ubicaciones' },
  { id: 'INVERSIONISTA', etiqueta: 'Inversionistas' },
] as const

const ETIQUETA_ORIGEN: Record<EntradaCatalogo['origen'], string> = {
  gestion: 'gestión',
  obra: 'obra',
  ambos: 'gestión + obra',
}

export default function CatalogoCliente() {
  const [catalogos, setCatalogos] = useState<Catalogo[]>([])
  const [tipoActivo, setTipoActivo] = useState<string>('CONSTRUCTOR')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  // formulario de alta
  const [valorNuevo, setValorNuevo] = useState('')
  const [nitNuevo, setNitNuevo] = useState('')
  const [descripcionNueva, setDescripcionNueva] = useState('')
  const [enviando, setEnviando] = useState(false)

  // edición en línea
  const [editando, setEditando] = useState<EntradaCatalogo | null>(null)
  const [valorEdit, setValorEdit] = useState('')
  const [nitEdit, setNitEdit] = useState('')

  const cargar = useCallback(async () => {
    // Nota de lint: los setState van TRAS el primer await — el efecto
    // de montaje llama esta función y los cambios de estado deben ser
    // asincrónicos (regla set-state-in-effect de React Compiler).
    try {
      const res = await fetch('/api/catalogo-global', { cache: 'no-store' })
      if (!res.ok) {
        const dato = (await res.json().catch(() => null)) as { error?: string } | null
        throw new Error(dato?.error ?? 'No se pudo cargar el catálogo')
      }
      const dato = (await res.json()) as { catalogos: Catalogo[] }
      setCatalogos(dato.catalogos)
    } catch (e) {
      setError(String((e as Error).message || e))
    } finally {
      setCargando(false)
    }
  }, [])

  // Carga inicial: el patrón del repo (async IIFE con bandera alive —
  // los setState van tras el primer await, cumpliendo la regla
  // set-state-in-effect del preset de compilador del shell).
  useEffect(() => {
    let vivo = true
    void (async () => {
      try {
        const res = await fetch('/api/catalogo-global', { cache: 'no-store' })
        if (!vivo) return
        if (!res.ok) {
          const dato = (await res.json().catch(() => null)) as { error?: string } | null
          throw new Error(dato?.error ?? 'No se pudo cargar el catálogo')
        }
        const dato = (await res.json()) as { catalogos: Catalogo[] }
        if (!vivo) return
        setCatalogos(dato.catalogos)
      } catch (e) {
        if (vivo) setError(String((e as Error).message || e))
      } finally {
        if (vivo) setCargando(false)
      }
    })()
    return () => {
      vivo = false
    }
  }, [])

  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 4000)
    return () => clearTimeout(t)
  }, [aviso])

  const activo = useMemo(
    () => catalogos.find((c) => c.tipo === tipoActivo),
    [catalogos, tipoActivo],
  )

  async function alta() {
    if (!valorNuevo.trim() || enviando) return
    setEnviando(true)
    setError(null)
    try {
      const res = await fetch('/api/catalogo-global', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: tipoActivo,
          valor: valorNuevo,
          nit: nitNuevo || undefined,
          descripcion: descripcionNueva || undefined,
        }),
      })
      const dato = (await res.json().catch(() => ({}))) as { mensaje?: string; error?: string }
      if (!res.ok) throw new Error(dato.error ?? 'No se pudo crear la entrada')
      setAviso(dato.mensaje ?? 'Entrada creada')
      setValorNuevo('')
      setNitNuevo('')
      setDescripcionNueva('')
      await cargar()
    } catch (e) {
      setError(String((e as Error).message || e))
    } finally {
      setEnviando(false)
    }
  }

  async function editar() {
    if (!editando || enviando) return
    setEnviando(true)
    try {
      const res = await fetch('/api/catalogo-global', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gestionId: editando.gestionId,
          obraId: editando.obraId,
          valor: valorEdit.trim() || undefined,
          nit: editando.gestionId ? nitEdit || null : undefined,
        }),
      })
      const dato = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(dato.error ?? 'No se pudo editar la entrada')
      setAviso('Entrada actualizada en los almacenes que la conocen')
      setEditando(null)
      await cargar()
    } catch (e) {
      setError(String((e as Error).message || e))
    } finally {
      setEnviando(false)
    }
  }

  async function alternarActiva(entrada: EntradaCatalogo, activa: boolean) {
    try {
      const res = await fetch('/api/catalogo-global', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gestionId: entrada.gestionId,
          obraId: entrada.obraId,
          ...(entrada.gestionId ? { activo: entrada.gestionActivo ? false : true } : {}),
        }),
      })
      const dato = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(dato.error ?? 'No se pudo cambiar la entrada')
      setAviso(activa ? 'Entrada reactivada' : 'Entrada desactivada')
      await cargar()
    } catch (e) {
      setError(String((e as Error).message || e))
    }
  }

  async function retirar(entrada: EntradaCatalogo) {
    if (!confirm(`¿Retirar «${entrada.valor}» del catálogo?`)) return
    try {
      const params = new URLSearchParams()
      if (entrada.gestionId) params.set('gestionId', entrada.gestionId)
      if (entrada.obraId) params.set('obraId', entrada.obraId)
      const res = await fetch(`/api/catalogo-global?${params}`, { method: 'DELETE' })
      const dato = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(dato.error ?? 'No se pudo retirar la entrada')
      setAviso('Entrada retirada del catálogo')
      await cargar()
    } catch (e) {
      setError(String((e as Error).message || e))
    }
  }

  return (
    <div className="mt-8 space-y-6">
      {/* pestañas por tipo */}
      <div
        className="flex flex-wrap gap-2 p-1.5 rounded-[var(--ui-radio)] border border-[var(--ui-glass-borde)] bg-[var(--ui-glass)] backdrop-blur-[var(--ui-glass-blur)] w-fit"
        role="tablist"
        aria-label="Tipos del catálogo"
      >
        {TIPOS.map((t) => {
          const total = catalogos.find((c) => c.tipo === t.id)?.entradas.length
          const activo_ = tipoActivo === t.id
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={activo_}
              onClick={() => {
                setTipoActivo(t.id)
                setEditando(null)
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                activo_
                  ? 'bg-[var(--ui-marca)] text-[var(--ui-marca-texto)] shadow-[var(--ui-elevacion-2)]'
                  : 'text-[var(--ui-texto-suave)] hover:text-[var(--ui-texto)] hover:bg-[var(--ui-superficie-2)]'
              }`}
            >
              {t.etiqueta}
              {total !== undefined && (
                <span className="text-[10px] opacity-70 tabular-nums">{total}</span>
              )}
            </button>
          )
        })}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-[var(--ui-peligro-suave)] px-4 py-2 text-xs"
        >
          {error}
        </p>
      )}
      {aviso && (
        <p className="rounded-xl bg-[var(--ui-exito-suave)] px-4 py-2 text-xs">{aviso}</p>
      )}

      {/* alta */}
      <section
        className="ui-brillo rounded-[var(--ui-radio)] border border-[var(--ui-glass-borde)] bg-[var(--ui-glass)] p-5 backdrop-blur-[var(--ui-glass-blur)]"
        aria-label="Añadir entrada"
      >
        <h2 className="text-sm font-semibold">
          Añadir al catálogo de{' '}
          {TIPOS.find((t) => t.id === tipoActivo)?.etiqueta.toLowerCase()}
        </h2>
        <p className="mt-1 text-xs text-[var(--ui-texto-suave)]">
          La alta cae en los DOS almacenes que conocen el tipo: gestión
          (ConfiguracionItem global) y obra (config_items — llega al módulo del
          inversionista por su sincronización).
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[2fr_1fr_2fr_auto]">
          <input
            value={valorNuevo}
            onChange={(e) => setValorNuevo(e.target.value)}
            placeholder="Valor (nombre)"
            aria-label="Valor del catálogo"
            className="w-full rounded-lg border border-[var(--ui-entrada)] bg-[var(--ui-superficie)] px-3 py-2 text-sm outline-none focus:border-[var(--ui-marca)] focus:ring-2 focus:ring-[var(--ui-foco)]/40"
          />
          <input
            value={nitNuevo}
            onChange={(e) => setNitNuevo(e.target.value)}
            placeholder="NIT (opcional)"
            aria-label="NIT"
            className="w-full rounded-lg border border-[var(--ui-entrada)] bg-[var(--ui-superficie)] px-3 py-2 text-sm outline-none focus:border-[var(--ui-marca)] focus:ring-2 focus:ring-[var(--ui-foco)]/40"
          />
          <input
            value={descripcionNueva}
            onChange={(e) => setDescripcionNueva(e.target.value)}
            placeholder="Descripción (opcional)"
            aria-label="Descripción"
            className="w-full rounded-lg border border-[var(--ui-entrada)] bg-[var(--ui-superficie)] px-3 py-2 text-sm outline-none focus:border-[var(--ui-marca)] focus:ring-2 focus:ring-[var(--ui-foco)]/40"
          />
          <button
            onClick={() => void alta()}
            disabled={enviando || !valorNuevo.trim()}
            className="ui-boton ui-boton--md ui-boton--primaria"
          >
            {enviando ? 'Añadiendo…' : 'Añadir'}
          </button>
        </div>
      </section>

      {/* listado */}
      <section
        className="ui-brillo overflow-hidden rounded-[var(--ui-radio)] border border-[var(--ui-glass-borde)] bg-[var(--ui-glass)] backdrop-blur-[var(--ui-glass-blur)]"
        aria-label={`Entradas de ${TIPOS.find((t) => t.id === tipoActivo)?.etiqueta}`}
      >
        {cargando ? (
          <p className="p-6 text-sm text-[var(--ui-texto-suave)]">Cargando catálogo…</p>
        ) : !activo || activo.entradas.length === 0 ? (
          <p className="p-6 text-sm text-[var(--ui-texto-suave)]">
            Todavía no hay entradas de este tipo.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--ui-glass-borde)] text-left text-[11px] uppercase tracking-wide text-[var(--ui-texto-suave)]">
                <th className="px-4 py-3 font-medium">Valor</th>
                <th className="px-4 py-3 font-medium">NIT</th>
                <th className="px-4 py-3 font-medium">Vive en</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {activo.entradas.map((e) => {
                const viva =
                  (e.gestionId ? e.gestionActivo === true : true) &&
                  (e.obraId ? e.obraDeleted !== true : true)
                return (
                  <tr
                    key={`${e.gestionId ?? ''}-${e.obraId ?? ''}-${e.valor}`}
                    className="border-b border-[var(--ui-glass-borde)]/50 last:border-0"
                  >
                    <td className="px-4 py-3">
                      {editando === e ? (
                        <div className="flex flex-wrap gap-2">
                          <input
                            value={valorEdit}
                            onChange={(ev) => setValorEdit(ev.target.value)}
                            aria-label="Nuevo valor"
                            className="rounded-lg border border-[var(--ui-entrada)] bg-[var(--ui-superficie)] px-2 py-1 text-sm outline-none focus:border-[var(--ui-marca)]"
                          />
                          {e.gestionId && (
                            <input
                              value={nitEdit}
                              onChange={(ev) => setNitEdit(ev.target.value)}
                              placeholder="NIT"
                              aria-label="NIT"
                              className="w-28 rounded-lg border border-[var(--ui-entrada)] bg-[var(--ui-superficie)] px-2 py-1 text-sm outline-none focus:border-[var(--ui-marca)]"
                            />
                          )}
                          <button
                            onClick={() => void editar()}
                            disabled={enviando}
                            className="ui-boton ui-boton--sm ui-boton--primaria"
                          >
                            Guardar
                          </button>
                          <button
                            onClick={() => setEditando(null)}
                            className="ui-boton ui-boton--sm ui-boton--fantasma"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <span className="font-medium">{e.valor}</span>
                      )}
                      {e.descripcion && (
                        <p className="mt-0.5 text-xs text-[var(--ui-texto-suave)]">
                          {e.descripcion}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[var(--ui-texto-suave)]">
                      {e.gestionNit ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="ui-insignia ui-insignia--neutro">
                        {ETIQUETA_ORIGEN[e.origen]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {viva ? (
                        <span className="ui-insignia ui-insignia--exito">Activa</span>
                      ) : (
                        <span className="ui-insignia ui-insignia--peligro">Inactiva</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        {editando !== e && (
                          <>
                            <button
                              onClick={() => {
                                setEditando(e)
                                setValorEdit(e.valor)
                                setNitEdit(e.gestionNit ?? '')
                              }}
                              className="ui-boton ui-boton--sm ui-boton--superficie"
                            >
                              Editar
                            </button>
                            <button
                              onClick={() => void alternarActiva(e, viva)}
                              className="ui-boton ui-boton--sm ui-boton--fantasma"
                              title={viva ? 'Desactivar' : 'Reactivar'}
                            >
                              {viva ? 'Desactivar' : 'Reactivar'}
                            </button>
                            <button
                              onClick={() => void retirar(e)}
                              className="ui-boton ui-boton--sm ui-boton--peligro"
                            >
                              Retirar
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>

      <p className="text-[11px] text-[var(--ui-texto-suave)]">
        FD-8 · catálogo global único — la base de los demás flujos de la fase
        F-E. Los cambios en el almacén de obra llegan al módulo del inversionista
        por su sincronización LWW habitual.
      </p>
    </div>
  )
}
