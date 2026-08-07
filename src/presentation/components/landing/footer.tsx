// ===================================================================
// COMPONENTE: Footer de la landing page
// ===================================================================
// Pie de página con copyright e información del proyecto.
// ===================================================================

'use client'

import { Logo } from '@/presentation/components/logo'

export function Footer() {
  const anioActual = new Date().getFullYear()

  return (
    <footer className="border-t border-border bg-card/30 mt-auto">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo size={32} />
          <div className="text-center sm:text-right text-xs text-muted-foreground">
            <p>
              © {anioActual} ConstrucHub · Sector construcción turística · Cuba
            </p>
            <p className="mt-1">
              Desarrollado con Next.js · Neon PostgreSQL · Vercel
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}
