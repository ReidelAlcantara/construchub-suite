// ===================================================================
// RUTA: /panel — el conmutador de módulos (F-D.3 · F-D.4 · F-D.5(c))
// -------------------------------------------------------------------
// Rediseño de la sesión 27 (reporte del orquestador: «panel muy
// básico»): el conmutador ahora VISTE el ADN completo de @suite/ui —
// el vidrio con brillo, la retícula blueprint de obra, los orbes que
// el vidrio desenfoca, la elevación con glow y la marca de CADA
// módulo pisada en su propia tarjeta (verde PreconsNav · azul Control
// de Obra · violeta ConstrucHub, los valores verificados de sus
// paquetes) — y se vuelve INFORMATIVO: qué hace cada módulo, sus
// cifras reales, el estado de la sesión y la versión del shell.
// Los TRES módulos montados en ESTE despliegue: PreconsNav público
// en /precons (F-D.3), Control de Obra bajo sesión en /obra (F-D.4)
// y ConstrucHub bajo sesión en /gestion (F-D.5(c)). El cutover está
// completo: el conmutador ya no abre despliegues externos.
// ===================================================================
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import type { CSSProperties } from 'react'
import { sesionActual } from '@/infraestructura/auth'
import { fdHabilitado } from '@/infraestructura/flags'
import { esAdminPlataforma } from '@/infraestructura/catalogo-global'
import BotonSalir from '@/app/panel/salir'
import TarjetaPlan from '@/app/panel/plan'

export const metadata: Metadata = { title: 'Panel' }

// Marca de cada módulo PISADA en su tarjeta: los valores verificados de
// contraste (oklch → luminancia WCAG) que cada paquete ya declara en su
// estilos.css — el mecanismo de re-marca documentado en @suite/ui.
const MARCA_PRECONS = {
  '--ui-marca': 'oklch(0.527 0.137 150)',
  '--ui-marca-texto': 'oklch(0.98 0.01 150)',
  '--ui-marca-suave': 'oklch(0.93 0.05 150)',
} as CSSProperties
const MARCA_OBRA = {
  '--ui-marca': 'oklch(0.5 0.119 243)',
  '--ui-marca-texto': 'oklch(0.98 0.01 243)',
  '--ui-marca-suave': 'oklch(0.93 0.04 243)',
} as CSSProperties
const MARCA_GESTION = {
  '--ui-marca': 'oklch(0.55 0.28 295)',
  '--ui-marca-texto': 'oklch(0.98 0.005 280)',
  '--ui-marca-suave': 'oklch(0.93 0.04 295)',
} as CSSProperties

const VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? '0.1.0'

export default async function PaginaPanel() {
  const sesion = await sesionActual()
  if (!sesion) redirect('/ingresar')

  const usuario = sesion.user as { name: string; email: string; rol: string }
  // F-E.1 (FD-8): la administración del catálogo global se ofrece solo a
  // administradores y solo si el flujo está habilitado en el despliegue.
  const catalogoDisponible = fdHabilitado('FD-8') && esAdminPlataforma(usuario.rol)

  return (
    <main className="pf-ambiente min-h-dvh px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl">
        {/* ── Cabecera: identidad del shell + sesión ─────────────── */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="pf-monograma" aria-hidden="true">
              CH
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight">ConstruHub Suite</h1>
                <span className="ui-insignia ui-insignia--neutro">v{VERSION}</span>
              </div>
              <p className="text-xs text-[var(--ui-texto-suave)]">
                La suite del sector de la construcción en Cuba — una sola sesión,
                una sola base, tres módulos.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-[var(--ui-borde)] bg-[var(--ui-superficie)] px-3 py-1.5 sm:flex">
              <span
                className="grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold"
                style={{ background: 'var(--ui-marca)', color: 'var(--ui-marca-texto)' }}
                aria-hidden="true"
              >
                {iniciales(usuario.name)}
              </span>
              <span className="text-xs">
                <span className="font-semibold">{usuario.name}</span>
                <span className="text-[var(--ui-texto-suave)]"> · {usuario.rol}</span>
              </span>
            </div>
            <BotonSalir />
          </div>
        </header>

        {/* ── Métricas de la suite (la foto completa de un vistazo) ── */}
        <section className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="La suite en números">
          <div className="pf-metrica">
            <span className="text-lg font-bold tabular-nums" style={{ color: 'var(--ui-marca)' }}>
              3
            </span>
            <span className="text-[11px] text-[var(--ui-texto-suave)]">módulos montados en el shell</span>
          </div>
          <div className="pf-metrica">
            <span className="text-lg font-bold tabular-nums" style={{ color: 'var(--ui-marca)' }}>
              1
            </span>
            <span className="text-[11px] text-[var(--ui-texto-suave)]">sesión única (Better Auth + Neon)</span>
          </div>
          <div className="pf-metrica">
            <span className="text-lg font-bold tabular-nums" style={{ color: 'var(--ui-marca)' }}>
              16 847
            </span>
            <span className="text-[11px] text-[var(--ui-texto-suave)]">renglones del PRECONS III navegables</span>
          </div>
          <div className="pf-metrica">
            <span className="text-lg font-bold tabular-nums" style={{ color: 'var(--ui-marca)' }}>
              38
            </span>
            <span className="text-[11px] text-[var(--ui-texto-suave)]">modelos de gestión integral</span>
          </div>
        </section>

        {/* ── Tu suscripción: el plan y los roles del usuario (FD-12) ── */}
        <TarjetaPlan />

        {/* ── Conmutador: los módulos ───────────────────────────── */}
        <section aria-label="Módulos" className="mt-8">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-[var(--ui-texto-suave)]">
              Módulos de la suite
            </h2>
            <p className="hidden text-[11px] text-[var(--ui-texto-suave)] sm:block">
              {usuario.email} · rol {usuario.rol}
            </p>
          </div>

          <div className="mt-3 grid gap-4 lg:grid-cols-3">
            {/* PreconsNav — público, verde */}
            <Link href="/precons" className="pf-modulo" style={MARCA_PRECONS}>
              <div className="flex items-start justify-between">
                <span className="pf-icono" aria-hidden="true">
                  <Compas />
                </span>
                <span className="ui-insignia ui-insignia--exito">Público</span>
              </div>
              <div>
                <h3 className="text-base font-bold">PreconsNav</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ui-texto-suave)]">
                  Navegación del PRECONS III (Res. 173/2025, MICONS) con
                  búsqueda y ficha de cada renglón — funciona sin conexión.
                </p>
              </div>
              <ul className="flex flex-wrap gap-1.5" aria-label="Datos del módulo">
                <Chip>16 847 renglones</Chip>
                <Chip>Offline-first</Chip>
                <Chip>Presupuestos</Chip>
              </ul>
              <span className="mt-auto inline-flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--ui-marca)' }}>
                Abrir
                <Flecha />
              </span>
            </Link>

            {/* Control de Obra — bajo sesión, azul constructivo */}
            <Link href="/obra" className="pf-modulo" style={MARCA_OBRA}>
              <div className="flex items-start justify-between">
                <span className="pf-icono" aria-hidden="true">
                  <Edificio />
                </span>
                <span className="ui-insignia ui-insignia--marca">Bajo sesión</span>
              </div>
              <div>
                <h3 className="text-base font-bold">Control de Obra</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ui-texto-suave)]">
                  Control de obra y certificaciones del inversionista: obras,
                  partidas, suplementos y acumulados — con sync al servidor.
                </p>
              </div>
              <ul className="flex flex-wrap gap-1.5" aria-label="Datos del módulo">
                <Chip>9 vistas</Chip>
                <Chip>Certificaciones</Chip>
                <Chip>Offline-first</Chip>
              </ul>
              <span className="mt-auto inline-flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--ui-marca)' }}>
                Abrir
                <Flecha />
              </span>
            </Link>

            {/* ConstrucHub — bajo sesión, violeta (la marca por defecto) */}
            <Link href="/gestion" className="pf-modulo" style={MARCA_GESTION}>
              <div className="flex items-start justify-between">
                <span className="pf-icono" aria-hidden="true">
                  <Portafolio />
                </span>
                <span className="ui-insignia ui-insignia--marca">Bajo sesión</span>
              </div>
              <div>
                <h3 className="text-base font-bold">ConstrucHub</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ui-texto-suave)]">
                  Gestión integral de la inversión: obras, cronogramas CPM,
                  almacén, facturación y expediente del inversionista.
                </p>
              </div>
              <ul className="flex flex-wrap gap-1.5" aria-label="Datos del módulo">
                <Chip>38 modelos</Chip>
                <Chip>103 rutas API</Chip>
                <Chip>Cronogramas CPM</Chip>
              </ul>
              <span className="mt-auto inline-flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--ui-marca)' }}>
                Abrir
                <Flecha />
              </span>
            </Link>
          </div>
        </section>

        {/* ── Administración de la suite (F-E: flujos de datos) ── */}
        {catalogoDisponible && (
          <section aria-label="Administración" className="mt-6">
            <h2 className="text-sm font-semibold text-[var(--ui-texto-suave)]">
              Administración de la suite
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Link
                href="/panel/catalogo"
                className="ui-brillo flex items-center gap-3 rounded-[var(--ui-radio)] border border-[var(--ui-glass-borde)] bg-[var(--ui-glass)] p-4 backdrop-blur-[var(--ui-glass-blur)] transition hover:border-[var(--ui-marca)]/50"
              >
                <span
                  className="grid h-10 w-10 place-items-center rounded-[var(--ui-radio)] text-sm"
                  style={{ background: 'var(--ui-marca-suave)', color: 'var(--ui-marca)' }}
                  aria-hidden="true"
                >
                  Cat
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold">Catálogo global</span>
                  <span className="block text-xs text-[var(--ui-texto-suave)]">
                    Constructores, objetos de obra, ubicaciones e inversionistas
                    compartidos por los dos módulos (FD-8).
                  </span>
                </span>
              </Link>
            </div>
          </section>
        )}

        {/* ── Cómo funciona la integración (informativo) ────────── */}
        <section
          aria-label="Cómo trabajan juntas las apps"
          className="ui-brillo relative mt-8 overflow-hidden rounded-[var(--ui-radio)] border border-[var(--ui-glass-borde)] bg-[var(--ui-glass)] p-5 backdrop-blur-[var(--ui-glass-blur)]"
        >
          <h2 className="text-sm font-semibold">Cómo trabajan juntas</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs font-semibold" style={{ color: 'var(--ui-marca)' }}>
                Una sola sesión
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ui-texto-suave)]">
                La misma identidad abre el panel, Control de Obra y ConstrucHub
                (pila dual de F-D.1).
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold" style={{ color: 'var(--ui-marca)' }}>
                Una sola base
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ui-texto-suave)]">
                Esquemas por módulo en Neon, consolidados (F-D.6): los catálogos
                y transaccionales se comparten donde procede.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold" style={{ color: 'var(--ui-marca)' }}>
                Mismo despliegue
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ui-texto-suave)]">
                El shell monta los tres módulos bajo rutas propias
                (/precons · /obra · /gestion) con su API proxoyada.
              </p>
            </div>
          </div>
        </section>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ui-texto-suave)]">
          <span>
            PreconsNav · Control de Obra · ConstrucHub — el shell de la suite
            (sesión, sync y conmutador).
          </span>
          <span className="tabular-nums">v{VERSION}</span>
        </footer>
      </div>
    </main>
  )
}

/** Iniciales del nombre para el avatar de la sesión. */
function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}

/** Chip de datos del módulo (solo tokens de la suite). */
function Chip({ children }: { children: React.ReactNode }) {
  return (
    <li className="rounded-full border border-[var(--ui-borde-suave)] bg-[var(--ui-marca-suave)] px-2 py-0.5 text-[10px] font-medium text-[var(--ui-texto)]">
      {children}
    </li>
  )
}

/** Flecha «Abrir →» como SVG (sin glifos tipográficos dependientes). */
function Flecha() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  )
}

/** Brújula — PreconsNav (navegación del catálogo). */
function Compas() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
    </svg>
  )
}

/** Edificio — Control de Obra (la obra en marcha). */
function Edificio() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" />
      <path d="M6 12H4a2 2 0 0 0-1 1.7l-1 7A2 2 0 0 0 4 22h2" />
      <path d="M18 9h2a2 2 0 0 1 1 1.7l1 7A2 2 0 0 1 21 22h-2" />
      <path d="M10 6h4" />
      <path d="M10 10h4" />
      <path d="M10 14h4" />
      <path d="M10 18h4" />
    </svg>
  )
}

/** Portafolio — ConstrucHub (la gestión de la inversión). */
function Portafolio() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="14" x="2" y="7" rx="2" ry="2" />
      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    </svg>
  )
}
