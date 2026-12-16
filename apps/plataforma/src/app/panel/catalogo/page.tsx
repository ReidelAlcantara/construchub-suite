// ===================================================================
// RUTA: /panel/catalogo — FD-8 · administración del catálogo (F-E.1)
// ===================================================================
// «Un catálogo compartido de constructores, objetos de obra,
// ubicaciones e inversionistas, con administración en el shell»
// (plan F-E.1). Servidor: guard de sesión + solo administradores +
// bandera FD-8; la gestión vive en el componente cliente (los datos
// se funden en el servidor por /api/catalogo-global).
// ===================================================================
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { sesionActual } from '@/infraestructura/auth'
import { fdHabilitado } from '@/infraestructura/flags'
import { esAdminPlataforma } from '@/infraestructura/catalogo-global'
import CatalogoCliente from '@/app/panel/catalogo/catalogo-cliente'

export const metadata: Metadata = { title: 'Catálogo global' }

export default async function PaginaCatalogoGlobal() {
  if (!fdHabilitado('FD-8')) notFound()
  const sesion = await sesionActual()
  if (!sesion) redirect('/ingresar')
  if (!esAdminPlataforma(sesion.user.rol)) redirect('/panel')

  return (
    <main className="pf-ambiente min-h-dvh px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="pf-monograma" aria-hidden="true">CH</div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Catálogo global</h1>
              <p className="text-xs text-[var(--ui-texto-suave)]">
                Constructores, objetos de obra, ubicaciones e inversionistas —
                un solo catálogo para los dos módulos (FD-8).
              </p>
            </div>
          </div>
          <Link
            href="/panel"
            className="ui-boton ui-boton--md ui-boton--fantasma"
          >
            ← Volver al panel
          </Link>
        </header>

        <CatalogoCliente />
      </div>
    </main>
  )
}
