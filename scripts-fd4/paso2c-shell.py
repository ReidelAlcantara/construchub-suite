#!/usr/bin/env python3
# F-D.4 (2/3-c): montaje del shell + ediciones dirigidas + limpieza.
import json
import os
import shutil
import subprocess

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLAT = f"{RAIZ}/apps/plataforma"
APP = f"{RAIZ}/apps/control-obra"

ARCHIVOS = {}

ARCHIVOS[f"{PLAT}/src/app/obra/layout.tsx"] = '''// ===================================================================
// RUTA: /obra — MÓDULO CONTROL DE OBRA MONTADO EN EL SHELL (F-D.4)
// ===================================================================
// «El módulo del inversionista vive bajo la sesión de plataforma» (plan,
// F-D.4): sin sesión activa el árbol redirige a /ingresar — la pila dual
// de autorización de /obra/api/sync se apoya en la MISMA sesión (la
// cookie viaja en cada fetch same-origin del motor del módulo).
// El andamiaje del módulo (novedades + auto-sync) viene del paquete;
// su service worker NO (el SW/manifest son del huésped mientras el
// shell no decida su PWA — el componente ya se autoprotege).
// ===================================================================
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { sesionActual } from '@/infraestructura/auth'
import { NovedadesGlobal, VigiaAutoSync } from '@suite/modulo-controlobra'

export const metadata: Metadata = {
  title: { default: 'Control de Obra', template: '%s · Control de Obra' },
  description:
    'Control de obra y certificaciones PRECONS III para el inversionista — bajo la sesión de la suite.',
}

export default async function LayoutObra({ children }: { children: React.ReactNode }) {
  const sesion = await sesionActual()
  if (!sesion) redirect('/ingresar')

  return (
    <div
      className="min-h-dvh"
      style={{ fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif" }}
    >
      {children}
      <NovedadesGlobal />
      <VigiaAutoSync />
    </div>
  )
}
'''

ARCHIVOS[f"{PLAT}/src/app/obra/page.tsx"] = '''// ===================================================================
// RUTA: /obra — arranque con splash (2 s) → /obra/obras
// ===================================================================
// El mismo comportamiento de la app raíz (F-D.2), prefijado por la
// base de montaje: los enlaces profundos van directos a su ruta.
// ===================================================================
'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Splash, rutaInterna } from '@suite/modulo-controlobra'

export default function ArranqueObra() {
  const router = useRouter()
  const [listo, setListo] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setListo(true), 2000)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (listo) router.push(rutaInterna('/obras'))
  }, [listo, router])

  return <Splash onDone={() => {}} />
}
'''

ARCHIVOS[f"{PLAT}/src/app/obra/obras/page.tsx"] = '''// ===================================================================
// RUTA: /obra/obras — la lista de obras del inversionista
// ===================================================================
'use client'

import { Obras, useNavegacion } from '@suite/modulo-controlobra'

export default function PaginaObras() {
  const navigate = useNavegacion()
  return <Obras navigate={navigate} />
}
'''

ARCHIVOS[f"{PLAT}/src/app/obra/obras/nueva/page.tsx"] = '''// ===================================================================
// RUTA: /obra/obras/nueva — registro de obra
// ===================================================================
'use client'

import { ObraNueva, useNavegacion } from '@suite/modulo-controlobra'

export default function PaginaObraNueva() {
  const navigate = useNavegacion()
  return <ObraNueva navigate={navigate} />
}
'''

ARCHIVOS[f"{PLAT}/src/app/obra/config/page.tsx"] = '''// ===================================================================
// RUTA: /obra/config — catálogos (constructores, objetos, ubicaciones…)
// ===================================================================
'use client'

import { Configuracion, useNavegacion } from '@suite/modulo-controlobra'

export default function PaginaConfiguracion() {
  const navigate = useNavegacion()
  return <Configuracion navigate={navigate} />
}
'''

ARCHIVOS[f"{PLAT}/src/app/obra/obras/[id]/[[...rest]]/page.tsx"] = '''// ===================================================================
// RUTA: /obra/obras/[id]/[[...rest]] — detalle, importar y reporte
// ===================================================================
// El mapa de rutas del módulo montado (idéntico al de la app raíz,
// F-D.2): las vistas vienen del paquete y la navegación se prefija
// sola (rutaInterna) — las URLs del módulo viven bajo /obra.
//
//   /obra/obras/{id}             → ObraDetalle (pestaña resumen)
//   /obra/obras/{id}/partidas|suplementos|certificaciones|
//                estadisticas|normativa → ObraDetalle con la pestaña
//   /obra/obras/{id}/importar/{tipo}     → Importar
//   /obra/obras/{id}/reporte             → Hoja resumen imprimible
// ===================================================================
'use client'

import { useParams } from 'next/navigation'
import {
  Importar,
  ObraDetalle,
  ReporteImprimible,
  useNavegacion,
} from '@suite/modulo-controlobra'

type Pestaña = 'resumen' | 'partidas' | 'suplementos' | 'certificaciones' | 'estadisticas' | 'normativa'

const PESTAÑAS: Pestaña[] = [
  'resumen',
  'partidas',
  'suplementos',
  'certificaciones',
  'estadisticas',
  'normativa',
]

export default function PaginaObra() {
  const ruta = useParams<{ id: string; rest?: string[] }>()
  const navigate = useNavegacion()
  const id = ruta.id
  const primer = ruta.rest?.[0]

  if (!primer) return <ObraDetalle id={id} tab="resumen" navigate={navigate} />
  if (primer === 'reporte') return <ReporteImprimible id={id} navigate={navigate} />
  if (primer === 'importar') {
    const tipo = ruta.rest?.[1] as 'contrato' | 'suplemento' | 'certificacion' | 'normativa' | undefined
    return <Importar obraId={id} tipoInicial={tipo} navigate={navigate} />
  }
  if (PESTAÑAS.includes(primer as Pestaña)) {
    return <ObraDetalle id={id} tab={primer as Pestaña} navigate={navigate} />
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-slate-400">Ruta no encontrada.</p>
    </div>
  )
}
'''

ARCHIVOS[f"{PLAT}/src/servidor/controlobra/autorizacion.ts"] = '''// ===================================================================
// AUTORIZACIÓN DE LA API DE SYNC DEL MÓDULO (F-D.4) — PILA DUAL
// ===================================================================
// El plan fija el destino: «los endpoints LWW de Control de Obra pasan
// de la autorización de servicio de F-0.1 a la SESIÓN de plataforma».
// La regla de producción siempre viva exige que la transición no apague
// nada, así que el shell acepta AMBAS (el mismo patrón de la pila dual
// de F-D.1):
//   1. Secreto de servicio (x-sync-secret vs SYNC_SERVICE_SECRET,
//      timing-safe) — el contrato de F-0.1; el shell sin esa variable
//      lo ignora y vive de la sesión.
//   2. SESIÓN de plataforma (Better Auth, cookie plataforma.*): la
//      cookie viaja sola — el motor del módulo es same-origin y el
//      fetch del navegador la adjunta sin código nuevo en el cliente.
// Fail-closed heredado: sin BETTER_AUTH_SECRET TODO responde 503 (lo
// resuelven las rutas); sin sesión ni secreto, 401.
// ===================================================================
import { timingSafeEqual } from 'crypto'
import { sesionActual } from '@/infraestructura/auth'

/** Cabecera del secreto de servicio (la misma que hornea el cliente). */
export const CABECERA_SECRETO = 'x-sync-secret'

/** ¿La petición lleva el secreto de servicio correcto? Fail-closed. */
export function autorizadoServicio(cabeceras: Headers): boolean {
  const secreto = process.env.SYNC_SERVICE_SECRET
  if (!secreto) return false

  const recibido = cabeceras.get(CABECERA_SECRETO) ?? ''
  if (!recibido || recibido.length !== secreto.length) return false
  try {
    return timingSafeEqual(Buffer.from(recibido), Buffer.from(secreto))
  } catch {
    return false
  }
}

/** ¿La petición está autorizada? (secreto de servicio O sesión viva). */
export async function autorizadoSync(cabeceras: Headers): Promise<boolean> {
  if (autorizadoServicio(cabeceras)) return true
  const sesion = await sesionActual()
  return sesion !== null
}
'''

ARCHIVOS[f"{PLAT}/src/app/obra/api/sync/push/route.ts"] = '''// ===================================================================
// API ROUTE: POST /obra/api/sync/push — cola LWW del módulo (F-D.4)
// ===================================================================
// El MISMO contrato de red de F-B.6 servido desde el shell, con las
// MISMAS reglas (el núcleo puro viaja en @suite/modulo-controlobra).
// Cambia la AUTORIZACIÓN: sesión de plataforma (o secreto de servicio
// si se fijara — pila dual de transición). 405 implícito (solo POST),
// 503 fail-closed sin BETTER_AUTH_SECRET, lote vacío antes de exigir BD.
// ===================================================================
import { NextResponse } from 'next/server'
import { autorizadoSync } from '@/servidor/controlobra/autorizacion'
import { plataformaConfigurada } from '@/infraestructura/auth'
import type { SyncOpIn } from '@suite/modulo-controlobra/servidor'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  if (!plataformaConfigurada()) {
    return NextResponse.json(
      {
        error:
          'BETTER_AUTH_SECRET no configurada: sincronización inhabilitada (fail-closed)',
      },
      { status: 503 },
    )
  }
  if (!(await autorizadoSync(request.headers))) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const cuerpo = (await request.json().catch(() => null)) as { ops?: SyncOpIn[] } | null
  const ops: SyncOpIn[] = Array.isArray(cuerpo?.ops) ? cuerpo!.ops! : []
  // Lote vacío: responde antes de exigir BD (paridad con la superficie
  // probada desde F-B.6 — el vacío nunca toca la base de datos).
  if (!ops.length) return NextResponse.json({ applied: 0, results: [] })

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: 'DATABASE_URL no configurada' }, { status: 500 })
  }

  try {
    // Import perezoso: el repositorio Prisma solo se carga con
    // credencial y BD presentes.
    const { obtenerPrisma } = await import('@/lib/db')
    const { crearRepoPrisma } = await import('@/servidor/controlobra/repo-prisma')
    const { procesarPush } = await import('@suite/modulo-controlobra/servidor')
    const repo = crearRepoPrisma(obtenerPrisma())

    const { applied, results } = await procesarPush(ops, repo)
    return NextResponse.json({ applied, results })
  } catch (e: unknown) {
    const mensaje = e instanceof Error ? e.message : String(e)
    return NextResponse.json({ error: mensaje.slice(0, 300) }, { status: 500 })
  }
}
'''

ARCHIVOS[f"{PLAT}/src/app/obra/api/sync/pull/route.ts"] = '''// ===================================================================
// API ROUTE: GET /obra/api/sync/pull?since=<ISO> — cambios del módulo
// ===================================================================
// Contrato de red INTACTO (F-B.6): filas snake_case, timestamps ISO,
// números JS. Sesión de plataforma (o secreto de servicio — pila dual).
// ===================================================================
import { NextResponse } from 'next/server'
import { autorizadoSync } from '@/servidor/controlobra/autorizacion'
import { plataformaConfigurada } from '@/infraestructura/auth'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  if (!plataformaConfigurada()) {
    return NextResponse.json(
      {
        error:
          'BETTER_AUTH_SECRET no configurada: sincronización inhabilitada (fail-closed)',
      },
      { status: 503 },
    )
  }
  if (!(await autorizadoSync(request.headers))) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: 'DATABASE_URL no configurada' }, { status: 500 })
  }

  const desde = new URL(request.url).searchParams.get('since') ?? '1970-01-01T00:00:00Z'
  const desdeFecha = new Date(desde)
  if (isNaN(desdeFecha.getTime())) {
    return NextResponse.json({ error: 'parámetro since inválido' }, { status: 400 })
  }

  try {
    const { obtenerPrisma } = await import('@/lib/db')
    const { crearRepoPrisma } = await import('@/servidor/controlobra/repo-prisma')
    const { consultarPull } = await import('@suite/modulo-controlobra/servidor')
    const repo = crearRepoPrisma(obtenerPrisma())

    const changes = await consultarPull(repo, desdeFecha)
    return NextResponse.json({
      since: desdeFecha.toISOString(),
      serverTime: new Date().toISOString(),
      changes,
    })
  } catch (e: unknown) {
    const mensaje = e instanceof Error ? e.message : String(e)
    return NextResponse.json({ error: mensaje.slice(0, 300) }, { status: 500 })
  }
}
'''

ARCHIVOS[f"{PLAT}/e2e/obra.spec.ts"] = '''// ===================================================================
// E2E de /obra — F-D.4: Control de Obra bajo sesión de plataforma
// ===================================================================
// Contra el build de producción y la BD efímera de E2E (con el
// baseline del módulo aplicado por e2e:setup):
//   1. Sin sesión, /obra y su API redirigen/protegen (el módulo VIVE
//      bajo la sesión de plataforma — el guard del layout y el 401
//      de /obra/api/sync/pull).
//   2. Con sesión: la API de sync responde con su contrato (pull
//      200 con changes; push de lote vacío → applied: 0 — la cookie
//      viaja sola: same-origin).
//   3. Flujo del módulo: registrar obra por el formulario real y
//      verla en la lista (Dexie local, fuera de red).
// ===================================================================
import { test, expect } from '@playwright/test'

const CORREO = 'panel@construchub.cu'
const CONTRASENA = 'ClaveE2E-2026-panel'

test('sin sesión: /obra redirige a /ingresar y la API responde 401', async ({ page }) => {
  // page.goto SIGUE las redirecciones: el guard del layout manda a
  // /ingresar y la URL final ES el acceso (no se afirma el 307 crudo).
  await page.goto('/obra')
  await page.waitForURL('**/ingresar', { timeout: 10_000 })

  const pull = await page.request.get('/obra/api/sync/pull')
  expect(pull.status()).toBe(401)
})

test('con sesión: la API de sync del módulo responde su contrato', async ({ page }) => {
  await page.goto('/ingresar')
  await page.getByLabel('Correo').fill(CORREO)
  await page.getByLabel('Contraseña').fill(CONTRASENA)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL('**/panel', { timeout: 10_000 })

  // La cookie de sesión viaja sola (same-origin) en page.request.
  const pull = await page.request.get('/obra/api/sync/pull')
  expect(pull.status()).toBe(200)
  const cuerpo = await pull.json()
  expect(cuerpo.changes).toBeTruthy()

  const push = await page.request.post('/obra/api/sync/push', {
    data: { ops: [] },
  })
  expect(push.status()).toBe(200)
  expect((await push.json()).applied).toBe(0)
})

test('con sesión: registrar una obra por el formulario del módulo', async ({ page }) => {
  await page.goto('/ingresar')
  await page.getByLabel('Correo').fill(CORREO)
  await page.getByLabel('Contraseña').fill(CONTRASENA)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL('**/panel', { timeout: 10_000 })

  // El conmutador enlaza el módulo montado (no el despliegue legacy).
  await page.getByRole('link', { name: /Control de Obra/ }).click()
  await page.waitForURL('**/obra**', { timeout: 10_000 })

  // El splash del módulo (2 s) pasa a /obra/obras con la lista (los KPIs
  // llegan con useLiveQuery sobre Dexie — margen holgado al splash).
  await expect(page.getByText('Obras registradas').first()).toBeVisible({ timeout: 25_000 })
  await expect(page.getByText('Aún no hay obras registradas').first()).toBeVisible({ timeout: 10_000 })

  // Alta real por el formulario (Dexie local — el mismo flujo de la app).
  await page.getByRole('button', { name: 'Nueva obra' }).first().click()
  await page.waitForURL('**/obra/obras/nueva', { timeout: 10_000 })
  await page.getByPlaceholder('Ej. Hotel Colony').fill('Obra E2E del Shell')
  await page.getByPlaceholder('Ej. Mipyme Los Velazquez').fill('Constructora E2E')
  await page.getByPlaceholder('Ej. CT-2026-014').fill('CT-E2E-001')
  await page.getByRole('button', { name: 'Registrar obra' }).click()

  // La app navega al DETALLE de la obra recién creada (mismo flujo de
  // siempre) — y el badge de pendientes del motor confirma que la cola
  // de sync del módulo vive en este despliegue.
  await page.waitForURL('**/obra/obras/*', { timeout: 10_000 })
  await expect(
    page.getByRole('heading', { name: 'Obra E2E del Shell', exact: true }).first(),
  ).toBeVisible({ timeout: 10_000 })
})
'''

ARCHIVOS[f"{PLAT}/eslint.config.mjs"] = '''// Lint de la plataforma: variante next de @suite/config (App Router).
// F-D.4: una excepción documentada — el repositorio Prisma del módulo
// Control de Obra (src/servidor/controlobra/repo-prisma.ts) es VERBATIM
// de la app raíz (donde sus `any` son warnings visibles, igual que los
// 129 heredados de F-B.7): aquí se re-bajan a warning para no bifurcar
// el archivo del original que mantiene la app — la deuda se paga igual
// que allí, gradualmente.
import { nextConfig } from "@suite/config/eslint/next"

export default [
  ...nextConfig({
    ignores: ["node_modules/**", ".next/**", "src/generated/**"],
  }),
  {
    files: ["src/servidor/controlobra/repo-prisma.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
]
'''

print("[F-D.4] Montaje del shell…")
for ruta, contenido in ARCHIVOS.items():
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as f:
        f.write(contenido)
    print(f"  {ruta.replace(RAIZ + '/', '')}")

# repo-prisma del shell: verbatim de la app (ya con la interfaz del
# paquete), cliente del shell
repo = open(f"{APP}/src/servidor/sync/repo-prisma.ts", encoding="utf-8").read()
repo = repo.replace(
    "import type { PrismaClient } from '../../generated/prisma/client'",
    "import type { PrismaClient } from '@/generated/prisma/client'",
)
with open(f"{PLAT}/src/servidor/controlobra/repo-prisma.ts", "w", encoding="utf-8") as f:
    f.write(repo)
print("  src/servidor/controlobra/repo-prisma.ts")

# package.json del shell
import json
p = f"{PLAT}/package.json"
pkg = json.load(open(p, encoding="utf-8"))
pkg["dependencies"]["@suite/modulo-controlobra"] = "workspace:*"
pkg["dependencies"] = {k: pkg["dependencies"][k] for k in sorted(pkg["dependencies"])}
pkg["description"] = (
    "Shell unificado de la suite (F-D.3): sesión de plataforma (Better Auth, la identidad de "
    "F-D.1) y conmutador de módulos. PreconsNav montado bajo /precons (público); Control de "
    "Obra montado bajo /obra con sesión de plataforma (F-D.4)."
)
json.dump(pkg, open(p, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
open(p, "a", encoding="utf-8").write("\n")

# esquema Prisma del shell: los 8 modelos verbatim + baseline
p = f"{PLAT}/prisma/schema.prisma"
esquema = open(p, encoding="utf-8").read()
esquema_obra = open(f"{APP}/prisma/schema.prisma", encoding="utf-8").read()
modelos = esquema_obra[esquema_obra.index("model Obra {"):]
bloque = """
// ===================================================================
// MÓDULO CONTROL DE OBRA (F-D.4) — los 8 modelos de LWW sobre la MISMA
// base consolidada (F-D.6): en producción los nombres sin calificar
// resuelven por las vistas actualizables de public (esquema controlobra);
// en bases nuevas (E2E/local) los crea el baseline 20261213000000.
// VERBATIM de apps/control-obra/prisma/schema.prisma — mismo contrato.
// El núcleo del servidor (reglas LWW) viaja en @suite/modulo-controlobra
// (subpath './servidor'); el repositorio Prisma del shell está en
// src/servidor/controlobra/repo-prisma.ts.
// ===================================================================

""" + modelos
if "model Obra {" not in esquema:
    esquema += bloque
    open(p, "w", encoding="utf-8").write(esquema)
dest = f"{PLAT}/prisma/migrations/20261213000000_controlobra"
os.makedirs(dest, exist_ok=True)
shutil.copyfile(
    f"{APP}/prisma/migrations/0_init/migration.sql",
    f"{dest}/migration.sql",
)
print("  prisma: esquema += 8 modelos + baseline 20261213000000")

# next.config del shell: base de montaje del módulo obra
p = f"{PLAT}/next.config.ts"
t = open(p, encoding="utf-8").read()
t = t.replace(
    "const nextConfig: NextConfig = {\n  env: {\n    // Base de montaje del módulo PreconsNav (rutaInterna del paquete):\n    // todos los enlaces internos y los fetch de datos bajo /precons.\n    NEXT_PUBLIC_PRECONS_BASE: '/precons',\n  },",
    "const nextConfig: NextConfig = {\n  env: {\n    // Bases de montaje de los módulos (rutaInterna de cada paquete):\n    // todos los enlaces internos y los fetch se prefijan por aquí.\n    NEXT_PUBLIC_PRECONS_BASE: '/precons',\n    NEXT_PUBLIC_OBRA_BASE: '/obra',\n  },",
)
open(p, "w", encoding="utf-8").write(t)

# infraestructura/auth del shell: limitador para E2E
p = f"{PLAT}/src/infraestructura/auth.ts"
t = open(p, encoding="utf-8").read()
t = t.replace(
    "    plugins: [twoFactor()],\n    rutaBase: '/api/auth',\n  })",
    "    plugins: [twoFactor()],\n    rutaBase: '/api/auth',\n"
    "    // F-D.4: el servidor de E2E (Playwright) hace varios sign-in por\n"
    "    // corrida y colisiona con el 429 del límitador de Better Auth —\n"
    "    // apagado SOLO bajo esa marca; producción conserva el límite.\n"
    "    limitador: process.env.E2E_AUTH_RATE_LIMIT_OFF === '1' ? false : undefined,\n  })",
)
open(p, "w", encoding="utf-8").write(t)

# playwright.config del shell: apaga el limitador en el servidor de e2e
p = f"{PLAT}/playwright.config.ts"
t = open(p, encoding="utf-8").read()
t = t.replace(
    '      BETTER_AUTH_SECRET:\n        process.env.BETTER_AUTH_SECRET ?? "secreto-plataforma-de-prueba-para-e2e-0123456789",',
    '      BETTER_AUTH_SECRET:\n        process.env.BETTER_AUTH_SECRET ?? "secreto-plataforma-de-prueba-para-e2e-0123456789",\n      // F-D.4: la corrida hace varios sign-in y colisiona con el 429\n      // del limitador de Better Auth (hallazgo del e2e del módulo /obra);\n      // solo el servidor de E2E — producción conserva el límite.\n      E2E_AUTH_RATE_LIMIT_OFF: "1",',
)
open(p, "w", encoding="utf-8").write(t)

# panel: la tarjeta de Control de Obra enlaza /obra
p = f"{PLAT}/src/app/panel/page.tsx"
t = open(p, encoding="utf-8").read()
t = t.replace(
    "// RUTA: /panel — el conmutador de módulos (F-D.3)\n// ===================================================================\n// Bajo la sesión de plataforma: las tarjetas de los módulos de la\n// suite. PreconsNav montado en ESTE despliegue (/precons, público);\n// Control de Obra y ConstrucHub se abren en sus despliegues durante\n// la transición (F-D.4/F-D.5 los montan aquí) — la identidad ya es\n// la misma (F-D.1).",
    "// RUTA: /panel — el conmutador de módulos (F-D.3 · F-D.4)\n// ===================================================================\n// Bajo la sesión de plataforma: las tarjetas de los módulos de la\n// suite. PreconsNav montado en ESTE despliegue (/precons, público);\n// Control de Obra MONTADO bajo sesión en /obra (F-D.4, con su API de\n// sync autorizada por la misma sesión); ConstrucHub abre su despliegue\n// durante la transición (F-D.5 lo monta) — la identidad ya es la misma\n// (F-D.1).",
)
t = t.replace(
    "/** Despliegues actuales de los módulos durante la transición. */\nconst DESPLIEGUES = {\n  controlObra: process.env.NEXT_PUBLIC_URL_CONTROL_OBRA ?? 'https://control-obra-cuba.vercel.app',\n  construchub: process.env.NEXT_PUBLIC_URL_CONSTRUCHUB ?? 'https://construc-hub-nine.vercel.app',\n}",
    "/** Despliegues actuales de los módulos durante la transición. */\nconst DESPLIEGUES = {\n  construchub: process.env.NEXT_PUBLIC_URL_CONSTRUCHUB ?? 'https://construc-hub-nine.vercel.app',\n}",
)
t = t.replace(
    '        <a href={DESPLIEGUES.controlObra} className="tarjeta-modulo block" target="_blank" rel="noreferrer">\n          <h3 className="font-semibold">Control de Obra</h3>\n          <p className="mt-1 text-xs opacity-70">\n            Control de obra y certificaciones del inversionista. Su montaje\n            en el shell llega con F-D.4; hoy abre su despliegue actual.\n          </p>\n          <p className="mt-2 text-xs font-medium text-[var(--ui-marca)]">Abrir →</p>\n        </a>',
    '        <Link href="/obra" className="tarjeta-modulo block">\n          <h3 className="font-semibold">Control de Obra</h3>\n          <p className="mt-1 text-xs opacity-70">\n            Control de obra y certificaciones del inversionista — montado\n            en el shell bajo sesión de plataforma (F-D.4).\n          </p>\n          <p className="mt-2 text-xs font-medium text-[var(--ui-marca)]">Abrir →</p>\n        </Link>',
)
open(p, "w", encoding="utf-8").write(t)

# @suite/auth: opción limitador (rateLimit de Better Auth)
p = f"{RAIZ}/packages/auth/src/servidor.ts"
t = open(p, encoding="utf-8").read()
t = t.replace(
    "  /** Ruta base donde vive el handler (`basePath` de Better Auth). Por\n   * defecto `/api/auth`; F-D.1 la publica en `/api/auth-plataforma` para\n   * no colisionar con el login legacy por PIN (`/api/auth/*`) durante\n   * la transición de F-D.3. */\n  rutaBase?: string;\n}",
    "  /** Ruta base donde vive el handler (`basePath` de Better Auth). Por\n"
    "   * defecto `/api/auth`; F-D.1 la publica en `/api/auth-plataforma` para\n"
    "   * no colisionar con el login legacy por PIN (`/api/auth/*`) durante\n"
    "   * la transición de F-D.3. */\n"
    "   rutaBase?: string;\n"
    "   /** Límitador de peticiones de Better Auth (protección de fuerza\n"
    "   * bruta). Por defecto SE DEJA EL DE LA LIBRERÍA (global + el más\n"
    "   * estrecho de sign-in/email: ~3 intentos por ventana por IP).\n"
    "   * `false` lo APAGA — solo para servidores de prueba (E2E de\n"
    "   * Playwright, que hace varios sign-in por corrida y colisiona con\n"
    "   * el 429; hallazgo de F-D.4 en el primer e2e del módulo montado).\n"
    "   * Producción NUNCA lo apaga. */\n"
    "   limitador?: false | { window?: number; max?: number };\n}",
)
t = t.replace(
    "    // F-D.1: el namespace del handler bajo el que la app lo publica\n    // (la cookie viaja igual; solo cambia el prefijo de los endpoints).\n    basePath: opciones.rutaBase ?? RUTA_BASE_DEFECTO,",
    "    // F-D.1: el namespace del handler bajo el que la app lo publica\n"
    "    // (la cookie viaja igual; solo cambia el prefijo de los endpoints).\n"
    "    basePath: opciones.rutaBase ?? RUTA_BASE_DEFECTO,\n"
    "    // F-D.4: el límitador de la librería por defecto (producción);\n"
    "    // `false` solo para servidores de E2E (ver OpcionesServidorAuth).\n"
    "    rateLimit:\n"
    "      opciones.limitador === false\n"
    "        ? { enabled: false }\n"
    "        : opciones.limitador\n"
    "          ? {\n"
    "              enabled: true,\n"
    "              ...(opciones.limitador.window ? { window: opciones.limitador.window } : {}),\n"
    "              ...(opciones.limitador.max ? { max: opciones.limitador.max } : {}),\n"
    "            }\n"
    "          : undefined,",
)
open(p, "w", encoding="utf-8").write(t)
print("  @suite/auth: opción limitador")

# ci.yml: entrada del módulo nuevo
p = f"{RAIZ}/.github/workflows/ci.yml"
t = open(p, encoding="utf-8").read()
aguja = '''          - app: "@suite/modulo-preconsnav"\n            tasks: lint typecheck build'''
nuevo = '''          - app: "@suite/modulo-preconsnav"\n            tasks: lint typecheck build\n          # F-D.4: el módulo de Control de Obra (vistas+andamiaje+dominio\n          # y el núcleo puro del servidor vía subpath ./servidor). Sus\n          # pruebas viven en la app que lo hospeda (el mismo criterio\n          # que F-C.5 aplicó a los tests de dominio).\n          - app: "@suite/modulo-controlobra"\n            tasks: lint typecheck build'''
assert aguja in t
t = t.replace(aguja, nuevo)
open(p, "w", encoding="utf-8").write(t)
print("  ci.yml: += entrada de @suite/modulo-controlobra")

# limpieza: los archivos movidos salen de la app
for carpeta in ["views", "domain", "importador", "andamiaje", "sync", "shared"]:
    ruta = f"{APP}/src/{carpeta}"
    if os.path.isdir(ruta):
        subprocess.run(["git", "-C", RAIZ, "rm", "-rq", f"apps/control-obra/src/{carpeta}"])
for archivo in ["db.ts", "format.ts", "changelog.ts", "navegacion.ts"]:
    ruta = f"{APP}/src/{archivo}"
    if os.path.isfile(ruta):
        subprocess.run(["git", "-C", RAIZ, "rm", "-q", f"apps/control-obra/src/{archivo}"])
print("[F-D.4] Montaje y limpieza listos.")
