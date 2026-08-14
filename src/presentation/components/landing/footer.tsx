// ===================================================================
// COMPONENTE: Footer futurista
// ===================================================================

'use client'

import { Logo } from '@/presentation/components/logo'

export function Footer() {
  const anioActual = new Date().getFullYear()

  return (
    <footer className="relative border-t border-border/30 mt-auto">
      <div className="absolute inset-0 bg-grid opacity-20" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-6 py-10">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo size={32} />
          <div className="text-center sm:text-right text-xs text-muted-foreground/60 font-mono">
            <p>© {anioActual} ConstrucHub · Sector construcción turística · Cuba</p>
            <p className="mt-1 text-muted-foreground/40">
              Next.js · Neon PostgreSQL · Vercel · Cloudinary
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}
