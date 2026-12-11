# ConstruHub Suite

**Suite unificada de aplicaciones para el sector de la construcción en Cuba** — monorepo de la fusión de ConstrucHub, PreconsNav y Control de Obra, con CalcMat Cuba como cuarto módulo y Ficha de Costo Cuba en valoración como quinto.

## Módulos

| Módulo | Qué hace | Origen | Fase de entrada |
|---|---|---|---|
| `apps/construchub` | Gestión integral de la inversión (obras, cronogramas CPM, almacén, facturación, expediente) | repo `ConstrucHub` | **F-A.3 ✓** (importada con historial, v1.44.0) |
| `apps/preconsnav` | Navegador del PRECONS III (Res. 173/2025 MICONS), 16 847 renglones, offline-first | repo `preconsnav` | **F-A.4 ✓** (importada con historial, v0.11.0) |
| `apps/control-obra` | Control de obra y certificaciones del inversionista, offline-first | repo `control-obra-cuba` | **F-A.5 ✓** (importada con historial, v1.4.1) |
| `apps/calcmat` | Cálculo de materiales | repo `calcmat-cuba` | F-F.1 |
| `apps/fichacosto` | Fichas de costos y gastos (Res. 148/2023 MFP) — *en valoración* | repo `Ficha-de-Costo-Cuba` | F-G.1 (propuesta) |
| `apps/plataforma` | Shell unificado: sesión común y conmutador de módulos | nuevo | F-D.3 |

## Paquetes compartidos (fase F-C)

- `packages/precons-datos` — tipos y acceso de lectura al PRECONS III
- `packages/sync` — motor de sincronización: diff-pull (catálogos) y cola LWW (transaccionales)
- `packages/ui` — tokens de diseño glass/neón y componentes base
- `packages/auth` — envoltorio de Better Auth sobre Prisma + Neon
- `packages/config` — ESLint 9, TypeScript estricto, Tailwind 4, Prettier

## Arquitectura objetivo

Una plataforma Next.js 16 con conmutador de módulos, sesión Better Auth, una sola base Neon (un esquema PostgreSQL por módulo) y un único despliegue en Vercel con Node 26. La Estrategia C del plan avanza por fases verificables sin interrumpir la producción: monorepo → normalización → paquetes → unificación → flujos de datos → módulos cuarto y quinto.

## Documentación

- `docs/investigacion/` — informe final de la Fase 1 (viabilidad de la fusión)
- `docs/planificacion/` — plan de ejecución de la Fase 2 y sus adendas
- `docs/bitacora/` — registro de cada sección ejecutada (fuente de verdad del desarrollo)
- `docs/adr/` — decisiones de arquitectura
- `AGENTS.md` — directrices de trabajo y convenciones
- `CHANGELOG.md` — historial de versiones del monorepo

## Estado (2026-12-11)

- **F-0.1 cerrada:** PR n.º 1 de control-obra-cuba fusionado (`ab22d30`), variables de
  sync configuradas en Vercel y endpoints verificados desde internet (401 sin
  credencial / 200 con credencial). Pendiente solo la confirmación visual del badge
  de sync por el orquestador.
- **F-0.4 cerrada:** PR n.º 1 de Ficha-de-Costo-Cuba fusionado (`2313eae`), variables
  `FICHA_SERVICE_SECRET`/`NEXT_PUBLIC_FICHA_SECRET` configuradas en Vercel y API
  verificada desde internet (401 sin credencial / 200 con credencial, con el bundle
  del cliente ya enviando la cabecera). Pendiente la confirmación visual del
  orquestador.
- **F-A.1 publicada:** repositorio creado y estructura base en `main` (`ada287a`).
- **F-A.2 publicada:** andamiaje pnpm + Turborepo verificado con caché (`042888f`).
- **F-A.3 cerrada:** ConstrucHub v1.44.0 importado con todo su historial (179 commits)
  a `apps/construchub` (`e4ac452` + `868307b`); `turbo run build` verde con caché.
- **F-A.4 cerrada:** PreconsNav v0.11.0 importado con todo su historial (32 commits)
  a `apps/preconsnav` (`f699935`); `turbo run build` del workspace completo 2/2
  exitosos, con caché en la reejecución.
- **F-A.5 cerrada:** Control de Obra v1.4.1 importado con todo su historial (21
  commits) a `apps/control-obra` (`e22e4ed` + `6c79b5a`); doble lockfile resuelto y
  suite del módulo 86/86 en verde.
- **F-A.6 cerrada:** los tres proyectos Vercel (`construc-hub`, `preconsnav`,
  `control-obra-cuba`) repunteros a este monorepo (Root Directory `apps/<app>`);
  producción sirve desde `main` (READY + HTTP 200; `/api/sync/pull` fail-closed
  401). Repos originales intactos como rollback.
- **F-0.3 cerrada:** volcados con SHA-256 de las 4 bases del plan más la base de
  ficha de costo, con restauración de prueba 5/5 (entregados al orquestador; no
  viven en el repo).
- **F-A.7 cerrada:** CI unificada (`ci.yml`) con matriz por app y filtros Turbo;
  primera ejecución verde 3/3 (`844c0a3`, run 48704679716). **Fase A completa.**
- **F-B.1 cerrada:** pnpm único y lockfile raíz — cierre sin cambios de código:
  un solo `pnpm-lock.yaml` (importers: raíz + 3 apps), `packageManager
  pnpm@12.28.0` pineado en raíz y apps; el lockfile de `desktop/` es del
  subproyecto Tauri, fuera del workspace.
- **F-B.2 (repo) ejecutada:** `engines.node >=26.0.0` en la raíz y las tres
  apps (`e550b99`); CI verde 3/3 y los tres despliegues verificados tras el
  push (BD de ConstrucHub despertada antes para evitar la P1001). **Pendiente
  del orquestador:** subir el proyecto Vercel `construc-hub` de Node 24.x a
  26.x (dashboard o token nuevo; el actual fue rotado).
- **F-B.3 cerrada:** Control de Obra en Tailwind 4.3.5 (`1688bf2`) con
  paridad visual v3 verificada — A/B de las 10 vistas con la misma data en
  navegador headless: geometría del DOM idéntica y diff de píxeles < 1% en
  todas (peor 0.888%); typecheck + 86/86 tests + CI verde 3/3 y producción
  sirviendo el CSS v4 con los pines de paridad. Confirmaciones visuales
  pendientes automatizadas en la sesión: badge de sync en producción y
  cliente de ficha de costo vivo (la homepage del repo App da 404, anotado
  para F-G).
- **Ficha de Costo Cuba:** valoración de incorporación en
  `docs/planificacion/Adenda-1-Ficha-de-Costo-Cuba.md` (fase F-G pendiente de
  aprobación del orquestador).
- **Siguiente:** F-B.4 (normalización de la pila); el flip de Vercel
  (construc-hub 24.x→26.x) puede hacerse en paralelo.

---

*Orquestador: Reidel Alcantara Castellano · Agente de desarrollo: GLM 5.3 (z.ai)*
