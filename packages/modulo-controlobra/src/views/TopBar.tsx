'use client'

/** Barra superior global: logo, versión (abre novedades), indicador de sync y sincronizar */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getSyncStatus, subscribeSync, sincronizar, type SyncStatus } from '../sync/engine'
import { fechaHora } from '../format'
import { APP_VERSION } from '../changelog'
import { BASE_RUTAS } from '../rutas'
import NovedadesDialog from './NovedadesDialog'

export function SyncBadge() {
  const [st, setSt] = useState<SyncStatus>(getSyncStatus)
  useEffect(() => subscribeSync(setSt), [])

  const state = !st.online ? 'offline' : st.syncing ? 'syncing' : st.pending > 0 ? 'pending' : 'ok'
  const cfg = {
    offline: { cls: 'badge-danger', label: 'Sin conexión', dot: 'bg-red-400' },
    syncing: { cls: 'badge-info', label: 'Sincronizando…', dot: 'bg-sky-400 pulse-dot' },
    pending: { cls: 'badge-warn', label: `${st.pending} pendiente${st.pending !== 1 ? 's' : ''}`, dot: 'bg-amber-400' },
    ok: { cls: 'badge-ok', label: 'Sincronizado', dot: 'bg-emerald-400' },
  }[state]

  return (
    <button
      onClick={() => st.online && void sincronizar()}
      title={`Último push: ${fechaHora(st.lastPushAt)} · Último pull: ${fechaHora(st.lastPullAt)}${st.error ? `\nError: ${st.error}` : ''}`}
      className="glass px-3 py-1.5 hover:border-sky-400/40! transition-colors"
    >
      <span className={`inline-block w-2 h-2 rounded-full ${cfg.dot}`} />
      <span className="ml-2 text-xs font-semibold text-slate-200">{cfg.label}</span>
    </button>
  )
}

/** Chip de versión: abre el diálogo de novedades de la versión actual */
export function VersionChip({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      title="Novedades de esta versión"
      className="glass px-2.5 py-1.5 hover:border-sky-400/40! transition-colors font-mono text-[11px] font-bold text-slate-400 hover:text-sky-300"
    >
      v{APP_VERSION}
    </button>
  )
}

export default function TopBar({ title, onBack }: { title: string; onBack?: () => void }) {
  const [novedadesAbierto, setNovedades] = useState(false)
  return (
    <header className="sticky top-0 z-40 px-4 md:px-8 pt-4 pb-3">
      <div className="glass-strong flex items-center gap-4 px-4 md:px-6 py-3 rounded-2xl">
        {onBack && (
          <button onClick={onBack} className="btn-ghost !px-3 !py-2" title="Volver">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
        )}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <svg width="26" height="26" viewBox="0 0 120 120" fill="none" className="shrink-0">
            <defs><linearGradient id="lgt" x1="0" y1="0" x2="120" y2="120"><stop offset="0%" stopColor="#38bdf8"/><stop offset="100%" stopColor="#0369a1"/></linearGradient></defs>
            <path d="M36 68 C36 50 46 40 60 40 C74 40 84 50 84 68 L84 72 L36 72 Z" fill="url(#lgt)"/>
            <rect x="32" y="72" width="56" height="6" rx="3" fill="#e8eefc" opacity="0.9"/>
            <rect x="54" y="42" width="12" height="8" rx="3" fill="#e8eefc" opacity="0.85"/>
          </svg>
          <h1 className="text-base md:text-lg font-bold truncate">{title}</h1>
        </div>
        {/* Volver al panel de la suite — solo montado en el shell
            (sesión 36): BASE_RUTAS solo es vacía cuando Control de Obra
            se sirve en su propio despliegue (apps/control-obra), donde
            no hay panel de ninguna suite; con .no-print para que no
            salga en el reporte imprimible. */}
        {BASE_RUTAS !== '' && (
          <Link
            href="/panel"
            className="no-print glass px-2.5 py-1.5 hover:border-sky-400/40! transition-colors text-xs font-semibold text-slate-300 hover:text-sky-300"
            aria-label="Volver al panel de la suite"
            title="Volver al panel de la suite"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="inline-block align-[-2px]"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
            <span className="ml-1.5 hidden sm:inline">Panel</span>
          </Link>
        )}
        <VersionChip onClick={() => setNovedades(true)} />
        <SyncBadge />
      </div>
      <NovedadesDialog abierto={novedadesAbierto} onClose={() => setNovedades(false)} />
    </header>
  )
}
