#!/usr/bin/env python3
# F-D.4 (2/3): archivos de texto plano del paquete + capas finas de la
# app + montaje del shell. Todo el contenido verificado de la sesión.
import json
import os
import re
import shutil
import subprocess

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PKG = f"{RAIZ}/packages/modulo-controlobra"
PLAT = f"{RAIZ}/apps/plataforma"
APP = f"{RAIZ}/apps/control-obra"

ARCHIVOS = {}

# ═══════════════ paquete ═══════════════
ARCHIVOS[f"{PKG}/src/index.ts"] = '''// ===================================================================
// @suite/modulo-controlobra — SUPERFICIE PÚBLICA (F-D.4)
// ===================================================================
// El módulo del inversionista como paquete montable: las 9 vistas, el
// andamiaje de arranque y las librerías de dominio que apps/
// control-obra (raíz, URLs históricas) y apps/plataforma (/obra, bajo
// sesión de plataforma) consumen. La API de sincronización, el esquema
// Prisma y los assets PWA viven en la app que hospeda cada despliegue.
// El núcleo PURO del servidor (logica LWW) se exporta por el subpath
// './servidor' para que ambos despliegues sirvan el MISMO contrato.
// ===================================================================

// Vistas (las mismas nueve de F-D.2, contratos intactos)
export { default as Splash } from './views/Splash'
export { default as Obras } from './views/Obras'
export { default as ObraNueva } from './views/ObraNueva'
export { default as ObraDetalle } from './views/ObraDetalle'
export { default as Importar } from './views/Importar'
export { default as Configuracion } from './views/Configuracion'
export { default as ReporteImprimible } from './views/ReporteImprimible'
export { default as TopBar } from './views/TopBar'
export { default as NovedadesDialog, useNovedades } from './views/NovedadesDialog'

// Andamiaje de arranque (lo monta el layout del huésped)
export { NovedadesGlobal } from './andamiaje/NovedadesGlobal'
export { VigiaAutoSync } from './andamiaje/VigiaAutoSync'
export { default as RegistroSW } from './andamiaje/RegistroSW'

// Navegación y base de montaje
export { useNavegacion } from './navegacion'
export { rutaInterna, BASE_RUTAS } from './rutas'

// Librerías de dominio (las pruebas de la app y las vistas las usan)
export * from './changelog'
export * from './domain/catalogo'
export * from './domain/motor'
export * from './domain/exportar'
export * from './importador/parser'
export * from './importador/orquestador'
export * from './format'

// Tipos del dominio (Dexie ↔ servidor ↔ vistas)
export type * from './shared/types'
'''

ARCHIVOS[f"{PKG}/src/servidor/index.ts"] = '''// ===================================================================
// SUBPATH './servidor' — núcleo PURO del servidor de sync (F-D.4)
// ===================================================================
// El corazón LWW de push/pull (RepoSync + reglas de F-B.6) viaja en el
// paquete para que la app raíz (secreto de servicio, F-0.1) y el shell
// (sesión de plataforma, F-D.4) ejecuten EXACTAMENTE las mismas reglas
// contra sus propios clientes Prisma. Sin drivers: RepoSync es la
// frontera (el repositorio en memoria de las pruebas lo demuestra).
// ===================================================================
export * from './logica'
'''

ARCHIVOS[f"{PKG}/package.json"] = '''{
  "name": "@suite/modulo-controlobra",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "description": "Módulo Control de Obra (F-D.4): las 9 vistas del inversionista, su andamiaje y las librerías de dominio como paquete montable — servible en la raíz (apps/control-obra) o bajo /obra en el shell (apps/plataforma, sesión de plataforma). La API de sync, el esquema Prisma y los assets PWA viven en la app que hospeda cada despliegue; el núcleo puro del servidor viaja en el subpath './servidor'.",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    },
    "./servidor": {
      "types": "./dist/servidor/index.d.ts",
      "import": "./dist/servidor/index.js"
    },
    "./estilos.css": "./src/estilos.css"
  },
  "files": [
    "dist",
    "src/estilos.css"
  ],
  "scripts": {
    "lint": "eslint .",
    "typecheck": "tsc --noEmit",
    "build": "tsc -p tsconfig.build.json && cp src/estilos.css dist/estilos.css"
  },
  "peerDependencies": {
    "react": "^19.3.1",
    "react-dom": "^19.3.1",
    "next": "^16.5.1"
  },
  "dependencies": {
    "@suite/sync": "workspace:*",
    "@suite/ui": "workspace:*",
    "dexie": "^4.4.7",
    "xlsx": "^0.18.5"
  },
  "devDependencies": {
    "@suite/config": "workspace:*",
    "@types/node": "^26.6.11",
    "@types/react": "^19.3.3",
    "@types/react-dom": "^19.3.0",
    "eslint": "^9.39.0",
    "typescript": "~5.7"
  },
  "prettier": "@suite/config/prettier"
}
'''

ARCHIVOS[f"{PKG}/tsconfig.json"] = '''{
  "extends": "@suite/config/tsconfig/base.json",
  "compilerOptions": {
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "useDefineForClassFields": true,
    "jsx": "react-jsx",
    "module": "esnext",
    "moduleResolution": "bundler",
    "types": ["node"]
  },
  "include": ["src"]
}
'''

ARCHIVOS[f"{PKG}/tsconfig.build.json"] = '''{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "noEmit": false,
    "outDir": "dist",
    "declaration": true,
    "sourceMap": false,
    "rootDir": "src"
  },
  "include": [
    "src"
  ]
}
'''

ARCHIVOS[f"{PKG}/eslint.config.mjs"] = '''// ESLint 9 (flat) del módulo Control de Obra (F-D.4): mismo umbral que
// la app de la que nace (reactConfig de @suite/config, la variante
// next queda fuera por las reglas de react-compiler para las vistas
// legacy — paridad primero). La deuda `any` heredada viaja con sus
// archivos: en warning, visible, se paga gradualmente igual que en
// la app (129 contados allí; aquí solo lo que se movió).
import { reactConfig } from "@suite/config/eslint/react";

export default reactConfig({
  ignores: ["node_modules/**", "dist/**", "src/generated/**"],
  rules: {
    "@typescript-eslint/no-explicit-any": "warn",
    "@typescript-eslint/no-unused-vars": [
      "error",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
    ],
  },
});
'''

ARCHIVOS[f"{PKG}/README.md"] = '''# @suite/modulo-controlobra — Control de Obra como módulo montable (F-D.4)

El módulo del inversionista extraído de `apps/control-obra` siguiendo el
patrón PROBADO de `@suite/modulo-preconsnav` (F-D.3): **las 9 vistas**
(componentes cliente puros del port Next de F-D.2), el **andamiaje de
arranque** (novedades, auto-sync, registro del SW) y las **librerías de
dominio** (motor de certificaciones, importadores XLSX, catálogo que
aprende, changelog, formato) viven aquí; `apps/control-obra` queda en
**capas finas** (páginas + layout + API + Prisma) con sus URLs
históricas intactas, y `apps/plataforma` lo monta **bajo sesión de
plataforma** en `/obra`.

## Base de montaje (`rutaInterna`)

`NEXT_PUBLIC_OBRA_BASE` (horneada por `next.config` del huésped) prefija
todos los enlaces internos y la API de sincronización:

| Huésped | Valor | Efecto |
|---|---|---|
| `apps/control-obra` | `''` | URLs históricas, `/api/sync/*` en su origen |
| `apps/plataforma` | `'/obra'` | `/obra/obras/…`, API en `/obra/api/sync/*` |

La navegación ya pasaba por UN solo hook (`useNavegacion`, F-D.2), así
que el prefijo entra en un punto sin tocar las vistas. El service worker
solo lo registra la app raíz: montado, el PWA es decisión del huésped.

## Subpath `./servidor`

El **núcleo PURO** del servidor de sincronización (la lógica LWW de
push/pull de F-B.6: orden FK, idempotencia por `op_id`, soft-delete,
purga de líneas, límites del pull — todo contra la interfaz `RepoSync`)
viaja en el paquete. Así la app raíz (autoriza por **secreto de
servicio**, F-0.1) y el shell (autoriza por **sesión de plataforma**,
F-D.4) ejecutan las MISMAS reglas sobre sus propios clientes Prisma —
cero duplicación del contrato de red.

## Estilos

`./estilos.css`: entrada Tailwind AUTÓNOMA — `@import "tailwindcss"` +
`@source "../src"` (la detección automática de fuentes NO ve packages/*
desde el huésped: sin el @source las utilidades del módulo no se
generan — regresión de F-D.3 cazada en producción durante F-D.4). Los
tokens `@theme` (paleta azul constructiva/ámbar pineada a los valores
v3 de F-B.3) y los componentes glass. Las reglas de documento
(`html`/`body`) quedan en cada app.

## Verificación de esta extracción

Paridad de la app raíz: 124/124 unitarios (los de dominio apuntan ahora
al paquete), e2e de importación 1/1 contra build de producción, lint 0
errores, build verde. Shell: e2e nuevo de /obra (guard de sesión, alta
de obra por UI, API de sync 401 sin sesión / 200 con ella).
'''

print("[F-D.4] Escribiendo archivos del paquete y del shell…")
for ruta, contenido in ARCHIVOS.items():
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as f:
        f.write(contenido)
    print(f"  {ruta.replace(RAIZ + '/', '')}")

print("[F-D.4] Base del paquete lista.")
