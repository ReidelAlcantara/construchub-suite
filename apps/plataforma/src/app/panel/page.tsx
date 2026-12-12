// ===================================================================
// RUTA: /panel — el conmutador de módulos (F-D.3)
// ===================================================================
// Bajo la sesión de plataforma: las tarjetas de los módulos de la
// suite. PreconsNav montado en ESTE despliegue (/precons, público);
// Control de Obra y ConstrucHub se abren en sus despliegues durante
// la transición (F-D.4/F-D.5 los montan aquí) — la identidad ya es
// la misma (F-D.1).
// ===================================================================
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { sesionActual } from '@/infraestructura/auth'
import BotonSalir from '@/app/panel/salir'

export const metadata: Metadata = { title: 'Panel' }

/** Despliegues actuales de los módulos durante la transición. */
const DESPLIEGUES = {
  controlObra: process.env.NEXT_PUBLIC_URL_CONTROL_OBRA ?? 'https://control-obra-cuba.vercel.app',
  construchub: process.env.NEXT_PUBLIC_URL_CONSTRUCHUB ?? 'https://construc-hub-nine.vercel.app',
}

export default async function PaginaPanel() {
  const sesion = await sesionActual()
  if (!sesion) redirect('/ingresar')

  const usuario = sesion.user as { name: string; email: string; rol: string }

  return (
    <main className="mx-auto max-w-3xl p-6">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold">ConstruHub Suite</h1>
          <p className="text-xs opacity-70">
            {usuario.name} · {usuario.email} · {usuario.rol}
          </p>
        </div>
        <BotonSalir />
      </header>

      <h2 className="mt-8 text-sm font-semibold opacity-80">Módulos</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <Link href="/precons" className="tarjeta-modulo block">
          <h3 className="font-semibold">PreconsNav</h3>
          <p className="mt-1 text-xs opacity-70">
            Navegador del PRECONS III (Res. 173/2025) — 16 847 renglones,
            offline-first. Público.
          </p>
          <p className="mt-2 text-xs font-medium text-[var(--ui-marca)]">Abrir →</p>
        </Link>

        <a href={DESPLIEGUES.controlObra} className="tarjeta-modulo block" target="_blank" rel="noreferrer">
          <h3 className="font-semibold">Control de Obra</h3>
          <p className="mt-1 text-xs opacity-70">
            Control de obra y certificaciones del inversionista. Su montaje
            en el shell llega con F-D.4; hoy abre su despliegue actual.
          </p>
          <p className="mt-2 text-xs font-medium text-[var(--ui-marca)]">Abrir →</p>
        </a>

        <a href={DESPLIEGUES.construchub} className="tarjeta-modulo block" target="_blank" rel="noreferrer">
          <h3 className="font-semibold">ConstrucHub</h3>
          <p className="mt-1 text-xs opacity-70">
            Gestión integral de la inversión (obras, cronogramas, almacén,
            facturación). Su montaje llega con F-D.5; hoy abre su
            despliegue actual.
          </p>
          <p className="mt-2 text-xs font-medium text-[var(--ui-marca)]">Abrir →</p>
        </a>
      </div>
    </main>
  )
}
