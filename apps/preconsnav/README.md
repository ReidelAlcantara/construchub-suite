# PreconsNav 🏗️

> **Navegador moderno del PRECONS III para presupuestistas de la construcción en Cuba.** Organiza la información actualizada del Sistema de Precios de Construcción y Montaje (PRECONS III, Resolución 173/2025 — MICONS) en la jerarquía clásica — Sobre Grupo → Grupo → Sub Grupo → Código/Descripción — para que el presupuestista no tenga que manejar los códigos del PRECONS manualmente.

**Estado:** `v0.11.0` — PWA funcional con **39 secciones del PRECONS III** (16.847 renglones), **preliminares normativos** de cada sección, tema ultrapremium (glass + neón), **diálogo de actualización de la app** (web y escritorio), sincronización por diffs (F2), Mini App de Telegram (F4) y escritorio Windows con Tauri 2 (F3). Ver la [biblia del desarrollo](docs/Estado%20de%20Desarrollo.md).

## ¿Qué puede hacer hoy (v0.11.0)?

- 🔍 **Búsqueda instantánea offline** por código exacto, prefijo o texto de la descripción, con la ruta jerárquica en cada resultado.
- 📂 **Navegación jerárquica tipo PRECODI**: Sobre Grupo → Grupo → Sub Grupo → Renglón (4 paneles en escritorio, pasos con migas de pan en móvil).
- 🧾 **Ficha del renglón** con costos completos: C. Directo, MAT, MO, EQ, Sin MAT, unidad de medida y código copiable.
- 📜 **Preliminares de cada sección** (texto normativo del MICONS): campo de aplicación, conceptos considerados y forma de medición por capítulo, consultables sin salir del Navegador ni de la ficha.
- 📴 **Offline-first real**: la base (16.847 renglones de las 39 secciones) se instala una vez en el dispositivo (IndexedDB) y la app funciona sin conexión.
- 🔄 **Sincronización inteligente por diffs** (F2): cuando hay red, la app descarga SOLO lo que cambió de la base PRECONS (típico: cientos de KB por tanda), sin reinstalar nada.
- 🚀 **Diálogo de actualización de la app** (v0.11.0): cuando se publica una versión nueva, la app avisa con un diálogo de vidrio que muestra las novedades reales de esa versión; al presionar **Actualizar ahora** carga la nueva versión (en escritorio: descarga firmada con barra de progreso, instalación y reinicio). Verificación manual en Ajustes → "Buscar actualizaciones" (comprueba la base Y la app). Demo: `?probar-actualizacion` en la URL.
- 📱 **PWA instalable** en móvil y escritorio (manifest + service worker) y **Mini App de Telegram** (F4): dentro de Telegram, el tema y el botón "atrás" son nativos.
- 🖥️ **Escritorio Windows** (F3): instaladores NSIS `.exe` y `.msi` (Tauri 2, ~3 MB) con auto-actualización con el mismo diálogo moderno, publicados por CI en el repo de releases.
- 🌙 **Tema ultrapremium**: glassmorphism real (capa ambiental que el vidrio desenfoca), acentos neón, modo oscuro profundo y modo claro — con interruptor siempre visible.

## Plataformas

| Plataforma | Tecnología | Estado |
|---|---|---|
| Web (PWA) | Next.js 16 (App Router) + Tailwind CSS 4 + Dexie (IndexedDB) | ✅ **Operativa** ([preconsnav.vercel.app](https://preconsnav.vercel.app)) |
| Escritorio Windows | Tauri 2.0+ (WebView2, IndexedDB del WebView, auto-update con diálogo propio vía GitHub Releases) | ✅ **v0.11.0** — instaladores por CI |
| Mini App de Telegram | Telegram Mini Apps SDK sobre el mismo frontend | ✅ Lista — falta crear el bot en BotFather (orquestador) |

## Stack

- **Framework:** Next.js 16 (App Router, TypeScript estricto)
- **UI:** Tailwind CSS 4 (config en CSS) + componentes propios accesibles · tema glass/neón propio
- **Datos locales:** IndexedDB vía Dexie.js con seed empaquetado (`public/data/precons.json`)
- **Normativa:** Preliminares por sección empaquetados (`public/data/preliminares.json`)
- **Fuente de verdad / sync:** Neon PostgreSQL (us-east-1) + Prisma 7 (driver HTTP de Neon) con diffs versionados por `versionBase` (`/api/meta`, `/api/sync?desde=N`)
- **Escritorio:** Tauri 2 (NSIS + MSI, firma minisign del updater, `latest.json` en el repo de releases)
- **Hosting:** Vercel (plan Hobby)
- **Tests:** Vitest (integridad de la base + validador de diffs + paquete de preliminares)

## Estructura del repositorio

```
preconsnav/
├── AGENTS.md               ← Lineamientos de desarrollo del proyecto
├── CHANGELOG.md            ← Registro de versiones (renderizado en la app: pantalla Novedades)
├── docs/                   ← Toda la documentación de desarrollo
│   ├── Estado de Desarrollo.md  ← Biblia del proyecto (registro de cada sección)
│   ├── investigacion/           ← PRECODI, PRECONS III, contexto
│   ├── propuesta-tecnica/       ← Propuesta, ADRs, diagrama, PDF
│   ├── fuentes/                 ← Listados PDF oficiales (entrada de la ingesta)
│   │   ├── pdf/                 ← Subir aquí cada listado por sección (SECCION 01 … SECCION 20.pdf)
│   │   └── estado.json          ← Trazabilidad: conteos y sha256 por sección
│   └── flujos-trabajo/          ← Documentación de los GitHub Actions
├── src/                    ← Código de la app (App Router)
│   ├── app/                ← Rutas: /, /navegar, /buscar, /renglon?codigo=…, /novedades, /ajustes, /api/{meta,sync}
│   ├── components/         ← Bienvenida, navegador, buscador, ficha, barra superior, sincronizador, puente Telegram…
│   └── lib/                ← Dominio: tipos, base Dexie, búsqueda, sync por diffs, changelog, markdown
├── src-tauri/              ← Escritorio Windows (Tauri 2): envoltorio nativo + auto-updater
├── public/data/precons.json ← Seed de la base PRECONS III (todas las secciones publicadas)
├── public/data/preliminares.json ← Texto normativo preliminar por sección (MICONS)
├── prisma/schema.prisma    ← Fuente de verdad en Neon (esquema + versionBase por registro)
├── herramientas/ingesta/   ← Parser de listados (Python) + extractor de preliminares + seed Neon y build de escritorio (Node)
├── tests/                  ← Tests de integridad (Vitest)
└── .github/workflows/      ← CI, deploy Vercel y release de escritorio
```

## Desarrollo

```bash
npm install            # instalar dependencias (postinstall: prisma generate)
npm run dev            # servidor de desarrollo (http://localhost:3000)
npm test               # tests de integridad + validador de diffs
npm run typecheck      # TypeScript estricto
npm run lint           # ESLint
npm run build          # build web de producción (Vercel)
npm run build:desktop  # build estático para el escritorio (NEXT_OUTPUT=export)
npm run tauri build    # instaladores de escritorio (requiere Rust + SDK de Windows)
```

## Actualización de la base de datos PRECONS

Los listados oficiales (PDF por sección) viven en **`docs/fuentes/pdf/`** y se procesan con el
parser por coordenadas `herramientas/ingesta/parsear.py` (Python, incluido en el repo):

```bash
python3 herramientas/ingesta/parsear.py   # desde la raíz del repo
```

La herramienta descubre automáticamente todos los PDF de la carpeta, valida las invariantes
del dominio (jerarquía de prefijos, unicidad de códigos, sumas de costos) y regenera el seed
`public/data/precons.json`. La versión de la base es igual al número de secciones cargadas
(5 secciones → v5, 10 → v10); los dispositivos detectan el cambio de versión y se actualizan
solos. El detalle por sección (conteos y sha256) queda en `docs/fuentes/estado.json`.

Tras el commit del seed, la fuente de verdad en Neon se actualiza con el seed idempotente
(`DATABASE_URL` en `.env`, ver [ADR-005](docs/propuesta-tecnica/adr/ADR-005-sync-neon-prisma-7.md)):

```bash
node herramientas/ingesta/sembrar-neon.mjs   # idempotente: solo aplica diferencias
```

## Descargas

Los instaladores de escritorio (Windows, NSIS `.exe` y `.msi`) se publican en el repo público:
**[ReidelAlcantara/preconsnav-releases](https://github.com/ReidelAlcantara/preconsnav-releases)**,
con checksums SHA-256 y auto-actualización firmada. Los produce el flujo "Release Escritorio"
(manual o por tag `v*`), documentado en
[docs/flujos-trabajo/RELEASE-DESKTOP.md](docs/flujos-trabajo/RELEASE-DESKTOP.md).

## Autores

- **Reidel Alcantara Castellano** — orquestador del proyecto y dueño del producto ([@ReidelAlcantara](https://github.com/ReidelAlcantara))
- **GLM 5.3** (z.ai) — agente de desarrollo: toda la técnica y el código

## Licencia

MIT (ver `LICENSE` cuando se añada).

---

*Proyecto conjunto orquestado por Reidel Alcantara Castellano y desarrollado por GLM 5.3. Registro completo del proceso en [`docs/Estado de Desarrollo.md`](docs/Estado%20de%20Desarrollo.md).*
