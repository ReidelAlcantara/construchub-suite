/** Barra superior global: logo, indicador de sync (online/offline/pendientes) y botón de sincronizar */
import { useEffect, useState } from 'react'
import { getSyncStatus, subscribeSync, sincronizar, type SyncStatus } from '@/sync/engine'
import { fechaHora } from '@/format'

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
      className="glass px-3 py-1.5 hover:border-sky-400/40 transition-colors"
    >
      <span className={`inline-block w-2 h-2 rounded-full ${cfg.dot}`} />
      <span className="ml-2 text-xs font-semibold text-slate-200">{cfg.label}</span>
    </button>
  )
}

export default function TopBar({ title, onBack }: { title: string; onBack?: () => void }) {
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
        <SyncBadge />
      </div>
    </header>
  )
}
