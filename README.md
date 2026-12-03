# PreconsNav 🏗️

> **Navegador moderno del PRECONS III para presupuestistas de la construcción en Cuba.** Organiza la información actualizada del Sistema de Precios de Construcción y Montaje (PRECONS III, Resolución 173/2025 — MICONS) en la jerarquía clásica — Sobre Grupo → Grupo → Sub Grupo → Código/Descripción — para que el presupuestista no tenga que manejar los códigos del PRECONS manualmente.

**Estado:** `v0.7.0` — PWA funcional con **35 secciones del PRECONS III** (14.905 renglones) y rediseño premium (glassmorphism, contraste WCAG AA). Ver la [biblia del desarrollo](docs/Estado%20de%20Desarrollo.md).

## ¿Qué puede hacer hoy (v0.1.0)?

- 🔍 **Búsqueda instantánea offline** por código exacto, prefijo o texto de la descripción, con la ruta jerárquica en cada resultado.
- 📂 **Navegación jerárquica tipo PRECODI**: Sobre Grupo → Grupo → Sub Grupo → Renglón (4 paneles en escritorio, pasos con migas de pan en móvil).
- 🧾 **Ficha del renglón** con costos completos: C. Directo, MAT, MO, EQ, Sin MAT, unidad de medida y código copiable.
- 📴 **Offline-first real**: la base (14.905 renglones de las 35 secciones) se instala una vez en el dispositivo (IndexedDB) y la app funciona sin conexión.
- 📱 **PWA instalable** en móvil y escritorio (manifest + service worker).
- 🌙 Modo oscuro, pantalla de bienvenida animada, changelog dentro de la app y ajustes con estado de la base.

## Plataformas

| Plataforma | Tecnología | Estado |
|---|---|---|
| Web (PWA) | Next.js 16 (App Router) + Tailwind CSS 4 + Dexie (IndexedDB) | ✅ **v0.1.0 operativa** |
| Escritorio Windows | Tauri 2.0+ (WebView2, SQLite, auto-update) | Planificada (F3) |
| Mini App de Telegram | Telegram Mini Apps SDK sobre el mismo frontend | Planificada (F4) |

## Stack

- **Framework:** Next.js 16 (App Router, TypeScript estricto)
- **UI:** Tailwind CSS 4 (config en CSS) + componentes propios accesibles
- **Datos locales:** IndexedDB vía Dexie.js con seed empaquetado (`public/data/precons.json`)
- **Datos remotos (futuro):** Neon PostgreSQL + Prisma con sincronización por diffs versionados
- **Hosting:** Vercel (plan Hobby)
- **Tests:** Vitest (integridad de la base: prefijos, unicidad, sumas)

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
│   ├── app/                ← Rutas: /, /navegar, /buscar, /renglon/[codigo], /novedades, /ajustes
│   ├── components/         ← Bienvenida, navegador, buscador, ficha, barra superior…
│   └── lib/                ← Dominio: tipos, base Dexie, búsqueda, changelog, markdown
├── public/data/precons.json ← Seed de la base PRECONS III (todas las secciones publicadas)
├── herramientas/ingesta/    ← Parser por coordenadas (Python, vive en el repo)
├── tests/                  ← Tests de integridad (Vitest)
└── .github/workflows/      ← CI y deploy
```

## Desarrollo

```bash
npm install        # instalar dependencias
npm run dev        # servidor de desarrollo (http://localhost:3000)
npm test           # tests de integridad de la base
npm run typecheck  # TypeScript estricto
npm run build      # build de producción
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

## Descargas

Los instaladores de escritorio (Windows) se publican en el repo público: **[ReidelAlcantara/preconsnav-releases](https://github.com/ReidelAlcantara/preconsnav-releases)** (primera release llegará con la Fase 3).

## Autores

- **Reidel Alcantara Castellano** — orquestador del proyecto y dueño del producto ([@ReidelAlcantara](https://github.com/ReidelAlcantara))
- **GLM 5.3** (z.ai) — agente de desarrollo: toda la técnica y el código

## Licencia

MIT (ver `LICENSE` cuando se añada).

---

*Proyecto conjunto orquestado por Reidel Alcantara Castellano y desarrollado por GLM 5.3. Registro completo del proceso en [`docs/Estado de Desarrollo.md`](docs/Estado%20de%20Desarrollo.md).*
