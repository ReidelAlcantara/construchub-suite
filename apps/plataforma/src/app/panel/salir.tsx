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
      className="rounded-lg border border-[var(--ui-borde)] px-3 py-1.5 text-xs font-medium hover:border-[var(--ui-marca)]"
    >
      Salir
    </button>
  )
}
