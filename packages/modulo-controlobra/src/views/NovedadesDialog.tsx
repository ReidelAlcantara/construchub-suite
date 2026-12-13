'use client'

/**
 * Diálogo "Novedades de la versión" — se muestra UNA vez por versión nueva
 * (persistido en localStorage) al abrir la app. Se puede reabrir desde el
 * chip de versión del TopBar.
 */
import { useEffect, useState } from 'react'
import {
  APP_VERSION, CHANGELOG, EntradaChangelog, hayNovedades, marcarVersionVista, novedadesDesde, versionVista,
} from '../changelog'

export function useNovedades(): [boolean, (v: boolean) => void] {
  const [abierto, setAbierto] = useState(false)

  useEffect(() => {
    // pequeño delay para no competir con el splash (2s) ni con el primer render
    if (!hayNovedades()) return
    const t = setTimeout(() => {
      setAbierto(true)
      marcarVersionVista()
    }, 2300)
    return () => clearTimeout(t)
  }, [])

  return [abierto, setAbierto]
}

export default function NovedadesDialog({ abierto, onClose }: { abierto: boolean; onClose: () => void }) {
  const [vistaPrevia] = useState<string | null>(() => versionVista())
  // qué mostrar: si hay varias versiones sin ver, la más reciente destacada +
  // las anteriores colapsadas; primera vez → solo la actual
  const [nuevas] = useState<EntradaChangelog[]>(() => {
    const desde = novedadesDesde(vistaPrevia)
    return desde.length ? desde : [CHANGELOG[0]]
  })
  const [mostrarAnteriores, setMostrarAnteriores] = useState(false)
  const entrada = nuevas[0] ?? CHANGELOG[0]
  const anteriores = CHANGELOG.filter((e) => e.version !== entrada.version)

  // Escape cierra el diálogo
  useEffect(() => {
    if (!abierto) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [abierto, onClose])

  if (!abierto) return null
  const extra = nuevas.length - 1

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4"
      style={{ background: 'rgba(2,6,23,0.72)', backdropFilter: 'blur(6px)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Novedades de la versión ${APP_VERSION}`}
    >
      <div
        className="glass-strong w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl overflow-hidden fade-up"
        onClick={(e) => e.stopPropagation()}
        style={{ boxShadow: '0 24px 80px rgba(0,0,0,0.5), 0 0 0 1px rgba(56,189,248,0.18)' }}
      >
        {/* Cabecera */}
        <div className="relative px-6 pt-7 pb-5 text-center" style={{ background: 'radial-gradient(120% 100% at 50% 0%, rgba(56,189,248,0.16), transparent 70%)' }}>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-slate-100 transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
          <div className="mx-auto w-14 h-14 rounded-2xl flex items-center justify-center mb-3"
            style={{ background: 'linear-gradient(135deg, rgba(56,189,248,0.25), rgba(3,105,161,0.35))', boxShadow: '0 0 24px rgba(56,189,248,0.35)' }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2v4M4.9 4.9l2.9 2.9M2 12h4M4.9 19.1l2.9-2.9M12 22v-4M19.1 19.1l-2.9-2.9M22 12h-4M19.1 4.9l-2.9 2.9" opacity="0.85"/>
              <circle cx="12" cy="12" r="3.2" fill="#7dd3fc" stroke="none"/>
            </svg>
          </div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-sky-300/90 font-bold">Control de Obra Cuba</p>
          <h2 className="text-xl md:text-2xl font-extrabold mt-1.5">¡Aplicación actualizada!</h2>
          <p className="text-sm text-slate-300 mt-1.5 px-2">
            Versión <span className="font-mono font-bold text-sky-300">v{entrada.version}</span>
            <span className="text-slate-500 mx-1.5">·</span>
            <span className="text-slate-400">{formatearFecha(entrada.fecha)}</span>
          </p>
          {extra > 0 && (
            <span className="inline-block mt-2.5 text-[11px] badge badge-info !py-1">
              Incluye {extra} versión{extra !== 1 ? 'es' : ''} anterior{extra !== 1 ? 'es' : ''} que no habías visto
            </span>
          )}
        </div>

        {/* Contenido scrolleable */}
        <div className="overflow-y-auto px-6 pb-2 flex-1">
          <h3 className="font-bold text-slate-100">{entrada.titulo}</h3>
          <ul className="mt-3 space-y-2.5">
            {entrada.novedades.map((n, i) => (
              <li key={i} className="flex gap-2.5 text-sm text-slate-200 leading-relaxed">
                <span className="mt-0.5 shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold"
                  style={{ background: 'rgba(16,185,129,0.15)', color: '#34d399', border: '1px solid rgba(16,185,129,0.3)' }}>✓</span>
                <span>{n}</span>
              </li>
            ))}
          </ul>

          {entrada.detalles && entrada.detalles.length > 0 && (
            <details className="mt-4 group">
              <summary className="cursor-pointer select-none text-xs font-semibold text-sky-300/90 hover:text-sky-200 transition-colors">
                Ver detalles técnicos →
              </summary>
              <div className="mt-2.5 space-y-2 pl-1">
                {entrada.detalles.map((d, i) => (
                  <p key={i} className="text-[13px] text-slate-400 leading-relaxed border-l-2 pl-3" style={{ borderColor: 'rgba(56,189,248,0.25)' }}>
                    {d}
                  </p>
                ))}
              </div>
            </details>
          )}

          {/* Historial anterior colapsado */}
          {anteriores.length > 0 && (
            <div className="mt-5 border-t border-white/10 pt-4 pb-2">
              <button
                onClick={() => setMostrarAnteriores((s) => !s)}
                className="text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors"
              >
                {mostrarAnteriores ? '− Ocultar' : '+ Ver'} versiones anteriores ({anteriores.length})
              </button>
              {mostrarAnteriores && (
                <div className="mt-3 space-y-4">
                  {anteriores.map((e) => (
                    <div key={e.version} className="opacity-80">
                      <p className="text-xs text-slate-400">
                        <span className="font-mono font-bold text-slate-300">v{e.version}</span>
                        <span className="mx-1.5 text-slate-600">·</span>{formatearFecha(e.fecha)}
                        <span className="text-slate-500"> — {e.titulo}</span>
                      </p>
                      <ul className="mt-1.5 space-y-1">
                        {e.novedades.map((n, i) => (
                          <li key={i} className="text-[12.5px] text-slate-400 flex gap-2">
                            <span className="text-slate-600">•</span>{n}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pie */}
        <div className="px-6 py-5 mt-2" style={{ background: 'linear-gradient(to top, rgba(2,6,23,0.55), transparent)' }}>
          <button onClick={onClose} className="btn-primary w-full !py-3 text-base font-bold">
            Entendido, ¡a seguir construyendo! 🏗️
          </button>
          <p className="text-center text-[11px] text-slate-500 mt-3">
            Este aviso aparece una sola vez por versión. Podrás revisarlo cuando quieras tocando <span className="font-mono text-slate-400">v{APP_VERSION}</span> en la barra superior.
          </p>
        </div>
      </div>
    </div>
  )
}

function formatearFecha(iso: string): string {
  const d = new Date(iso + (iso.length === 10 ? 'T12:00:00' : ''))
  if (isNaN(d.getTime())) return iso
  return d.toLocaleDateString('es-CU', { day: 'numeric', month: 'long', year: 'numeric' })
}
