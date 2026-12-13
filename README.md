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
- `packages/config` — ESLint 9, TypeScript estricto, Tailwind 4, Prettier (**disponible desde F-B.7**, con ESLint + TS estricto + Prettier; el preset de Tailwind llega en F-C)

## Arquitectura objetivo

Una plataforma Next.js 16 con conmutador de módulos, sesión Better Auth, una sola base Neon (un esquema PostgreSQL por módulo) y un único despliegue en Vercel con Node 26. La Estrategia C del plan avanza por fases verificables sin interrumpir la producción: monorepo → normalización → paquetes → unificación → flujos de datos → módulos cuarto y quinto.

## Documentación

- `docs/investigacion/` — informe final de la Fase 1 (viabilidad de la fusión)
- `docs/planificacion/` — plan de ejecución de la Fase 2 y sus adendas
- `docs/bitacora/` — registro de cada sección ejecutada (fuente de verdad del desarrollo)
- `docs/adr/` — decisiones de arquitectura
- `AGENTS.md` — directrices de trabajo y convenciones
- `CHANGELOG.md` — historial de versiones del monorepo

## Estado (2026-12-13)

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
- **F-B.2 cerrada del todo:** flip del proyecto Vercel `construc-hub` a
  Node 26.x con el token nuevo del orquestador y verificación end-to-end
  (redeploy de `main` bajo 26 READY y promovido). Los tres proyectos en
  26.x. Nota: la URL de producción es `construc-hub-nine.vercel.app`
  (la corta nunca fue de este proyecto).
- **F-B.3 cerrada:** Control de Obra en Tailwind 4.3.5 (`1688bf2`) con
  paridad visual v3 verificada — A/B de las 10 vistas con la misma data en
  navegador headless: geometría del DOM idéntica y diff de píxeles < 1% en
  todas (peor 0.888%); typecheck + 86/86 tests + CI verde 3/3 y producción
  sirviendo el CSS v4 con los pines de paridad. Confirmaciones visuales
  pendientes automatizadas en la sesión: badge de sync en producción y
  cliente de ficha de costo vivo (la homepage del repo App da 404, anotado
  para F-G).
- **F-B.4 cerrada:** Prisma 7.10.1 en ConstrucHub (`4447b02`) — generador
  `prisma-client`, `prisma.config.ts`, cliente con `@prisma/adapter-neon`
  (referencia PreconsNav), 38 modelos y 19 enums sin cambios, baseline
  `0_init` de migraciones y build de producción verificado bajo Prisma 7 +
  Node 26 (CI verde 3/3; `db push` exitoso contra la BD real).
- **F-B.5 cerrada:** el build de ConstrucHub ya no ejecuta `prisma db
  push` contra producción (`dbfc2d6` + `2e78dd2`) — el buildCommand es
  `npx prisma generate && npx prisma migrate deploy && next build`, el
  backfill «Última edición» es migración versionada y `_prisma_migrations`
  quedó bootstrapeada (logs verificados: baseline marcado + primer
  `migrate deploy` real + `No pending migrations` en el build final).
  Los cambios de esquema van ahora por migraciones versionadas.
- **Ficha de Costo Cuba:** valoración de incorporación en
  `docs/planificacion/Adenda-1-Ficha-de-Costo-Cuba.md` (fase F-G pendiente de
  aprobación del orquestador).
- **F-B.6 cerrada:** Control de Obra ya no ejecuta SQL crudo — las 8 tablas
  de Neon expresadas como esquema Prisma 7 (`fdc861a` + fix ESM `bfe0330`)
  con `rev`/`deleted` (LWW), FK en cascada, baseline `0_init` (verbatim del
  esquema real, con los índices únicos parciales sobre filas vivas y el
  índice de expresión que viven solo en SQL crudo) e idempotencia por
  `op_id` intacta. `/api/sync/push|pull` corren sobre Prisma 7 +
  `@prisma/adapter-neon` con el MISMO contrato de red (filas snake_case,
  ISO, números), el núcleo LWW extraído a módulo puro y probado: suite
  86 → 130 (paridad push/pull + superficie HTTP 503/401/405). Las
  funciones de Vercel quedan solo con push/pull (soporte en
  `src/servidor/sync/`), con imports ESM `.js` explícitos y el generador
  en `moduleFormat esm + importFileExtension js` (la salida por defecto
  importa `./internal/class.ts`, que no resuelve sin bundler — hallazgo
  del despliegue, documentado en la bitácora). CI verde 3/3, producción
  sirviendo con 401 fail-closed verificado desde internet. Pendiente la
  confirmación visual del badge de sync (madrugada en Cuba: sin tráfico
  de dispositivos aún).
- **F-B.7 cerrada:** configuración compartida de calidad en
  `packages/config` (@suite/config, `ae39c9f`) — ESLint 9 flat (variantes
  base/next/react), tsconfig base con TS estricto completo y Prettier
  compartido; las tres apps extienden el paquete. ConstrucHub estrena
  `typecheck` y sube a TS estricto completo (verificado en 0 errores);
  control-obra estrena lint con 16 arreglos mecánicos pagados y los 129
  `any` heredados como warnings visibles. La CI **bloquea por
  lint/typecheck en las tres apps** (run 48851510768, verde; los tres
  despliegues READY y producciones en HTTP 200).
- **F-B.8 cerrada — FASE B COMPLETA:** arnés de pruebas de la suite
  (`29e9e16` + `30ca61e`). Vitest en las tres apps — construchub estrena
  su PRIMERA suite: 49 tests del núcleo de autenticación (JWT/PIN, sesión
  SEC-05 con BD simulada, autorización de API routes). Playwright E2E de
  los tres flujos críticos contra builds de producción reales: sesión de
  ConstrucHub (4 specs), sync de PreconsNav (2) e importación de Control
  de Obra (1), con postgres efímero por job en CI para las apps con BD.
  Adapter Prisma condicional (Neon HTTPS en producción / TCP en local).
  CI verde 6/6: matriz de calidad completa (lint+typecheck+test+build
  3/3) + job e2e; 201 tests unitarios y 7 E2E en total.
- **F-C.1 cerrada — apertura de la FASE C:** `@suite/precons-datos`
  (`c9ae0a57`). Tipos y acceso de lectura a la jerarquía PRECONS III
  (2→3→4→5-7 dígitos, 16 847 renglones) con semántica de `versionBase` y
  tombstones; base de FD-3, FD-4 y FD-11. Tipos canónicos con los mismos
  nombres de campo de las tres representaciones existentes, reglas de
  códigos, `cargarBase` con validación estructural, consultas puras
  (porCodigo, hijosDe, buscarRenglones) y `difDesde`/`esDifValido` — la
  semántica de /api/sync en puro. 50 tests con los invariantes corriendo
  sobre la base real v39. `@suite/config` estrena la variante `eslint/ts`
  (paquetes TS sin framework). CI: cuarta entrada en la matriz de
  calidad. El run quedó bloqueado por minutos agotados de Actions —
  resuelto en la sesión 16: repo público → Actions gratis → re-run
  SUCCESS.
- **F-C.2 cerrada:** `@suite/sync` (`227195a7`). Motor de sincronización
  unificado con dos modos, agnóstico del almacenamiento y del transporte
  (puertos inyectables). Modo catálogo (diff-pull, patrón de PreconsNav):
  `verificarYAplicar` con la semántica exacta — cinco estados, nunca
  lanza, validación con esDifValido de precons-datos. Modo transaccional
  (cola LWW, patrón de Control de Obra): `pushCola` conserva todas las
  reglas de producción (trabadas, purga de muertas, lote 200, orden por
  jerarquía FK, resultados por opId, red caída → pending) y
  `fusionarCambios` decide el LWW puro por rev con tombstones. Más
  estado observable y disparadores automáticos con guards. 44 tests;
  turbo.json: test/typecheck dependen de ^build; CI con quinta entrada
  — 20/20 en los 5 miembros del workspace.
- En esta sesión el repo pasó a **PÚBLICO** (a petición del dueño, tras
  escaneo de secretos — limpio): GitHub Actions gratis de nuevo; la
  deuda de CI de F-C.1 saldada con re-run SUCCESS.
- **F-C.3 cerrada:** `@suite/ui` (`14b2b1e`). Tokens de diseño
  glass/neón (claro/oscuro) y componentes base compartidos — el ADN
  unificado de las tres apps: shadcn OKLCH de construchub, glass con
  lift de control-obra, superficies y brillo de vidrio de preconsnav.
  Tokens `--ui-*` con marca redefinible, clases `.ui-tarjeta/boton/
  insignia` + utilidades, React (peer ^19) envoltorio fino. 33 tests
  con contraste WCAG CALCULADO (oklch→luminancia: ≥7:1 texto, ≥4.5:1
  tonos y rellenos; alerta claro AA-grande documentado). CI: sexta
  entrada — 9/9 SUCCESS. Ninguna app consume aún el paquete (F-C.5).
- **F-C.4 cerrada:** `@suite/auth` (`c9effae`). Esqueleto de
  autenticación compartida: envoltorio de Better Auth (cliente
  servidor + tipos) listo para F-D.1, sin cablear a ninguna app. La
  fábrica fija las decisiones de plataforma (correo+contraseña,
  sesión de 7 días — paridad con el JWT actual de ConstrucHub —,
  campos `rol`/`activo`, secreto ≥32 sin fallback, cookie
  `plataforma.`) y F-D.1 la extiende por opciones (PIN de transición,
  2FA, orígenes de confianza). 14 tests SIN MOCKS con el adaptador de
  memoria (flujos completos + contrato) e invariante de compilación
  ($Infer propaga `rol`). CI: séptima entrada — 10/10 SUCCESS.
- **F-C.5 cerrada — M3 CERRADO** (`ba57c15` + fixes `eef8854`…`c3f6a2b`).
  El código duplicado que nació los paquetes se borró de las apps:
  preconsnav consume @suite/precons-datos (tipos + búsqueda) y
  @suite/sync (ciclo diff-pull por puerto Dexie); control-obra consume
  @suite/sync (orden borrado, engine sobre pushCola/decisionLWW/
  estado/auto con superficie pública intacta); las tres apps adoptan
  los tokens de @suite/ui con marcas de contraste ≥4.5:1 calculado
  (verificado dentro de los bundles). Paridad F-B.8: e2e 3/3 en CI con
  base sembrada (10/10 ×3 corridas), unitarios 22+130+49, turbo 28/28.
  Lección de despliegue: los dist/ de los paquetes son dependencias de
  BUILD — postinstall raíz vía turbo (CI/clones) + buildCommand de
  Vercel vía turbo (su cache salta los hooks de install). @suite/auth
  espera a F-D.1 por diseño.
- **F-D.1 cerrada:** identidad de plataforma (Better Auth + adaptador Prisma sobre la base de ConstrucHub, migración versionada) con PILA DUAL de sesión — PIN+JWT sigue vivo y el puente impone SEC-05 en la pila nueva; `/api/auth-plataforma` fail-closed; alta administrativa desde `/api/usuarios/[id]`; 2FA cableado.
- **F-D.2 cerrada:** Control de Obra corre en **Next.js 16** (App Router): 9 vistas intactas, router propio → rutas de archivo, `/api/sync` como route handlers con el contrato de red intacto.
- **F-D.3 cerrada:** `@suite/modulo-preconsnav` (módulo montable) + **apps/plataforma**, el shell de la suite, DESPLEGADO en producción (`construchub-plataforma.vercel.app`): PreconsNav montado bajo `/precons` con su base real, `/ingresar` + `/panel` con el conmutador de los tres módulos.
- **F-D.6 cerrada:** la suite vive en **un solo proyecto Neon** («construchub suite db», un esquema por módulo: `construchub`/`precons`/`controlobra`/`auth`) con un puente de 56 vistas actualizables en `public` — las 4 apps sirven desde ella sin cambios de código, volcados frescos con conteos 56/56 y ventana de corte sin pérdida; **el login del shell está encendido** (Better Auth lee la identidad compartida) y el port Next de Control de Obra quedó en producción por primera vez (fix del framework del proyecto Vercel). Restricción hasta F-D.5: ninguna migración nueva de construchub por `migrate deploy` contra la consolidada (el DDL sin calificar chocaría con las vistas de `public`).
- **F-D.4 CERRADA (sesión 22, PR #2):** Control de Obra **montado en el shell bajo sesión de plataforma** — `@suite/modulo-controlobra` (paquete montable con el núcleo LWW del servidor en `./servidor`), la app raíz en capas finas con sus URLs históricas, `/obra` con guard de sesión y su API de sync con autorización pila dual (sesión o secreto). Dos **fixes de producción** en la misma sesión: el **404 de `/precons`** reportado por el orquestador (catch-all requerido → opcional + e2e del índice) y la **regresión de estilos de F-D.3** (las utilidades Tailwind de los módulos no se generaban en ningún huésped desde la extracción; fix `@source` verificado contra el CSS desplegado de ambos dominios).
- **F-D.5/F-D.7 preparadas:** ConstrucHub relevado (1 SPA + 103 rutas API + 152 componentes MVVM) con diseño de montaje en 3 sesiones (@@schema → paquete montable → `/gestion` + cron); redirects de F-D.7 listos para activar tras M4.
- **F-D.5(a) CERRADA (sesión 23):** `@@schema("construchub")`/`@@schema("auth")` en el schema de apps/construchub (38 modelos de negocio + 19 enums + 5 de identidad) — el cliente consulta las **tablas físicas** de los esquemas consolidados y **las migraciones nuevas vuelven a poder viajar por `migrate deploy`** contra la consolidada (levantada la restricción de F-D.6); migración puente idempotente que reubica el replay en bases nuevas y es no-op contra la consolidada, ensayada en clúster PG 18 local en 4 escenarios (consolidada, base nueva, viaje de migración calificada, chequeo de deriva) + e2e reales 8/8·9/9·2/2. Tres **fixes de producción** en la misma sesión: el **bucle del diálogo de actualización** de `/precons` (el canal de versiones/SW ahora vive solo en el despliegue dueño; `VERSION_APP` desde `NEXT_PUBLIC_APP_VERSION` de cada huésped), el **404 de la ficha de renglón** (enlaces «Ver» con `rutaInterna`) y la **raíz que vuelca en `/precons`** (la portada es el panel; guard → `/ingresar`). **Siguiente:** F-D.5 (b) extracción del paquete montable.


---

*Orquestador: Reidel Alcantara Castellano · Agente de desarrollo: GLM 5.3 (z.ai)*
