# FASE 1 — INVESTIGACIÓN: VIABILIDAD TÉCNICA DE LA FUSIÓN

**Proyecto:** Fusión de ConstrucHub + PreconsNav + Control de Obra (ecosistema de apps para el nicho de la construcción, Cuba)
**Orquestador:** Reidel Alcantara Castellano · **Agente de desarrollo:** GLM 5.3 (z.ai)
**Fecha:** 2026-12-09 (actualizado con las respuestas del orquestador) · **Estado:** Fase 1 completada y decidida — pronta para Fase 2

> Este documento es el resultado de la Fase 1. Sobre él se construirá el plan detallado de la Fase 2 (planificación) y la guía de ejecución de la Fase 3 (desarrollo). Destinado a convertirse en `docs/investigacion/` del repositorio fusionado.

---

## 1. Resumen ejecutivo

**Conclusión: la fusión es técnicamente viable.** Las tres aplicaciones comparten el mismo sustrato (React 19 + TypeScript 5 + Tailwind + PWA + Neon PostgreSQL + Vercel), lo que permite consolidarlas en un **monorepo** y converger progresivamente hacia una **plataforma unificada** con módulos intercambiables, autenticación común y una sola base de datos consolidada.

Hallazgos clave:

1. **Compatibilidad alta pero no total.** ConstrucHub y PreconsNav son Next.js 16 (App Router); **Control de Obra es un SPA con Vite 6** + funciones serverless en `/api`. La unificación total exige portar Control de Obra a Next.js (9 vistas, dominio compacto: port factible y de esfuerzo medio).
2. **PreconsNav es la fuente de verdad del PRECONS III** (39 secciones, 16.847 renglones en Neon con sincronización por diffs). Es el proveedor natural de datos de precios para las otras dos.
3. **Solapamiento de dominio** entre el módulo inversionista de ConstrucHub (obras, objetos, contratos, certificaciones, cronogramas CPM, expedientes) y Control de Obra (obras, suplementos, certificaciones, techos por código RC). La fusión obliga a decidir cómo conviven: como módulos separados con intercambio de datos, o convergiendo en un solo dominio.
4. **Tres bases Neon separadas** (una por app, con `DATABASE_URL` propia en cada Vercel). La fusión permite consolidar en un solo proyecto/base con espacios de nombres por módulo.
5. **Solo ConstrucHub tiene autenticación** (PIN + bcrypt + JWT con 3 roles). PreconsNav es consulta pública y Control de Obra es de uso personal sin login. La plataforma unificada necesita una decisión de auth por módulo.
6. **Divergencia de versiones menor y gestionable:** Tailwind 4 vs 4 vs 3; Prisma 6 vs 7 vs SQL crudo; Bun vs npm. Todo tiene ruta de convergencia (Tailwind 4, Prisma 7 + adaptador Neon HTTP, pnpm).
7. Ya existe en la cuenta el repo `calcmat-cuba` (calculadora de materiales, Next.js 16 + PWA + Neon): la arquitectura debe dejarle su hueco como cuarto módulo desde el diseño inicial.

**Recomendación (sección 6):** monorepo (pnpm + Turborepo) que en su primera fase acoge a las tres apps tal cual están (cero riesgo de producción), para luego converger de forma escalonada hacia una plataforma unificada de módulos, tal como exige el plan de fases del orquestador.

---

## 2. Inventario técnico por aplicación

### 2.1 ConstrucHub — v1.44.0 (repo privado `ReidelAlcantara/ConstrucHub`)

**Qué es:** plataforma de gestión integral para el sector de la construcción turística en Cuba. PWA con arquitectura Clean Architecture + MVVM en capas (`domain`, `data`, `infrastructure`, `presentation`).

| Aspecto | Detalle |
|---|---|
| Framework | Next.js 16.1 (App Router), React 19, TypeScript 5 |
| Estilos | Tailwind CSS 4 + shadcn/ui (Radix UI completo) |
| Estado | Zustand (cliente) + TanStack Query (servidor) |
| Base de datos | Neon PostgreSQL + **Prisma 6** |
| Auth | PIN numérico + bcrypt + JWT en cookie httpOnly; sesiones revocables; rate-limiting por usuario/IP; 3 roles: DUEÑO / ADMINISTRADOR / USUARIO |
| Offline | PWA (manifest + service worker); **server-first** (los datos viven en Neon; sin Dexie) |
| Multiplataforma | Capacitor (`com.ada.construchub`) para APK; escritorio Tauri 2 en repo aparte (`ConstrucHub-Desktop`) |
| Extras | next-intl (i18n), framer-motion, Recharts, jsPDF + autotable, SheetJS, Tesseract.js (OCR), Cloudinary (fotos y adjuntos), jsPDF, z-ai-web-dev-sdk |
| Gestor | Bun (scripts `bun run`); sin lockfile commiteado |
| Vercel | Proyecto `construc-hub` (Node 24, nextjs), dominio `construc-hub-nine.vercel.app`; cron `/api/cron/alertas` diario 6:00; SSO protection activado |
| CI/CD | 1 workflow (`desktop-release.yml`); el deploy web es auto-deploy de Vercel por integración Git |

**Esquema Prisma (38 modelos, 19 enums)** — el dominio más rico de los tres:
- Identidad y aislamiento: `Usuario`, `Sesion`, `IntentoLogin`, `EjercicioContable` (aislamiento de datos por año), `Notificacion`, `NotificacionLeida`, `AppVersion`, `BloqueoObra`.
- Inversión: `Obra` (global, con `deletedAt` soft-delete y sello "última edición"), `ObjetoObra` (contratos, suplementos 1-4, cronograma, paros técnicos JSON, continuidad anual entre ejercicios), `FotoObra` (Cloudinary), `HabitacionFueraOrden`, `InformeEjecucionInversion` (snapshot desnormalizado), `CartaLimite` + `CartaLimiteItem`, `AreaEjecucion` + `AreaCantidad` (jerarquía autorreferenciada).
- Cronograma CPM: `ActividadCronograma`, `DependenciaActividad` (FS/SS/FF/SF + lag), `ImportacionCronograma` (auditoría Excel/imagen), `LineaBaseCronograma` (snapshots congelados).
- Almacén y facturación: `InventarioItem`, `ValeSalida` + `MaterialVale`, `OfertaComercial`, `FacturaComercial`, `FacturaServicio` (7 categorías: alimentación, alojamiento, TaxiCuba, Transcargo, EPROB, materiales, Escambray), `Movimiento`, `ConfiguracionItem` (listas desplegables globales).
- Presupuestos: `PresupuestoObra`, `ModeloPrecons3` (las 22 filas de la Res. 153/2025), `CertificacionObra` (con factor, pagada, fecha/mes de pago).
- Expediente (Decreto 327/2014): `ExpedienteObra` (1:1 con objeto), `DocumentoExpediente` (19 tipos, con resultado aprobatorio/negativo), `SolicitudOferta` (licitación a constructores), `RepresentanteDesignado`, `AnotacionLibroObra` (Res. 742/2000, folios).

**Puntos débiles detectados (a corregir en la fusión):** el `buildCommand` de Vercel ejecuta `prisma db push` + backfill SQL en cada build (patrón riesgoso en producción; debe sustituirse por `prisma migrate deploy`), no hay lockfile versionado, y conviven carpetas operacionales en la raíz del repo (`upload/`, `download/`, `tool-results/`). CI mínima (sin lint/typecheck/tests bloqueantes).

### 2.2 PreconsNav — v0.11.0 (repo privado `ReidelAlcantara/preconsnav`)

**Qué es:** navegador moderno del PRECONS III (Resolución 173/2025, MICONS) para presupuestistas. **Offline-first real**: la base se instala una vez en el dispositivo y la app funciona sin conexión; sincroniza por diffs cuando hay red.

| Aspecto | Detalle |
|---|---|
| Framework | Next.js 16.0 (App Router), React 19.2, TypeScript 5.9 estricto |
| Estilos | Tailwind CSS 4 (config en CSS) + componentes propios accesibles; tema glass/neón, modo claro/oscuro |
| Datos locales | IndexedDB vía Dexie.js; seed empaquetado (`public/data/precons.json`) |
| Fuente de verdad | Neon PostgreSQL (us-east-1) + **Prisma 7.10** con `@prisma/adapter-neon` (driver HTTP serverless) + `@neondatabase/serverless` |
| Sync | Por diffs versionados (`versionBase`): `GET /api/meta` y `GET /api/sync?desde=N`; tombstones con `activo=false` |
| Auth | Ninguna (consulta pública) |
| Multiplataforma | PWA + escritorio Windows (Tauri 2, repo de releases aparte) + Mini App de Telegram (SDK integrado; falta crear el bot) |
| Gestor | npm (package-lock.json) |
| Vercel | Proyecto `preconsnav` (Node 26, nextjs), dominio `preconsnav.vercel.app` |
| CI/CD | 3 workflows: `ci.yml` (lint/typecheck/tests/build), `deploy-vercel.yml`, `release-desktop.yml` |
| Docs | El estándar a replicar: `AGENTS.md` con convenciones (commits con autoría Reidel + coautoría GLM 5.3, Conventional Commits en español, SemVer), biblia `docs/Estado de Desarrollo.md`, ADRs, CHANGELOG enlazado en la app (pantalla Novedades) |

**Esquema Prisma (5 modelos):** `SobreGrupo` (2 dígitos) → `Grupo` (3) → `SubGrupo` (4) → `Renglon` (5-7; costos C. Directo / MAT / MO / EQ / peso, Decimal(12,4)) + `VersionBase` (registro de cada versión publicada con sha256). Todos con `versionBase` y `activo` para el diff-sync. Prisma 7 con el nuevo generador `prisma-client` (salida a `src/generated/prisma`) y `prisma.config.ts` — es la referencia interna para la convergencia de ConstrucHub.

**Datos de ingesta:** parser Python por coordenadas (`herramientas/ingesta/parsear.py`) que valida invariantes del dominio y regenera el seed; siembra idempotente a Neon (`sembrar-neon.mjs`).

### 2.3 Control de Obra — v1.0.0, esquema v4 2026-12-08 (repo privado `ReidelAlcantara/control-obra-cuba`)

**Qué es:** app **offline-first** de control de obra y certificaciones PRECONS III para el inversionista. El inversionista registra obras, importa el presupuesto de contrato y suplementos desde Excel PRECONS III, e importa certificaciones; la app descuenta saldos y alerta cuando el constructor excede los volúmenes contratados.

| Aspecto | Detalle |
|---|---|
| Framework | **Vite 6 + React 19.3 (SPA)**; TypeScript 5.7; router propio (`src/router.ts`) |
| Estilos | Tailwind CSS **3** + design system glass propio (splash, wizard 3 pasos) |
| Datos locales | IndexedDB vía Dexie 4; cola de sincronización que empuja/tira de Neon cuando hay red |
| Base de datos | Neon PostgreSQL con **SQL crudo** vía `@neondatabase/serverless` (sin Prisma); funciones serverless en `/api` (`api/sync/push.ts`, `api/sync/pull.ts`) |
| Sync | **LWW (Last-Write-Wins)** por `(id, rev)`; soft-delete con `deleted`; idempotencia por `op_id` (tabla `sync_log`); índices únicos parciales solo sobre filas vivas |
| Auth | Ninguna (uso personal del inversionista) |
| Offline | Total; importadores de Excel con fuzzy matching (sin posiciones fijas), múltiples listados por archivo, validación contra totales del propio archivo (±2%) |
| Extras | SheetJS (xlsx), PWA instalable |
| Gestor | npm y Bun (doble lockfile: `package-lock.json` + `bun.lock` — hygiene a resolver) |
| Vercel | Proyecto `control-obra-cuba` (Node 26, **framework vite**), dominio `control-obra-cuba.vercel.app`; rewrites `/api`; headers de caché para SW y assets; SSO protection activado |
| CI/CD | 2 workflows: `ci.yml`, `cd-deploy.yml` |

**Esquema SQL (8 tablas):** `obras` (constructor, contrato, montos CUP), `suplementos` (UNIQUE parcial vivo por obra+número), `partidas` (código RC/UO, `origen` JSONB, etapa/brigada/listado), `certificaciones` (con `analisis` JSONB — snapshot del análisis de excesos), `lineas_cert` (líneas de certificación con partida opcional), `conceptos_normativa` (conceptos 1-23 de la hoja resumen), `config_items` (catálogo global: constructores, objetos de obra, ubicaciones, inversionistas), `sync_log` (auditoría LWW).

**Vistas (9):** `Obras`, `ObraNueva`, `ObraDetalle`, `Importar` (wizard), `Configuracion`, `ReporteImprimible`, `Splash`, `TopBar`, `NovedadesDialog`. Superficie de port a Next.js acotada y de esfuerzo medio.

### 2.4 Matriz comparativa

| Aspecto | ConstrucHub | PreconsNav | Control de Obra |
|---|---|---|---|
| Framework | Next.js 16.1 | Next.js 16.0 | **Vite 6 (SPA)** |
| React / TS | 19.0 / 5.x | 19.2 / 5.9 | 19.3 / 5.7 |
| Estilos | Tailwind 4 + shadcn/ui | Tailwind 4 + propios | **Tailwind 3** + propios |
| ORM | Prisma 6 | Prisma 7 + adaptador Neon HTTP | **SQL crudo** (@neondatabase/serverless) |
| Offline | PWA server-first | Offline-first (Dexie + diff-sync) | Offline-first (Dexie + LWW) |
| Auth | PIN + JWT, 3 roles | Ninguna | Ninguna |
| Modelos/tablas | 38 modelos | 5 modelos | 8 tablas SQL |
| CI/CD | 1 workflow | 3 workflows | 2 workflows |
| Gestor | Bun (sin lockfile) | npm | npm + Bun (doble lockfile) |
| Node en Vercel | 24.x | 26.x | 26.x |
| Dominio actual | construc-hub-nine.vercel.app | preconsnav.vercel.app | control-obra-cuba.vercel.app |

---

## 3. Topología actual

| App | Repo GitHub (privado) | Proyecto Vercel | Dominio | Base Neon |
|---|---|---|---|---|
| ConstrucHub | `ReidelAlcantara/ConstrucHub` | `construc-hub` | construc-hub-nine.vercel.app | Propia (`DATABASE_URL` independiente) |
| PreconsNav | `ReidelAlcantara/preconsnav` | `preconsnav` | preconsnav.vercel.app | Propia, región us-east-1 |
| Control de Obra | `ReidelAlcantara/control-obra-cuba` | `control-obra-cuba` | control-obra-cuba.vercel.app | Propia (proyecto "control-obra-cuba") |

- Las tres están en producción con deploys recientes (nov-dic 2026) y los tres proyectos viven en el mismo equipo personal de Vercel.
- Cada app tiene su propia `DATABASE_URL`. **Verificado por API el 2026-12-09:** la cuenta opera 3 organizaciones (plan gratuito, 12 proyectos en total); las 4 apps usan 4 bases independientes — `ConstrucHub DB` (super-firefly-62181488, us-east-2, PG 18), `preconsnav` (muddy-tooth-58807043, us-east-1, PG 18), `control-obra-cuba` (cool-pine-22253831, us-west-2, PG 18, org propia «Inversionista») y `Calculo de Materiales DB` (dark-waterfall-57777098, us-east-2, PG 18). Región recomendada al consolidar: us-east-1.
- No hay dominios propios todavía (solo `*.vercel.app`).
- Repos satélite existentes: `ConstrucHub-Desktop` (Tauri), `preconsnav-releases` (instaladores), más `calcmat-cuba` + `calcmat-cuba-releases` y `dosifica-cuba` (ambos del nicho de cálculo de materiales).

---

## 4. Análisis de compatibilidad y riesgos de fusión

### 4.1 Puntos de compatibilidad positiva (a favor)

1. **React 19 en las tres** y TypeScript 5 en las tres: la capa de componentes y dominio es portable casi sin cambios.
2. Las tres son **PWA** con service worker; dos de tres ya son offline-first con Dexie (patrón común a replicar en ConstrucHub si se quiere).
3. Las tres usan **Neon PostgreSQL** y **Vercel** (mismo equipo): la consolidación de bases y deploys es natural.
4. PreconsNav ya usa **Prisma 7 + adaptador HTTP de Neon**, el objetivo de convergencia para las tres (sin pools TCP, ideal para serverless de Vercel).
5. PreconsNav aporta el **estándar de documentación** (AGENTS.md, biblia, ADRs, changelog enlazado en la app) que el orquestador pide para el repo fusionado; solo hay que generalizarlo.

### 4.2 Fricciones detectadas (a resolver en el plan)

| # | Fricción | Impacto | Ruta de resolución |
|---|---|---|---|
| 1 | Control de Obra es Vite SPA (no Next) | Medio | Port a App Router: sus 9 vistas son componentes cliente puros (sin SSR dependiente); el router propio se mapea a rutas de archivo; `/api` pasa a `app/api`. Esfuerzo medio, muy acotado. |
| 2 | Tailwind 3 en Control de Obra vs Tailwind 4 en las otras | Bajo-medio | Migración 3→4 asistida; su design system es CSS propio (poca exposición a utilidades renombradas). |
| 3 | Prisma 6 (ConstrucHub) / Prisma 7 (PreconsNav) / SQL crudo (Control de Obra) | Medio | Convergencia a Prisma 7 + `@prisma/adapter-neon`. PreconsNav sirve de referencia interna (ya hizo el salto). El SQL crudo de Control de Obra se expresa como esquema Prisma conservando columnas `rev/deleted` del LWW. |
| 4 | Solapamiento de dominio ConstrucHub ↔ Control de Obra (obras, certificaciones) | Alto (decisión, no técnica) | El orquestador definirá en Fase 2 los dataflows; el esquema consolidado puede convivir por espacios de nombres (prefijo/@@schema por módulo) o converger. No hace falta decidirlo hoy: el monorepo permite empezar sin fusionar dominios. |
| 5 | Motores de sincronización distintos (diff-pull vs LWW push/pull) | Medio | Unificar en un paquete compartido de sync con dos modos: catálogos (diff) y transaccionales (cola LWW). Ambos patrones ya están maduros en producción en cada app. |
| 6 | Gestores de paquetes divergentes (Bun / npm / doble lockfile) | Bajo | pnpm workspaces en el monorepo con un solo lockfile raíz. |
| 7 | `prisma db push` en el build de ConstrucHub | Riesgo en producción | Sustituir por `prisma migrate deploy` (o pre-deploy step) en el plan de la Fase 2. |
| 8 | Tres `DATABASE_URL` separadas | Medio | Consolidar a un proyecto/base Neon con nombres por módulo; migración de datos solo si el orquestador lo pide (los datos vivos de cada app pueden permanecer en su base original durante la transición). |
| 9 | Solo ConstrucHub tiene auth | Decisión de producto | Auth común de plataforma (modelo `Usuario` de ConstrucHub) con visibilidad por módulo; PreconsNav puede permanecer público. Pendiente del orquestador. |
| 10 | Node 24 vs 26 en Vercel | Bajo | Unificar a 26.x en el monorepo. |

---

## 5. Estrategias de fusión evaluadas

### Estrategia A — Monorepo multi-app (las tres apps siguen desplegándose por separado)

Monorepo (pnpm + Turborepo) con `apps/construchub`, `apps/preconsnav`, `apps/control-obra` y `packages/*` compartidos. Cada app conserva su proyecto Vercel (Vercel soporta monorepos con `Root Directory` por proyecto).

- **Pros:** riesgo mínimo (las apps no cambian por dentro), entrega rápida del primer hito, CI por app, se comparte código desde el día 1, cero downtime.
- **Contras:** siguen siendo 3 deploys y 3 dominios; la UX no se unifica; los dataflows entre apps siguen siendo APIs entre servicios.

### Estrategia B — App única unificada (fusión profunda directa)

Port inmediato de Control de Obra a Next.js, merge de rutas bajo una sola app, una base de datos, un auth, un dominio.

- **Pros:** máximo valor para el usuario final (una sola app, un solo login, intercambio de datos en caliente entre módulos); un solo proyecto Vercel (menos consumo en plan Hobby).
- **Contras:** es la opción de mayor riesgo en un solo salto: port Vite→Next + Tailwind 3→4 + SQL→Prisma + merge de dominios + consolidación de bases, todo a la vez. Rompe el principio del orquestador de avanzar "de forma escalonada y organizada, sin muchas tareas en una sola sección".

### Estrategia C — Progresiva: monorepo ahora, plataforma unificada al final (RECOMENDADA)

Empezar como A y converger a B en fases verificables: primero el monorepo con las tres apps intactas (producción intacta), luego paquetes compartidos, luego la unificación de shell + auth + base de datos, y por último los dataflows entre módulos. Cada escalón queda en producción y verificado antes de pasar al siguiente.

- **Pros:** cada fase es pequeña y auditable (como pide el orquestador); el riesgo de producción se controla con rewrites/dominios estables; el historial git se conserva; la 4ª app (cálculo de materiales) entra como módulo sin rediseño.
- **Contras:** la ruta total es más larga que B (pero cada tramo entrega valor real).

### Estrategia D — Integración sin fusión de código (APIs entre las 3 apps)

Descartada: no cumple el objetivo de "fusionar" y duplica infraestructura (no hay repos único, ni CI unificada, ni documentación central).

### Matriz de decisión

| Criterio | A | B | C |
|---|---|---|---|
| Riesgo de producción | Bajo | Alto | **Bajo→controlado** |
| Velocidad del primer hito | Alta | Baja | **Alta** |
| UX unificada final | No | Sí | **Sí** |
| Intercambio de datos entre apps | Por API | Nativo | **Nativo al final** |
| Espacio para la 4ª app | Sí | Sí | **Sí (módulo de primera clase)** |
| Ajuste al principio de fases escalonadas | Medio | No | **Sí** |

---

## 6. Recomendación: Estrategia C, con esta arquitectura objetivo

**Estado final propuesto:** una plataforma unificada (una app Next.js 16) organizada como suite de módulos para el sector de la construcción, con:

1. **Monorepo pnpm + Turborepo.** Un lockfile, caché de builds, filtros por paquete. (Alternativas: Nx o Bun workspaces — pregunta 6 de la sección 9.)
2. **Paquetes compartidos** (nacen en la transición y los reutilizan todas las apps):
   - `packages/precons-datos` — tipos y acceso al PRECONS III (fuente de verdad de PreconsNav).
   - `packages/sync` — motor de sincronización con dos modos: diff-pull (catálogos) y cola LWW (transaccionales).
   - `packages/ui` — tokens de diseño (tema glass/neón) y componentes base compartidos.
   - `packages/auth` — identidad y sesión (evolución del modelo `Usuario` de ConstrucHub).
   - `packages/config` — ESLint, TS, Tailwind 4 y convenciones comunes.
3. **Base de datos consolidada:** un proyecto Neon, una base, un esquema Prisma 7 con nombres por módulo (prefijo o `@@schema` PostgreSQL); migraciones con `prisma migrate` (nunca `db push` en build). Neon branching disponible para entornos de preview.
4. **Plataforma con conmutador de módulos** (shell): sesión común, y módulos: ConstrucHub (gestión), PreconsNav (consulta PRECONS), Control de Obra (certificaciones del inversionista), y el hueco reservado para el 4º módulo de cálculo de materiales.
5. **Un solo proyecto Vercel al final** (menos funciones/crons que tres), Node 26, dominios estables durante la transición mediante rewrites.
6. **Documentación centralizada** en `docs/` del monorepo: bitácora de desarrollo (sección por sección, como la biblia de PreconsNav), `AGENTS.md` en la raíz con las directrices, `README.md` y `CHANGELOG.md` siempre actualizados y con el changelog enlazado en la app, ADRs por decisión técnica. CI/CD: `ci.yml` (lint + typecheck + tests + build), deploy de Vercel, E2E (Playwright) sobre los flujos críticos, docs (link checker).

**Boceto de macro-fases para el plan de la Fase 2** (el plan definitivo se redactará en la Fase 2 con las respuestas del orquestador):

- **F-A. Esqueleto del monorepo** — crear repo, estructurar `apps/` + `packages/`, trasladar las tres apps tal cual (conservando historial git), CI unificada, primer deploy paralelo.
- **F-B. Normalización** — pnpm único, Node 26, Tailwind 4 en todas, Prisma 7 + adaptador Neon en todas (Control de Obra pasa de SQL crudo a Prisma conservando LWW), `prisma migrate deploy` en CI.
- **F-C. Paquetes compartidos** — extraer `precons-datos`, `sync`, `ui`, `auth`; las tres apps los consumen sin cambiar su comportamiento visible.
- **F-D. Unificación** — shell de plataforma, auth común, port de Control de Obra a Next.js, consolidación de base Neon y fusión de proyectos Vercel (con rewrites desde los dominios actuales).
- **F-E. Dataflows entre módulos** — según la especificación del orquestador (sección 9, pregunta 2).
- **F-F. Hueco del 4º módulo** — cálculo de materiales (`calcmat-cuba`, confirmado por el orquestador), integrado como módulo de primera clase.

---

## 7. Riesgos y mitigaciones

| Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|
| Ruptura de producción durante la transición | Baja | Alto | Estrategia C: cada app sigue desplegando desde el monorepo con su proyecto Vercel actual; dominios estables; rollback por proyecto; nada se apaga antes de verificar. |
| Port Vite→Next de Control de Obra | Media | Medio | Port por pantallas (9 vistas) con pruebas de paridad; su lógica de dominio (importadores, LWW) no cambia. |
| Prisma 6→7 en ConstrucHub (38 modelos) | Media | Medio | Migración mecánica con PreconsNav como referencia; migraciones versionadas; verificación con `prisma migrate diff`. |
| Colisión/ambigüedad de modelos "obra/certificación" entre apps | Media | Alto | Espacios de nombres por módulo durante la transición; decisión de convergencia de dominio solo en F-E con los dataflows especificados. |
| Consolidación de bases Neon (pérdida de datos) | Baja | Alto | Migraciones con respaldo previo (dump por base); datos vivos pueden permanecer en su base original hasta que el orquestador ordene consolidar. |
| Límites del plan Hobby de Vercel (funciones, crons) | Media | Medio | La fusión reduce el número de proyectos y funciones; verificar límites de crons en Fase 2. |
| Historial git al pasar a monorepo | Baja | Bajo | Importar con `git merge --allow-unrelated-histories` / `git filter-repo` conservando autorías; repos originales archivados, no borrados. |

---

## 8. Puntos débiles de higiene a corregir en la fusión (inventario)

1. ConstrucHub: `prisma db push` en el build de producción; sin lockfile commiteado; carpetas operacionales en la raíz del repo (`upload/`, `download/`, `tool-results/`); CI sin lint/typecheck/tests bloqueantes.
2. Control de Obra: doble lockfile (`package-lock.json` + `bun.lock`).
3. PreconsNav: el más ordenado de los tres (usar su estándar documental como base del monorepo); el bot de Telegram de la Mini App sigue pendiente de crear (compromiso del orquestador).

Todos se corrigen naturalmente en las macro-fases F-A/F-B del plan.

---

## 9. Preguntas abiertas para el orquestador (necesarias para la Fase 2)

1. **Topología Neon:** ¿cuántos proyectos Neon hay en la cuenta (1, 2 o 3)? ¿Región de cada uno? ¿Comparten proyecto por ramas o son proyectos separados? (Solo la topología desde el dashboard; nunca credenciales.)
2. **Dataflows entre apps:** ¿dónde actúa cada aplicación y qué información debe obtener cada una de las otras? (Hipótesis de trabajo que propongo corregir/confirmar: PreconsNav → las otras dos: precios y jerarquía PRECONS III oficiales para presupuestos, modelos PRECONS 3 y validación de importaciones; ConstrucHub → Control de Obra: estructura de obras/objetos/contratos/suplementos para no re-digitar; Control de Obra → ConstrucHub: estado de certificaciones, saldos y excesos para notificaciones del módulo inversionista; futura CalcMat → todas: normas de consumo + cantidades de obra para cálculo de materiales.)
3. **4ª app:** ¿la futura app de cálculo de materiales es el proyecto `calcmat-cuba` ya existente en la cuenta, o se desarrollará nueva?
4. **Dominio y rutas:** ¿se prevé un dominio propio (p. ej. del producto unificado)? ¿Preferencia por rutas (`/…` módulos en un dominio) o subdominios (uno por app)?
5. **Auth en la fusión:** ¿PreconsNav se mantiene como módulo de consulta pública sin login y Control de Obra pasa a vivir bajo la sesión de la plataforma?
6. **Herramientas del monorepo:** propongo pnpm + Turborepo. ¿Conforme, o prefieres Nx / Bun workspaces?
7. **Envoltorios multiplataforma:** ¿Tauri (escritorio), Telegram Mini App y Capacitor (APK) quedan fuera de esta fusión (repos aparte, como hoy) o quieres que el monorepo los acoja desde ya?

---

## 10. Conclusiones

La fusión es viable y la Estrategia C (monorepo progresivo hacia plataforma unificada) es la que mejor respeta el método de trabajo acordado: fases escalonadas, cada sección verificable, producción siempre viva, documentación y bitácora como fuente de verdad para el agente, y un repo organizado con AGENTS.md, README, CHANGELOG enlazado y CI/CD completos. El estado final —una suite de módulos para el sector de la construcción con una sola sesión, una sola base y un solo despliegue— deja el hueco de primera clase para la app de cálculo de materiales y cualquier módulo futuro.

---

## 11. Cierre de las preguntas abiertas (respuestas del orquestador, 2026-12-09)

1. **Neon:** verificado con el token por el agente (ver sección 3); el orquestador revoca el token a continuación.
2. **Dataflows:** tres ejemplos definidos por el orquestador (formalizados en la sección 12) y petición de más vínculos → se proponen nueve adicionales.
3. **4ª app:** es la misma `calcmat-cuba` ya existente.
4. **Dominio:** comprará un dominio .cu cuando la app esté lista; se proponen candidatas (sección 13). Mientras tanto, Vercel.
5. **Auth:** delegada al agente con miras a monetización → decidido: Better Auth.
6. **Herramientas:** delegada al agente → decidido: pnpm + Turborepo.
7. **Alcance:** nada más fuera de esta fusión, de momento.

## 12. Flujos de datos: FD-1 a FD-12 (los 3 del orquestador + 9 propuestos)

- **FD-1 · ConstrucHub → Control de Obra:** estructura de obras ya creadas (entidades `Obra`/`ObjetoObra`); en transición por paquete compartido o API interna, en plataforma unificada por lectura directa.
- **FD-2 · Control de Obra → ConstrucHub:** control presupuestario visible dentro de la obra. Ubicación decidida: pestaña «Presupuesto y Certificaciones» en el detalle de obra de ConstrucHub (contratado vs certificado, % de ejecución, saldos por código RC, alertas al 90 %, tope del concepto 17).
- **FD-3 · PreconsNav → Control de Obra:** validación de precios de presupuestos importados contra el renglón oficial (16 847 renglones); desviaciones marcadas como «precio modificado».
- **FD-4 · PreconsNav → ConstrucHub:** renglones oficiales rellenan `PresupuestoObra`/`ModeloPrecons3` sin digitar precios.
- **FD-5 · CalcMat → ConstrucHub:** lista de compra costeada alimenta `InventarioItem` y `ValeSalida` (planificación de compras).
- **FD-6 · CalcMat → ConstrucHub:** materiales requeridos por etapa junto al cronograma CPM.
- **FD-7 · ConstrucHub → Control de Obra:** taxonomía de etapas/brigadas del cronograma normaliza partidas y permite cruzar certificaciones contra lo planificado.
- **FD-8 · Todas ↔ Todas:** un catálogo global único (`ConfiguracionItem` + `config_items`) para constructores, objetos, ubicaciones e inversionistas.
- **FD-9 · Control de Obra → ConstrucHub:** alertas de exceso al centro de notificaciones (cron diario existente a las 6:00).
- **FD-10 · Todas → ConstrucHub:** bitácora unificada de obra (línea de tiempo + `AnotacionLibroObra`, Res. 742/2000).
- **FD-11 · PreconsNav → Control de Obra/ConstrucHub:** recálculo de presupuestos a precios de otra `VersionBase` (escenarios what-if para suplementos y reajustes).
- **FD-12 · Plataforma → Todas:** identidad única con roles y plan; el patrón premium de CalcMat (prueba 30 días) se generaliza para monetizar.

## 13. Decisiones adoptadas

- **4ª app:** `calcmat-cuba` confirmada como módulo de primera clase (fase F-F).
- **Auth:** **Better Auth** (v1.7) con adaptador de Prisma sobre Neon: datos de usuarios en la propia base, organizaciones/roles/2FA como complementos, listo para Stripe; desde sept-2025 el equipo de Better Auth mantiene Auth.js y recomienda Better Auth para proyectos nuevos. CalcMat migra de NextAuth (re-hash al primer inicio); ConstrucHub evoluciona de PIN+JWT a correo/contraseña/2FA; PreconsNav sigue pública.
- **Herramientas:** pnpm (un lockfile) + Turborepo; Node 26; TypeScript estricto; Tailwind 4; Prisma 7 + adaptador Neon HTTP; ESLint 9 + Prettier; Vitest + Playwright; GitHub Actions con Turbo; Vercel con directorio raíz por app; ramas de Neon por vista previa; commits convencionales en español y changelog enlazado en la app.
- **Dominio .cu:** registro directo ante CUBANIC/nic.cu (Res. 20/2022, CITMATEL/CITMA); el dominio solo apunta por DNS, el alojamiento sigue en Vercel. Candidatas: **construchub.cu** (recomendada), obracuba.cu, construcuba.cu, precons.cu. Disponibilidad a consultar con la herramienta de CUBANIC; los revendedores internacionales cuestan desde ~1 320 USD/año.

## 14. Hallazgos nuevos de esta sesión (2026-12-09)

- **Seguridad:** los endpoints `/api/sync/push` y `/api/sync/pull` de control-obra-cuba responden sin autenticación en producción; mitigar de inmediato con autorización de servicio y después con la sesión de la plataforma.
- **Tokens:** el token de Neon ya cumplió su función (revocar ya); rotar también el PAT de GitHub y el token de Vercel compartidos en texto plano.
- **Entregable formal de Fase 1:** `Fase-1-Informe-Final-Fusion.docx` (y su PDF), con las 14 tablas, el índice de campo y la verificación completa.

---

*Informe producido por GLM 5.3 (agente de desarrollo) para Reidel Alcantara Castellano (orquestador). Fase 1 cerrada y decidida el 2026-12-09; versión formal en `Fase-1-Informe-Final-Fusion.docx`. Próximo paso: Fase 2 (plan de ejecución detallado).*
