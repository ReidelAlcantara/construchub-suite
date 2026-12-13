'use client'

/** Pantalla de bienvenida — logo animado glass + progreso de arranque */
import { useEffect, useState } from 'react'

export default function Splash(_props: { onDone: () => void }) {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const t1 = setTimeout(() => setProgress(45), 150)
    const t2 = setTimeout(() => setProgress(80), 900)
    const t3 = setTimeout(() => setProgress(100), 1600)
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3) }
  }, [])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 relative overflow-hidden">
      {/* Orbes decorativos */}
      <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-sky-500/20 blur-3xl" />
      <div className="absolute -bottom-40 -left-24 w-96 h-96 rounded-full bg-amber-500/10 blur-3xl" />

      <div className="fade-up flex flex-col items-center" style={{ animationDelay: '0.05s' }}>
        {/* Logo: casco de construcción estilizado en glass */}
        <div className="splash-logo relative mb-8">
          <svg width="120" height="120" viewBox="0 0 120 120" fill="none">
            <defs>
              <linearGradient id="lg" x1="0" y1="0" x2="120" y2="120">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#0369a1" />
              </linearGradient>
            </defs>
            <circle cx="60" cy="60" r="54" stroke="url(#lg)" strokeWidth="3" opacity="0.5" />
            <circle cx="60" cy="60" r="46" fill="rgba(56,189,248,0.08)" stroke="rgba(56,189,248,0.3)" strokeWidth="1" />
            {/* Casco */}
            <path d="M36 68 C36 50 46 40 60 40 C74 40 84 50 84 68 L84 72 L36 72 Z" fill="url(#lg)" />
            <rect x="32" y="72" width="56" height="6" rx="3" fill="#e8eefc" opacity="0.9" />
            <rect x="54" y="42" width="12" height="8" rx="3" fill="#e8eefc" opacity="0.85" />
            {/* Nivel/burbuja */}
            <circle cx="60" cy="56" r="5" fill="#0b1220" opacity="0.55" />
          </svg>
        </div>

        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-center bg-linear-to-r/srgb from-sky-300 via-white to-sky-300 bg-clip-text text-transparent">
          Control de Obra
        </h1>
        <p className="mt-3 text-sky-200/70 font-medium tracking-wide text-sm md:text-base">
          Inversionista · Certificaciones PRECONS III · Cuba
        </p>

        {/* Barra de progreso glass */}
        <div className="mt-10 w-64 md:w-80">
          <div className="glass h-2 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700 ease-out"
              style={{
                width: `${progress}%`,
                background: 'linear-gradient(90deg, #0ea5e9, #38bdf8, #7dd3fc)',
                boxShadow: '0 0 16px rgba(56,189,248,0.6)',
              }}
            />
          </div>
          <p className="mt-3 text-center text-[11px] text-slate-400/80 tracking-widest uppercase">
            {progress < 50 ? 'Inicializando base local…' : progress < 100 ? 'Preparando workspace…' : 'Listo'}
          </p>
        </div>
      </div>

      <footer className="absolute bottom-8 text-center text-[11px] text-slate-500">
        Offline-first · Sincronización inteligente · v1.0
      </footer>
    </div>
  )
}
