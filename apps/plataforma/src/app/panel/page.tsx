// ===================================================================
// RUTA: /panel — el conmutador de módulos (F-D.3 · F-D.4 · F-D.5(c))
// ===================================================================
// Bajo la sesión de plataforma: las tarjetas de los módulos de la
// suite. Los TRES montados en ESTE despliegue: PreconsNav público en
// /precons (F-D.3), Control de Obra bajo sesión en /obra con su API
// autorizada por la misma sesión (F-D.4) y ConstrucHub — la gestión
// integral — bajo sesión en /gestion (F-D.5(c)), con sus 103 rutas
// API proxoyadas al despliegue que las hospeda. El conmutador ya no
// abre despliegues externos: el cutover está completo.
// ===================================================================
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { sesionActual } from '@/infraestructura/auth'
import BotonSalir from '@/app/panel/salir'

export const metadata: Metadata = { title: 'Panel' }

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
            Navegación del PRECONS III (Res. 173/2025) — 16 847 renglones,
            offline-first. Público.
          </p>
          <p className="mt-2 text-xs font-medium text-[var(--ui-marca)]">Abrir →</p>
        </Link>

        <Link href="/obra" className="tarjeta-modulo block">
          <h3 className="font-semibold">Control de Obra</h3>
          <p className="mt-1 text-xs opacity-70">
            Control de obra y certificaciones del inversionista — montado
            en el shell bajo sesión de plataforma (F-D.4).
          </p>
          <p className="mt-2 text-xs font-medium text-[var(--ui-marca)]">Abrir →</p>
        </Link>

        <Link href="/gestion" className="tarjeta-modulo block">
          <h3 className="font-semibold">ConstrucHub</h3>
          <p className="mt-1 text-xs opacity-70">
            Gestión integral de la inversión (obras, cronogramas, almacén,
            facturación) — montado en el shell bajo sesión de plataforma
            (F-D.5(c)).
          </p>
          <p className="mt-2 text-xs font-medium text-[var(--ui-marca)]">Abrir →</p>
        </Link>
      </div>
    </main>
  )
}
