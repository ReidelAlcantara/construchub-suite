// Cierre de sesión del shell — componente cliente (F-D.3).
'use client'

import { useRouter } from 'next/navigation'

export default function BotonSalir() {
  const router = useRouter()

  async function salir() {
    try {
      await fetch('/api/auth/sign-out', {
        method: 'POST',
        headers: { Origin: window.location.origin },
      })
    } catch {
      /* la sesión muere server-side de todos modos si falla la red */
    }
    router.push('/ingresar')
    router.refresh()
  }

  return (
    <button
      onClick={salir}
      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ui-borde)] bg-[var(--ui-superficie)] px-3 py-1.5 text-xs font-medium shadow-[var(--ui-elevacion-1)] transition hover:border-[var(--ui-marca)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-foco)]"
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <path d="m16 17 5-5-5-5" />
        <path d="M21 12H9" />
      </svg>
      Salir
    </button>
  )
}
