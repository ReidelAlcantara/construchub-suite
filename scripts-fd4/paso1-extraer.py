#!/usr/bin/env python3
# F-D.4 (1/3): extrae @suite/modulo-controlobra desde apps/control-obra.
# Determinista: reescritura de imports, 'use client' único en primera
# línea, css del módulo como entrada Tailwind autónoma con @source (el
# fix de la regresión de F-D.3) y ajustes de montaje (rutas/engine/SW).
import os
import re
import posixpath

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# idempotente: si el paquete ya existe, no hay nada que extraer
if os.path.isdir(f"{RAIZ}/packages/modulo-controlobra/src/views"):
    print("[F-D.4] El paquete ya existe: nada que extraer.")
    raise SystemExit(0)
APP = f"{RAIZ}/apps/control-obra/src"
PKG = f"{RAIZ}/packages/modulo-controlobra"
PKG_SRC = f"{PKG}/src"

MAPA = {
    "views/Splash.tsx": "views/Splash.tsx",
    "views/Obras.tsx": "views/Obras.tsx",
    "views/ObraNueva.tsx": "views/ObraNueva.tsx",
    "views/ObraDetalle.tsx": "views/ObraDetalle.tsx",
    "views/Importar.tsx": "views/Importar.tsx",
    "views/Configuracion.tsx": "views/Configuracion.tsx",
    "views/ReporteImprimible.tsx": "views/ReporteImprimible.tsx",
    "views/TopBar.tsx": "views/TopBar.tsx",
    "views/NovedadesDialog.tsx": "views/NovedadesDialog.tsx",
    "andamiaje/NovedadesGlobal.tsx": "andamiaje/NovedadesGlobal.tsx",
    "andamiaje/RegistroSW.tsx": "andamiaje/RegistroSW.tsx",
    "andamiaje/VigiaAutoSync.tsx": "andamiaje/VigiaAutoSync.tsx",
    "domain/catalogo.ts": "domain/catalogo.ts",
    "domain/motor.ts": "domain/motor.ts",
    "domain/exportar.ts": "domain/exportar.ts",
    "importador/parser.ts": "importador/parser.ts",
    "importador/orquestador.ts": "importador/orquestador.ts",
    "db.ts": "db.ts",
    "format.ts": "format.ts",
    "changelog.ts": "changelog.ts",
    "navegacion.ts": "navegacion.ts",
    "shared/types.ts": "shared/types.ts",
    "sync/engine.ts": "sync/engine.ts",
    "servidor/sync/logica.ts": "servidor/logica.ts",
}

ALIAS = {
    "@/db": "db",
    "@/format": "format",
    "@/changelog": "changelog",
    "@/navegacion": "navegacion",
    "@/rutas": "rutas",
    "@/shared/types": "shared/types",
    "@/views/": "views/",
    "@/andamiaje/": "andamiaje/",
    "@/domain/": "domain/",
    "@/importador/": "importador/",
    "@/sync/engine": "sync/engine",
    "@/sync/": "sync/",
}


def reescribir_imports(texto: str, dir_archivo: str) -> str:
    def rem(m):
        spec = m.group(1)
        destino = None
        for prefijo, ruta in ALIAS.items():
            if spec == prefijo or (spec.startswith(prefijo) and prefijo.endswith("/")):
                destino = ruta + (spec[len(prefijo):] if prefijo.endswith("/") else "")
                break
        if destino is None:
            return m.group(0)
        rel = posixpath.relpath(destino, dir_archivo)
        if not rel.startswith("."):
            rel = f"./{rel}"
        return f"from '{rel}'"

    return re.sub(r"from '(@/[^']+)'", rem, texto)


print("[F-D.4] Extrayendo el módulo Control de Obra a paquete montable…")
for origen, destino in MAPA.items():
    with open(f"{APP}/{origen}", encoding="utf-8") as f:
        texto = f.read()
    dir_destino = posixpath.dirname(destino)
    texto = reescribir_imports(texto, dir_destino or ".")
    # imports de TIPO en línea (import('@/shared/types').Obra)
    prof = destino.split("/")[0]
    if prof in ("views", "andamiaje", "domain", "importador", "sync"):
        texto = texto.replace("import('@/shared/types')", "import('../shared/types')")
    else:
        texto = texto.replace("import('@/shared/types')", "import('./shared/types')")
    destino_abs = f"{PKG_SRC}/{destino}"
    os.makedirs(os.path.dirname(destino_abs), exist_ok=True)
    with open(destino_abs, "w", encoding="utf-8") as f:
        f.write(texto)

# 'use client': UNO, SIEMPRE primera línea (lección F-D.3)
import glob
for f in glob.glob(f"{PKG_SRC}/**/*.tsx", recursive=True) + glob.glob(f"{PKG_SRC}/**/*.ts", recursive=True):
    with open(f, encoding="utf-8") as h:
        t = h.read()
    nuevo = re.sub(r"^\s*'use client'\s*\n+", "", t, flags=re.M)
    if f.endswith(".tsx"):
        # TODOS los componentes del módulo son de cliente (montables desde
        # layouts de servidor): la directiva SIEMPRE presente, primera línea.
        with open(f, "w", encoding="utf-8") as h:
            h.write("'use client'\n\n" + nuevo.lstrip("\n"))
    elif nuevo != t:
        with open(f, "w", encoding="utf-8") as h:
            h.write(nuevo)

# ── estilos del módulo: entrada Tailwind AUTÓNOMA con @source ──────
with open(f"{APP}/index.css", encoding="utf-8") as f:
    css = f.read()
fin_body = css.index("/* ---------- Componentes glass reutilizables ---------- */")
cuerpo_html = css[css.index("html, body, #root"):fin_body]
estilos = css.replace('@import "tailwindcss";\n\n', "", 1).replace(cuerpo_html, "", 1)
encabezado = (
    "/* ═══════════════════════════════════════════════════════════════════\n"
    "   Control de Obra — estilos del módulo (Tailwind CSS 4, CSS-first)\n"
    "   Entrada AUTÓNOMA: cada huésped la importa por JS en el layout del\n"
    "   módulo y Tailwind la compila como pasada propia. @source registra\n"
    "   las fuentes del paquete — la detección automática NO ve packages/*\n"
    "   desde el huésped (regresión de F-D.3 cazada en producción: las\n"
    "   utilidades del módulo salían vacías y las vistas se renderizaban\n"
    "   sin su disposición). Las reglas de documento (html/body) viven en\n"
    "   cada app: un módulo montado no pisa el cuerpo de su huésped.\n"
    "   ═════════════════════════════════════════════════════════════════ */\n"
    '@import "tailwindcss";\n'
    '@source "../src";\n\n'
)
with open(f"{PKG_SRC}/estilos.css", "w", encoding="utf-8") as f:
    f.write(encabezado + estilos)

# la app raíz conserva SUS reglas de documento en un index.css fino
with open(f"{APP}/index.css", "w", encoding="utf-8") as f:
    f.write(
        "/* Estilos de la app raíz (F-D.4): la pasada Tailwind de SUS archivos\n"
        "   (páginas finas, rutas de error) y las reglas de documento. Los del\n"
        "   módulo viajan en @suite/modulo-controlobra/estilos.css, importados\n"
        "   por el layout — cada módulo compila su propia pasada. */\n"
        '@import "tailwindcss";\n\n'
        "html, body, #root { height: 100%; }\n\n"
        "body {\n"
        "  margin: 0;\n"
        "  font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;\n"
        "  color: var(--text);\n"
        "  background:\n"
        "    radial-gradient(1200px 800px at 85% -10%, rgba(56, 189, 248, 0.14), transparent 60%),\n"
        "    radial-gradient(900px 700px at -10% 110%, rgba(245, 158, 11, 0.08), transparent 55%),\n"
        "    radial-gradient(700px 500px at 50% 50%, rgba(14, 165, 233, 0.05), transparent 60%),\n"
        "    linear-gradient(160deg, var(--bg-1) 0%, var(--bg-0) 100%);\n"
        "  background-attachment: fixed;\n"
        "  -webkit-font-smoothing: antialiased;\n"
        "}\n"
    )

# ── LA REGRESIÓN de F-D.3 en producción: modulo-preconsnav sin @source ──
pre = f"{RAIZ}/packages/modulo-preconsnav/src/estilos.css"
with open(pre, encoding="utf-8") as f:
    css = f.read()
if '@source "../src";' not in css:
    css = css.replace(
        '@import "tailwindcss";\n',
        '@import "tailwindcss";\n'
        '\n/* F-D.4 (regresión de F-D.3 cazada en producción): la detección\n'
        '   automática de fuentes NO ve packages/* desde el huésped — sin\n'
        '   este @source, las utilidades de los componentes del módulo no\n'
        '   se generaban y las vistas salían sin disposición (preconsnav\n'
        '   standalone y /precons del shell, ambos en producción). */\n'
        '@source "../src";\n',
        1,
    )
    with open(pre, "w", encoding="utf-8") as f:
        f.write(css)

# ── ajustes de montaje en los archivos del paquete ──────────────────
# rutas.ts (nuevo)
with open(f"{PKG_SRC}/rutas.ts", "w", encoding="utf-8") as f:
    f.write('''// ===================================================================
// RUTAS DEL MÓDULO — base de montaje (patrón rutaInterna de F-D.3)
// ===================================================================
// Control de Obra se sirve en su raíz (apps/control-obra: base vacía,
// URLs históricas intactas) o montado bajo /obra en el shell
// (apps/plataforma: NEXT_PUBLIC_OBRA_BASE='/obra', horneada por
// next.config). TODO enlace interno y la API de sync se prefijan por
// aquí — la navegación de las vistas ya pasaba por UN solo hook
// (useNavegacion de F-D.2), así que el prefijo entra sin tocarlas.
// ===================================================================

/** Base de montaje del módulo ('' en la app raíz; '/obra' en el shell). */
export const BASE_RUTAS = process.env.NEXT_PUBLIC_OBRA_BASE ?? ''

/** Prefija una ruta interna con la base de montaje del módulo. */
export function rutaInterna(to: string): string {
  return `${BASE_RUTAS}${to}`
}
''')

# navegacion.ts: prefijo por rutaInterna
p = f"{PKG_SRC}/navegacion.ts"
t = open(p, encoding="utf-8").read()
t = t.replace(
    " * navegación: solo el andamiaje pasa de location.hash al router real.\n */\nimport { useRouter } from 'next/navigation'\nimport { useCallback } from 'react'",
    " * navegación: solo el andamiaje pasa de location.hash al router real.\n *\n"
    " * F-D.4 (módulo montable): el destino se prefija con la base de montaje\n"
    " * (rutaInterna) — en la app raíz es '' (URLs históricas intactas) y en\n"
    " * el shell '/obra'. Un solo punto de cambio: las vistas no se tocan.\n */\n"
    "import { useRouter } from 'next/navigation'\nimport { useCallback } from 'react'\nimport { rutaInterna } from './rutas'",
)
t = t.replace(
    "      const destino = to.replace(/^#/, '')\n      router.push(destino === '' ? '/obras' : destino)",
    "      const destino = to.replace(/^#/, '')\n      router.push(rutaInterna(destino === '' ? '/obras' : destino))",
)
open(p, "w", encoding="utf-8").write(t)

# engine.ts: la API de sync vive bajo la base de montaje
p = f"{PKG_SRC}/sync/engine.ts"
t = open(p, encoding="utf-8").read()
t = t.replace(
    "import { db, uuid } from '../db'\nimport type { SyncOp } from '../shared/types'",
    "import { db, uuid } from '../db'\nimport type { SyncOp } from '../shared/types'\nimport { BASE_RUTAS } from '../rutas'",
)
t = t.replace(
    "// F-D.2 (port a Next): los env VITE_* los inlinea next.config.ts desde\n// las variables del proyecto en el build (mismo nombre en Vercel, mismo\n// valor horneado en el cliente que con Vite — cero cambios de entorno).\nconst API_BASE = process.env.VITE_API_BASE ?? ''",
    "// F-D.2 (port a Next): los env VITE_* los inlinea next.config.ts desde\n// las variables del proyecto en el build (mismo nombre en Vercel, mismo\n// valor horneado en el cliente que con Vite — cero cambios de entorno).\n// F-D.4 (módulo montable): sin VITE_API_BASE explícita, la API de sync\n// vive BAJO LA BASE DE MONTAJE — '' en la app raíz (misma forma que\n// siempre) y '/obra' en el shell, donde los route handlers del módulo\n// autorizan por SESIÓN de plataforma (la cookie viaja sola: same-origin).\nconst API_BASE = process.env.VITE_API_BASE ?? BASE_RUTAS",
)
open(p, "w", encoding="utf-8").write(t)

# RegistroSW: montado bajo base NO registra (el PWA es del huésped)
p = f"{PKG_SRC}/andamiaje/RegistroSW.tsx"
t = open(p, encoding="utf-8").read()
t = t.replace(
    "// servidor de desarrollo y no debe ensuciarse el log local.\n// ===================================================================\nimport { useEffect } from 'react'",
    "// servidor de desarrollo y no debe ensuciarse el log local.\n"
    "// F-D.4 (módulo montable): montado bajo una base (shell), NO registra —\n"
    "// el service worker y el manifest son responsabilidad del HUÉSPED;\n"
    "// el shell aún no es el PWA del módulo (F-D.7 decide su destino final).\n"
    "// ===================================================================\nimport { useEffect } from 'react'\nimport { BASE_RUTAS } from '../rutas'",
)
t = t.replace(
    "  useEffect(() => {\n    if ('serviceWorker' in navigator && location.protocol === 'https:') {\n      navigator.serviceWorker.register('/sw.js').catch(() => {})\n    }\n  }, [])",
    "  useEffect(() => {\n    if (BASE_RUTAS) return\n    if ('serviceWorker' in navigator && location.protocol === 'https:') {\n      navigator.serviceWorker.register('/sw.js').catch(() => {})\n    }\n  }, [])",
)
open(p, "w", encoding="utf-8").write(t)

print("[F-D.4] Extracción base lista.")
