#!/usr/bin/env python3
# F-D.4 (2/3-b): capas finas de apps/control-obra + tests + package.jsons.
import json
import os
import re

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = f"{RAIZ}/apps/control-obra"

ARCHIVOS = {}

ARCHIVOS[f"{APP}/app/layout.tsx"] = '''// ===================================================================
// LAYOUT RAÍZ — Control de Obra en Next.js 16 (F-D.4: capa fina)
// ===================================================================
// F-D.2 portó index.html+main.tsx a este layout; F-D.4 deja la app en
// CAPAS FINAS: las vistas y el andamiaje viven en @suite/modulo-
// controlobra (el mismo código, ahora montable); la app aporta rutas,
// API, Prisma y los assets PWA. El módulo compila SU pasada de Tailwind
// (estilos.css es entrada autónoma); la app compila la de sus archivos.
// ===================================================================
import type { Metadata, Viewport } from 'next'
import '@suite/ui/tokens.css'
import '@/index.css'
import '@suite/modulo-controlobra/estilos.css'
import { NovedadesGlobal, RegistroSW, VigiaAutoSync } from '@suite/modulo-controlobra'

export const metadata: Metadata = {
  title: 'Control de Obra · Inversionista',
  description:
    'Control de obra y certificaciones PRECONS III para el inversionista — Cuba',
  applicationName: 'Control de Obra',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: '/icon-192.png',
  },
}

export const viewport: Viewport = {
  themeColor: '#0b1220',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-dvh antialiased">
        {children}
        <NovedadesGlobal />
        <RegistroSW />
        <VigiaAutoSync />
      </body>
    </html>
  )
}
'''

ARCHIVOS[f"{APP}/app/page.tsx"] = '''// ===================================================================
// RUTA: / — arranque con splash (2 s) → lista de obras
// ===================================================================
// Port del comportamiento del App de Vite (F-D.2); F-D.4 consume la
// vista desde el paquete montable. Los enlaces profundos directos no
// pasan por el splash — van a su ruta de archivo.
// ===================================================================
'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Splash, rutaInterna } from '@suite/modulo-controlobra'

export default function Arranque() {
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

ARCHIVOS[f"{APP}/app/obras/page.tsx"] = '''// ===================================================================
// RUTA: /obras — la lista de obras del inversionista
// ===================================================================
'use client'

import { Obras, useNavegacion } from '@suite/modulo-controlobra'

export default function PaginaObras() {
  const navigate = useNavegacion()
  return <Obras navigate={navigate} />
}
'''

ARCHIVOS[f"{APP}/app/obras/nueva/page.tsx"] = '''// ===================================================================
// RUTA: /obras/nueva — registro de obra
// ===================================================================
'use client'

import { ObraNueva, useNavegacion } from '@suite/modulo-controlobra'

export default function PaginaObraNueva() {
  const navigate = useNavegacion()
  return <ObraNueva navigate={navigate} />
}
'''

ARCHIVOS[f"{APP}/app/config/page.tsx"] = '''// ===================================================================
// RUTA: /config — catálogos (constructores, objetos, ubicaciones…)
// ===================================================================
'use client'

import { Configuracion, useNavegacion } from '@suite/modulo-controlobra'

export default function PaginaConfiguracion() {
  const navigate = useNavegacion()
  return <Configuracion navigate={navigate} />
}
'''

ARCHIVOS[f"{APP}/app/obras/[id]/[[...rest]]/page.tsx"] = '''// ===================================================================
// RUTA: /obras/[id]/[[...rest]] — detalle, importar y reporte
// ===================================================================
// El corazón del port del router propio (F-D.2): el mapa de rutas de
// archivo. F-D.4 consume las vistas desde el paquete montable — las
// URLs históricas quedaron intactas.
//
//   /obras/{id}                      → ObraDetalle (pestaña resumen)
//   /obras/{id}/partidas|suplementos|certificaciones|estadisticas|
//            normativa               → ObraDetalle con la pestaña
//   /obras/{id}/importar/{tipo}      → Importar (contrato|suplemento|
//                                      certificacion|normativa)
//   /obras/{id}/importar             → Importar (sin tipo: la vista
//                                      preselecciona contrato)
//   /obras/{id}/reporte               → Hoja resumen imprimible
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

  // El mapa de rutas: cada vista recibe EXACTAMENTE los mismos props
  // que le pasaba App.tsx en Vite.
  if (!primer) return <ObraDetalle id={id} tab="resumen" navigate={navigate} />
  if (primer === 'reporte') return <ReporteImprimible id={id} navigate={navigate} />
  if (primer === 'importar') {
    const tipo = ruta.rest?.[1] as 'contrato' | 'suplemento' | 'certificacion' | 'normativa' | undefined
    return <Importar obraId={id} tipoInicial={tipo} navigate={navigate} />
  }
  if (PESTAÑAS.includes(primer as Pestaña)) {
    return <ObraDetalle id={id} tab={primer as Pestaña} navigate={navigate} />
  }

  // Ruta desconocida: el router propio caía al splash; el de archivo
  // devuelve 404 (mismo espíritu, semántica HTTP correcta).
  return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-slate-400">Ruta no encontrada.</p>
    </div>
  )
}
'''

print("[F-D.4] Capas finas de la app…")
for ruta, contenido in ARCHIVOS.items():
    with open(ruta, "w", encoding="utf-8") as f:
        f.write(contenido)
    print(f"  {ruta.replace(RAIZ + '/', '')}")

# repo-prisma de la app: './logica' → paquete
p = f"{APP}/src/servidor/sync/repo-prisma.ts"
t = open(p, encoding="utf-8").read()
t = t.replace(
    "import type { CambiosModelo, RepoSync } from './logica'",
    "import type { CambiosModelo, RepoSync } from '@suite/modulo-controlobra/servidor'",
)
open(p, "w", encoding="utf-8").write(t)
print("  src/servidor/sync/repo-prisma.ts (logica → paquete)")

# tests de la app: módulos movidos → paquete
import glob
reglas = [
    (r"from '@/domain/motor'", "from '@suite/modulo-controlobra'"),
    (r"from '@/domain/exportar'", "from '@suite/modulo-controlobra'"),
    (r"from '@/domain/catalogo'", "from '@suite/modulo-controlobra'"),
    (r"from '@/importador/parser'", "from '@suite/modulo-controlobra'"),
    (r"from '@/importador/orquestador'", "from '@suite/modulo-controlobra'"),
    (r"from '@/shared/types'", "from '@suite/modulo-controlobra'"),
    (r"from '@/changelog'", "from '@suite/modulo-controlobra'"),
    (r"from '@/sync/engine'", "from '@suite/modulo-controlobra'"),
    (r"from '@/db'", "from '@suite/modulo-controlobra'"),
    (r"from '../src/servidor/sync/logica'", "from '@suite/modulo-controlobra/servidor'"),
]
for f in glob.glob(f"{APP}/tests/*.test.ts"):
    t = open(f, encoding="utf-8").read()
    for pat, rep in reglas:
        t = re.sub(pat, rep, t)
    open(f, "w", encoding="utf-8").write(t)

# package.json de la app
p = f"{APP}/package.json"
pkg = json.load(open(p, encoding="utf-8"))
pkg["dependencies"]["@suite/modulo-controlobra"] = "workspace:*"
pkg["dependencies"] = {k: pkg["dependencies"][k] for k in sorted(pkg["dependencies"])}
pkg["description"] = "Control de obra y certificaciones PRECONS III para el inversionista (Cuba) — offline-first, Next.js 16. F-D.4: capas finas sobre @suite/modulo-controlobra"
json.dump(pkg, open(p, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
open(p, "a", encoding="utf-8").write("\n")

# raíz: postinstall compila también el módulo nuevo
p = f"{RAIZ}/package.json"
pkg = json.load(open(p, encoding="utf-8"))
pkg["scripts"]["postinstall"] += " --filter=@suite/modulo-controlobra"
json.dump(pkg, open(p, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
open(p, "a", encoding="utf-8").write("\n")

# modulo-preconsnav: turbo run test de raíz con cero specs
p = f"{RAIZ}/packages/modulo-preconsnav/package.json"
pkg = json.load(open(p, encoding="utf-8"))
pkg["scripts"]["test"] = "vitest run --pass-with-no-tests"
json.dump(pkg, open(p, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
open(p, "a", encoding="utf-8").write("\n")

print("[F-D.4] Capas finas listas.")
