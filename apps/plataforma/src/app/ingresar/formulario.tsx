// Formulario de acceso del shell — componente cliente (F-D.3).
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function FormularioIngreso() {
  const router = useRouter()
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function entrar(evento: React.FormEvent) {
    evento.preventDefault()
    setEnviando(true)
    setError(null)
    try {
      const res = await fetch('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: window.location.origin },
        body: JSON.stringify({ email: correo, password: contrasena }),
      })
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { message?: string } | null
        setError(
          res.status === 503
            ? 'Acceso deshabilitado en este despliegue (BETTER_AUTH_SECRET).'
            : data?.message === 'Invalid email or password' || res.status === 401
              ? 'Correo o contraseña incorrectos.'
              : 'No se pudo iniciar sesión.',
        )
        return
      }
      router.push('/panel')
      router.refresh()
    } catch {
      setError('Error de conexión. Intente nuevamente.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="pf-ambiente flex min-h-dvh items-center justify-center p-6">
      <form
        onSubmit={entrar}
        className="ui-brillo relative w-full max-w-sm overflow-hidden rounded-2xl border border-[var(--ui-glass-borde-fuerte)] bg-[var(--ui-glass-fuerte)] p-6 shadow-[var(--ui-elevacion-3)] backdrop-blur-[var(--ui-glass-blur-fuerte)]"
      >
        <div className="flex items-center gap-3">
          <div className="pf-monograma" aria-hidden="true">
            CH
          </div>
          <div>
            <h1 className="text-lg font-bold">ConstruHub Suite</h1>
            <p className="text-[11px] uppercase tracking-wide text-[var(--ui-texto-suave)]">
              Plataforma · una sola sesión
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs text-[var(--ui-texto-suave)]">
          Una sola sesión para toda la suite. El administrador da de alta su
          usuario (correo y contraseña) desde ConstrucHub.
        </p>

        <label className="mt-6 block text-xs font-medium" htmlFor="correo">
          Correo
        </label>
        <input
          id="correo"
          type="email"
          required
          autoComplete="email"
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
          className="mt-1 w-full rounded-lg border border-[var(--ui-entrada)] bg-[var(--ui-superficie)] px-3 py-2 text-sm outline-none focus:border-[var(--ui-marca)] focus:ring-2 focus:ring-[var(--ui-foco)]/40"
        />

        <label className="mt-4 block text-xs font-medium" htmlFor="contrasena">
          Contraseña
        </label>
        <input
          id="contrasena"
          type="password"
          required
          autoComplete="current-password"
          value={contrasena}
          onChange={(e) => setContrasena(e.target.value)}
          className="mt-1 w-full rounded-lg border border-[var(--ui-entrada)] bg-[var(--ui-superficie)] px-3 py-2 text-sm outline-none focus:border-[var(--ui-marca)] focus:ring-2 focus:ring-[var(--ui-foco)]/40"
        />

        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-[var(--ui-peligro-suave)] px-3 py-2 text-xs">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={enviando}
          className="mt-6 w-full rounded-xl bg-[var(--ui-marca)] px-4 py-2.5 text-sm font-semibold text-[var(--ui-marca-texto)] shadow-[var(--ui-elevacion-3)] transition hover:brightness-110 disabled:opacity-50"
        >
          {enviando ? 'Verificando…' : 'Entrar'}
        </button>
      </form>
    </main>
  )
}
