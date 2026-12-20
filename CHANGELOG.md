# Changelog

Todas las versiones notables del monorepo se documentan aquí. El formato se basa en
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el versionado en
[SemVer](https://semver.org/lang/es/). Cada app conserva además su propio versionado
interno en `apps/<app>`.

## [0.33.3] — 2026-12-20 · Wizard de primer uso: botones dentro del contenedor (construchub 1.44.6, plataforma 0.6.3)

### Corregido (suite · sesión 39)
- **El botón «Siguiente» del wizard de primer uso se desbordaba del contenedor del diálogo** (reporte del orquestador): la fila de acciones del paso final —puntos de progreso + «Atrás» + «Ver novedades» + «Explorar la app»— no cabía en el ancho del diálogo y el botón de la derecha se salía **~151 px** (verificado a 360 px de viewport). La fila no tenía `flex-wrap`, así que en pantallas estrechas los tres botones + los puntos competían en una sola línea.
- **Fix** (`onboarding.tsx`): `flex-wrap` en la fila de acciones y en el grupo de botones (`justify-end`) — en móvil los botones envuelven en líneas y viven siempre dentro del diálogo; en escritorio la fila única se conserva.
- **E2E de regresión** (`wizard-primer-uso.spec.ts`): mide los TRES pasos del wizard en 6 anchos de viewport (360→768) — cada botón (Siguiente, Atrás, Ver novedades, Explorar la app) debe quedar dentro del rect del diálogo (tolerancia 1 px). Un solo login: el wizard se reabre en el paso 1 tras reload porque el flag de «ya visto» solo se marca al cerrarlo.
- **Verificado sin cambios:** los demás «Siguiente» del módulo (importación inteligente, visor de adjuntos, continuidad) usan otros contenedores sin el defecto.
- **Versiones:** construchub 1.44.6 · plataforma 0.6.3 · monorepo 0.33.3.

## [0.33.2] — 2026-12-18 · Icono de la plataforma: variantes opacas para iOS y Android (plataforma 0.6.2)

### Corregido (suite · sesión 38)
- **El icono no se observaba correctamente al instalar/añadir a pantalla de inicio** (reporte del orquestador): los PNG servidos eran el diseño redondeado con **esquinas transparentes**, válido para pestaña y escritorio, pero roto para las dos plataformas que el shell declara — **iOS** (el apple-touch-icon era `icon-192.png`; iOS no respeta la transparencia y pinta las esquinas de **negro**) y **Android** (`icon-512.png` con `purpose: "any maskable"`: el launcher recorta con máscara circular y las esquinas transparentes dejaban ver el fondo → icono partido).
- **Variantes nuevas generadas desde `icon.svg`** (mismo diseño, render distinto): `apple-touch-icon.png` (180×180, opaco full-bleed — iOS aplica su propio redondeo) y `maskable-icon.png` (512×512, opaco full-bleed con el glyph dentro de la zona de seguridad del círculo del 80 %). El manifest declara el maskable **dedicado** (`purpose: "maskable"`, ya no `"any maskable"` en el 512) y el layout usa el apple-touch opaco. Los `icon-192/512.png` conservan sus esquinas redondeadas para `purpose: "any"` (pestaña, escritorio, splash de instalación).
- **E2E reforzado** (`logo-gestion.spec.ts`): el apple-touch-icon declarado es la variante opaca; el manifest separa `any` (svg/192/512) de `maskable` (dedicado); y las 8 rutas de iconos del host responden 200.
- **Verificado y sin cambios:** el icono de pestaña (`<link rel=icon>`: svg/192/512 + favicon.ico), el logo del panel/acceso (monograma CSS) y el isotipo del módulo en `/gestion` (sesión 37).
- **Versiones:** plataforma 0.6.2 · monorepo 0.33.2.

## [0.33.1] — 2026-12-18 · Verificación del logo: el isotipo de ConstrucHub reparado dentro de la suite + favicon.ico del shell (plataforma 0.6.1)

### Corregido (suite · sesión 37)
- **El logo del módulo ConstrucHub estaba roto montado en el shell** (hallazgo de la verificación del logo): el `Logo` del paquete pedía `/icons/icon-192.png` — una ruta de host que sirven el despliegue legacy y la app de escritorio, pero el shell NO. Dentro de `/gestion`, el splash de arranque y el header del dashboard quedaban con la imagen rota (404 silencioso en cada visita de producción, visible en los logs de cada corrida e2e). El isotipo ahora pasa por `rutaInterna` (patrón de assets de F-D.3, mismo precedente que los datos de PreconsNav): el shell lo sirve bajo `/gestion/icons/icon-192.png` y los otros hosts quedan igual que antes (`/icons/*`).
- **Favicon clásico del shell** (`/favicon.ico` respondía 404): generado desde `icon.svg` con resoluciones 16/32/48 — los navegadores que piden la ruta raíz dejan de obtener el 404.
- **Verificado y OK (sin cambios)**: el logo del panel y del acceso (`pf-monograma` CSS «CH»), los iconos PWA del shell (PNGs 192/512/32 válidos y fieles al SVG — paleta nocturna con arco violeta y acento cian), el manifest y el precache del SW.
- **E2E nuevo** (`logo-gestion.spec.ts`): el isotipo responde 200 en `/gestion` y ningún `<img>` queda roto; los iconos raíz del shell (PWA + favicon.ico + manifest) responden 200.
- **Versiones:** construchub 1.44.5 (versions.ts ×2) · plataforma 0.6.1 · monorepo 0.33.1.

## [0.33.0] — 2026-12-18 · Botón «Volver al panel de la suite» en los tres módulos (plataforma 0.6.0)

### Añadido (suite · sesión 36)
- **El retorno al panel, en cada módulo:** los tres módulos montados en el shell ganan un botón que regresa al panel principal de la suite (el conmutador) en un clic, con la sesión de plataforma intacta — antes el usuario solo podía volver con el botón del navegador, perdiendo la sesión mental de «estoy en una suite». El botón existe **solo montado en el shell** (la base de montaje `BASE_RUTAS` de cada módulo es vacía en sus despliegues propios): las apps raíz, sus diálogos de novedades y la app de escritorio no cambian en absoluto.
  - **PreconsNav (0.12.0):** botón «Panel» (🎛️) en la barra superior, junto al interruptor de tema — en móvil solo el icono. No aparece en la bienvenida (la barra se oculta ahí).
  - **Control de Obra (1.7.0):** insignia «Panel» de cristal en la TopBar, junto al chip de la versión — marcada `.no-print` para que no salga en el reporte imprimible; en móvil solo el icono.
  - **ConstrucHub (1.44.4):** botón fantasma con icono de panel (LayoutGrid) en el header del dashboard, junto a las novedades.
  - Los tres comparten el **nombre accesible uniforme** «Volver al panel de la suite» (aria-label): un mismo e2e (`volver-panel.spec.ts`) cubre el flujo completo en los tres módulos — botón visible, clic y llegada a /panel con la sesión viva.
- **Versiones:** preconsnav 0.12.0 · control-obra 1.7.0 (paquete 0.3.0) · construchub 1.44.4 · plataforma 0.6.0. Changelogs de cada app actualizados (CHANGELOG.md de preconsnav, changelog.ts de control-obra, versions.ts ×2 de construchub) y `public/version.json` de preconsnav regenerado (el vigía de actualizaciones lo nota al volver a la app).

## [0.32.2] — 2026-12-18 · Dueño único de migraciones: el esquema viaja con el shell, no con el legacy (construchub 1.44.3)

### Corregido (plataforma · shell)
- **Corregido (hallazgo 3 — el dueño del esquema repartido):** las migraciones de la base consolidada viajaban en el build del despliegue legacy (`construc-hub` ejecutaba `prisma migrate deploy` contra la base consolidada) mientras el código que consume el esquema vive en el shell — un cambio correcto podía quedar «verde» en CI y aun así desalinear el otro despliegue durante la ventana entre despliegues (y a la inversa: el hotfix del 16-12 demostró que una app puede necesitar migrar la base que otra consume). Ahora `apps/plataforma/prisma/migrations` es el **dueño único del esquema consolidado**:
  - El histórico completo viaja al shell: las **nueve migraciones históricas de gestión** se copian **byte-exactas** (checksums del ledger de producción verificados — la de fd12 con sus BYTES ORIGINALES del PR #15, el archivo se había editado tras aplicarse y el ledger quedó con el checksum del original; el archivo del legacy también se revierte a esos bytes) + el **baseline del inversionista** (`20261213000000_controlobra`) reescrito **idempotente y calificado** al esquema `controlobra` (la topología física de producción: `CREATE … IF NOT EXISTS` y FK inline — contra producción es un no-op verificable; los baselines redundantes `0_init_auth` y el espejo fd12 del shell se retiran: su trabajo ya lo hace el histórico en el replay).
  - Nueva migración `20261218120000_vistas_puente_topologia`: el replay de bases nuevas crea las **13 vistas puente de public** que el cliente del shell lee sin calificar (5 de identidad sobre auth, 8 de obra sobre controlobra) con las definiciones exactas extraídas de producción — la CI y el E2E reproducen por fin la topología real (la lección del incidente del 16-12: bases nuevas sin vistas eran ciegas al riesgo P2022).
  - **Build del shell (`scripts/build-produccion.mjs`, llamado por `vercel.json` — el límite de 256 caracteres de `buildCommand` obligó a mover el pipeline inline a un script del repo tras el primer deploy fallido por validación)**: su build de **producción** corre `npx prisma migrate deploy` **guardado por `VERCEL_ENV=production`** — los despliegues de preview jamás vuelven a migrar la base, la **causa raíz del accidente de fd12** (un deploy de preview aplicó una migración a producción: las env vars comparten la misma `DATABASE_URL` en preview y producción). El legacy deja de migrar: su `vercel.json` queda en `prisma generate + next build`.
  - **Verificación contra producción (rama de ensayo de Neon):** con una llave de Neon válida se creó una **rama hija de la base de producción** (copia exacta por copy-on-write — producción intacta) y se ensayó allí: (1) `migrate deploy` del shell sobre la copia = **no-op verificable** (el ledger 9→11: solo el baseline resuelto y la nueva de vistas; tablas intactas, 56 vistas intactas); (2) replay completo sobre la copia vaciada = **la topología exacta de producción** (esquemas físicos, 8 tablas de controlobra, 5 de auth, 13 vistas, columnas FD-12 visibles por la vista); (3) **write-through**: INSERT/UPDATE/DELETE por las vistas (como el seed del E2E y el sync de obra), defaults del plan estampados, índice único parcial del soft-delete LWW activo. Replay idéntico contra postgres efímero local; build del shell con el buildCommand nuevo en verde y `verificar-build-dinamico` OK.

### Corregido (módulo de gestión · 1.44.3 · coherencia)
- **Añadido (diálogo de novedades):** la entrada 1.44.3 en `versions.ts` (paquete y copia del escritorio, sincronizadas): `VERSION_ACTUAL` y `/gestion/api/version` coinciden con el `package.json` registrado por el postbuild.

### Notas
- El e2e local del sandbox no corrió (Chromium de Playwright irrecuperable en el kernel del sandbox): la CI de GitHub lo ejecuta con `--with-deps` en cada PR — es su trabajo, no una omisión.
- Los tokens de las plataformas nunca se registran; la rama de ensayo de Neon se borra al cerrar la sesión.

## [0.32.1] — 2026-12-18 · Vistas puente refrescables: la recreación automática del hallazgo 2 (construchub 1.44.2)

### Corregido (construchub · app 1.44.2)
- **Corregido (hallazgo 2 — las vistas puente congeladas):** nueva migración `20261218000000_vistas_puente_refrescables` instala `public.refrescar_vistas_puente()` y la ejecuta una vez: recrea cada vista de paso de public como `SELECT *` sobre su tabla física — con TODAS las columnas de hoy — bajo **guardas estrictas** (la vista debe llamarse como una tabla física de auth/controlobra/construchub/precons, su definición debe ser de paso pura — sin WHERE/JOIN/GROUP/DISTINCT/UNION/LIMIT/ORDER/HAVING, apuntando exactamente a esa tabla — y cada columna de la vista debe existir en la física; los joins y las filtradas quedan intactos), con **tolerancia por vista** (una vista incompatible se salta con aviso, la migración jamás revienta) y **no-op en bases nuevas** (CI/E2E sin vistas, igual que el hotfix 0.29.1). Queda instalado el **contrato**: toda migración futura que añada columnas a una tabla física termina llamando `SELECT public.refrescar_vistas_puente();` — la recreación pasa de memoria humana (el olvido que rompió el login del dueño el 16-12) a parte del propio flujo.
- **Verificado localmente** contra un postgres efímero con la topología de producción simulada: replay completo del histórico + vista «congelada» del incidente (todas las columnas en orden menos las FD-12) → refrescada a las 15 físicas; passthrough fresca intacta; vistas con JOIN y con WHERE intactas (guardas); idempotente; lectura por la vista de las columnas FD-12 (el escenario P2022, cerrado).

### Corregido (módulo de gestión · 1.44.2 · coherencia de la sesión 33)
- **Añadido (diálogo de novedades):** las entradas 1.44.1 (el alta estampa el plan — hallazgo 5) y 1.44.2 (vistas puente refrescables — hallazgo 2) en `versions.ts` (paquete y copia del escritorio, sincronizadas): el diálogo «de versión X a Y» y `/gestion/api/version` vuelven a coincidir con el `package.json` registrado por el postbuild.

## [0.32.0] — 2026-12-18 · Endurecimiento de la integración: los hallazgos priorizados del informe, ejecutados (plataforma 0.5.0)

### Corregido (plataforma · app 0.5.0)
- **Corregido (hallazgo 1 — la ruta del plan estaba muerta):** `/panel/api/plan` (FD-12) consultaba la sesión con `new Headers()` vacíos — cabeceras que jamás traen la cookie de plataforma — y respondía **401 siempre**: ruta muerta, FD-12 sin consumidor. Ahora la ruta recibe las **cabeceras reales de la petición** (el contrato de `sesionActual()`), y adopta el perímetro completo del resto de rutas FD: fail-closed sin secreto (503) y bandera FD-12 (revertida → 404).
- **Añadido (el consumidor del plan):** el panel gana la tarjeta **«Tu suscripción»** — el estado del plan (prueba de 30 días con cuenta atrás en runtime, activa o vencida por cálculo) y el rol del usuario por módulo (Administrador/Editor/Lector) — consumiendo la ruta reparada. Si el flujo está revertido o la petición falla, la tarjeta desaparece sin error visible. **FD-12 deja de carecer de consumidor.**
- **Añadido (hallazgo 6 — health declarado e inexistente):** `/gestion/api/health` responde `{ok, estado, servicio, timestamp}` sin tocar la base (el patrón de `/gestion/api/version`, PERF-07) — el middleware la declaraba pública desde el porte de F-D.7 pero la ruta no existía: 404 para cualquier healthcheck.
- **Verificado:** 4 tests nuevos de la ruta (`plan-ruta.test.ts`: cabeceras reales → 200 con plan y roles, sin cookie → 401 fail-closed, usuario desaparecido → 404, FD-12 revertida → 404) — **18/18** en el shell.

### Corregido (Control de Obra · módulo 0.2.1)
- **Corregido (hallazgo 4 — FD-3b sin bandera propia):** el botón «Comparar mano de obra» de la pestaña Partidas quedaba visible con FD-3 revertido (consume la misma ruta y el mismo lote oficial de FD-3) y la comparativa degradaba en silencio. Ahora se gatea con `fdHabilitado('FD-3')`, igual que su vecino «Validar precios oficiales»; el wizard de importación ya estaba cubierto desde la sesión 30.

### Corregido (construchub · app 1.44.1)
- **Corregido (hallazgo 5 — el alta estampa el plan):** `darCredencialesPlataforma` escribe `plan='PRUEBA_30'` y `planPruebaDesde=ahora` de forma **explícita** al dar de alta la identidad de plataforma — el contrato del registro ya no depende del default de la columna (la prueba de 30 días corre desde el alta). Test del alta ampliado — **72/72**.

- **Verificado (suite):** shell 18/18 · construchub 72/72 · control-obra 147/147 · typecheck de las tres apps sin errores · build de producción del shell en verde (ninguna ruta con guard prerenderizada). Sin migraciones, sin cambios de esquema, sin nuevas dependencias.

## [0.31.0] — 2026-12-17 · Revisión de lo certificado: las actividades sin contrato, visibles y consolidadas (Control de Obra 1.6.0)

### Corregido (Control de Obra · módulo 0.2.0 · app 1.6.0)
- **Corregido (actividades sin contrato sin revisar):** reporte del propietario: al importar una certificación las estadísticas de contratadas/excedidas/no presupuestadas salían bien, pero **después no había forma de revisar las no contratadas** — solo un número en el MiniStat (las excedidas sí tenían desglose). Los datos siempre estuvieron guardados (líneas con `partidaId=null` + resumen congelado `noEncontradas`); faltaba la vista. Ahora la pestaña Certificaciones ofrece el **desglose completo de cada certificación**: actividades contratadas (con restante del techo), excedidas (con acumulado y exceso), **sin contrato** (ámbito abierto por defecto, con guía de qué hacer: suplemento o corrección) y suministros — cada grupo en tabla con cantidades, precios e importes, y el botón «Ver detalle completo» resume los conteos antes de abrir.
- **Añadido (consolidado de obra):** tarjeta arriba de la pestaña con **todas las actividades certificadas sin contrato de la obra**: código, cantidad total acumulada, precio, importe y en qué certificaciones apareció cada una, ordenadas por mayor valor — el mayor riesgo primero.
- **Añadido (dominio puro `desglose-cert.ts`):** `clasificarLineasCert` y `consolidarNoContratadas` (exportadas en la superficie del módulo). La unidad de control es la **actividad** (código RC, igual que el motor: techo = contrato+suplementos del código; acumulado = todas las certs): las filas del Excel del mismo código se agrupan para que los conteos coincidan con el análisis congelado y el exceso nunca se cuente doble; el desglose señala además cuándo el exceso empezó en certificaciones anteriores.
- **Añadido (exportación):** el Excel de la obra gana la hoja **«No contratadas»** con el consolidado (autofiltro y formato monetario; la hoja solo se crea si la obra tiene el problema — informes de obras sanas quedan idénticos a hoy). Firmas de `construirWorkbook`/`exportarObraExcel` retrocompatibles (`lineas` opcional).
- **Añadido (wizard de importación):** el paso 3 muestra las no presupuestadas en **tabla completa** (código, descripción, cantidad, importe) con el valor total sin contrato destacado y la indicación de dónde revisarlas después; la pantalla de éxito avisa también de las actividades sin contrato (hasta ahora solo avisaba de excesos).
- **Verificado:** 9 tests nuevos (7 de dominio en `desglose-cert.test.ts` — agrupación por actividad, exceso acotado a lo certificado ahora, techo contrato+suplemento, consolidado con certs de aparición; 2 de exportación en `alertas-export.test.ts` — hoja omitida sin problema, consolidado con TOTAL). Suite completa en verde: **396 tests**, typecheck del monorepo y builds de producción de control-obra y plataforma. APP_VERSION 1.5.0 → **1.6.0** (diálogo de novedades).

## [0.30.1] — 2026-12-17 · PWA del shell: la plataforma instalable como app, con página offline que respeta las sesiones

### Añadido (plataforma 0.4.1)
- **Añadido (PWA):** el shell de la suite es ahora una **PWA instalable** (Android/iOS/escritorio): manifest `/manifest.webmanifest` con la identidad de la suite (icono «C» en violeta de `--ui-marca` con acento cian, `start_url` `/panel`, `display: standalone`), iconos SVG+PNG 192/512 con propósito `any maskable` y registro del service worker `/sw.js` desde el layout raíz (solo en https:, patrón del módulo de obra).
- **Añadido (offline que respeta sesiones):** página `/offline` prerenderizada (estática) como red de seguridad de las navegaciones sin red. El SW es deliberadamente conservador con la autenticación, a diferencia del cache-first del módulo de obra (offline-first con Dexie): **jamás cachea HTML** (SSR con sesión — el de otro usuario no se sirve nunca), las APIs (`/api/*`, `/obra/api/*`, `/gestion/api/*`, `/precons/api/*`) y los POST van **siempre a red** (login, Better Auth, sync y los flujos FD-1..12 quedan intactos), los assets inmutables del build (`/_next/static/`, iconos, manifest, datos de precons) en cache-first y el resto del origen en stale-while-revalidate.
- **Verificado:** humo del SW en Node (16/16: APIs nunca interceptadas, navegación offline → `/offline` y no HTML ajeno, `_next/static` cache-first, POST/cross-origin fuera, precache y limpieza de caches viejos), typecheck del shell, tests 14/14 y **build de producción en verde** (`/offline` prerenderizada ○, ninguna ruta con guard prerenderizada). Los iconos PNG fueron verificados contra píxeles en blanco.

## [0.30.0] — 2026-12-17 · FD-3b: comparativa del precio de mano de obra contra PreconsNav al importar presupuestos

### Añadido (Control de Obra · módulo 1.5.0)
- **Añadido (FD-3b):** al importar un presupuesto (contrato o suplemento), la app compara el precio de cada renglón contra el componente de **mano de obra oficial** de la base PreconsNav con tope de **5 veces** (regla del orquestador): si sobrepasa, **advertencia con el multiplicador exacto** («×8,15 — excede 5×»); hasta 5 veces es correcto y **se notifica igual** — queda constancia de la verificación en el resumen de importación. Panel en el wizard y en la pestaña Partidas (botón «Comparar mano de obra» + badge `MO ×n` por fila), siempre contra la base vigente.
- **Añadido (shell):** `preciosOficiales()` expone ahora el componente `mo` del renglón oficial en el contrato de `/obra/api/precons/precios` (retrocompatible; sin migraciones — el dato ya vivía en el esquema precons). Dominio puro `comparativa-mo.ts` con niveles `correcto/alerta/sin_match/sin_dato_oficial` (códigos fuera de la base y renglones sin desglose de MO quedan «sin cotejo»), 14 tests nuevos (138/138 en la suite), bitácora de sesión 30.

## [0.29.1] — 2026-12-16 · Hotfix: recreada la vista puente public.plataforma_user con las columnas FD-12 — login del dueño restaurado

### Corregido (incidente de producción, reportado por el orquestador)
- **Corregido (login del shell roto):** tras el despliegue de F-E.6 (`fa25322`), `POST /api/auth/sign-in/email` respondía **500** para cualquier correo (donde el contrato pide 401) y las sesiones válidas morían en el guard — el dueño no podía entrar por `/ingresar`. Causa raíz: en producción la identidad se consulta por las **vistas puente de F-D.6** (`public.plataforma_user`, columnas congeladas el 12-12); FD-12 alteró la **tabla física** `auth.plataforma_user` pero la vista siguió sin `roles_por_modulo`/`plan`/`plan_prueba_desde` — el cliente Prisma del shell, regenerado con los campos nuevos, pedía las 3 columnas en cada SELECT (`P2022`). Fix: migración `20261216000300` (#16, `d02c38d`) que **recrea la vista** con la lista explícita de columnas (12 del baseline + 3 de FD-12; `plataforma_account` fijada por precaución) — DO-blocks guardados por `pg_views`: solo actúan donde la vista existe (producción); en bases nuevas (E2E de la CI) es un **no-op verificado** (el fallo era invisible para la CI porque sus bases son nuevas, sin vistas puente). Ensayado en ambas topologías antes de fusionar (repro del error exacto antes, vista actualizable después). Verificación en vivo post-deploy: sign-in 500→**401** (correo inexistente y correo real con contraseña falsa), `get-session` 200 null, rutas F-E con sus guards — **el login del dueño quedó restaurado**. Nota: el primer run de CI del PR cayó por un 403 transitorio de apt (red del runner en `playwright install`); rerun 16/16 verde.

## [0.29.0] — 2026-12-16 · Fase E: F-E.1..F-E.6 — los flujos de datos entre módulos (FD-1..4, FD-7..12) completos y verificados en producción

### F-E.1 FD-8 — Catálogo global único (#9)
- **Añadido:** `ConfiguracionItem` (gestión) y `config_items` (obra) unificados en un catálogo compartido de constructores, objetos de obra, ubicaciones e inversionistas — lectura fusionada por nombre normalizado (origen gestion/obra/ambos) y escritura única que replica a los DOS almacenes (rev+1 y `updatedAt` en obra → llega al inversionista por su pull LWW; usuario de gestión por el puente `usuarioLegadoId`). Administración en el shell (`/panel/catalogo`, pestañas por tipo) + tarjeta en `/panel`.
- **Añadido (transversal):** sistema de banderas por flujo `NEXT_PUBLIC_FLAGS_FD` — todos los flujos F-E activos por defecto en el shell, huéspedes legacy en OFF, reversión por flujo sin tocar código.

### F-E.2 FD-4 + FD-3 — PRECONS oficial en presupuestos (#11)
- **Añadido (FD-4):** buscador de renglones oficiales del PRECONS III (`/gestion/api/precons/renglones`, vistas del esquema precons de la base consolidada) y tabla `PresupuestoRenglon` (migración `20261216000000`) — el precio viaja CAPTURADO de la base vigente (`precioOficial`+`versionBase`), jamás digitado; diálogo de renglones por presupuesto (buscar, añadir con cantidad, editar, quitar, total).
- **Añadido (FD-3):** precios oficiales por lote para el perímetro del inversionista (`/obra/api/precons/precios`, pila dual) con marcado «precio modificado» en la vista de importación y en la pestaña de partidas, siempre contra la base vigente.

### F-E.3 FD-1 + FD-2 + FD-9 — Control de certificaciones (#12)
- **Añadido (FD-1):** `/obra/api/gestion/obras` (pila dual sesión/secreto) sirve la estructura de obras de gestión al módulo del inversionista; el diálogo «Importar de ConstrucHub» crea el alta local LLENA (contrato, constructor, inversionista, monto) y aprende al catálogo global.
- **Añadido (FD-2):** pestaña «Presupuesto y Certificaciones» en el detalle de obra de gestión (`/gestion/api/obras/[id]/control-obra`) — match por número de contrato contra las tablas de controlobra y agregación con el MISMO motor de dominio del paquete del inversionista (nuevo subpath `./dominio` en `@suite/modulo-controlobra`): contratado vs certificado, % de ejecución, saldos por código RC, alertas al 90 % y tope del concepto 17.
- **Añadido (FD-9):** familia 6 del generador de alertas del cron diario — enum `EXCESO_OBRA` (migración `20261216000100`): partidas excedidas/al límite y concepto 17 sobregirado (refId compuesto `:c17` con ventana de dedup propia), icono TrendingUp; try/catch propio — jamás rompe las demás familias.

### F-E.4 FD-7 + FD-10 — Cronograma y bitácora (#13)
- **Añadido (FD-7):** la taxonomía de etapas/brigadas del cronograma CPM normaliza las partidas del inversionista tras importar (dominio puro `taxonomia.ts` + `normalizacion-fd7.ts`, best-effort, encola con rev+1 LWW).
- **Añadido (FD-10):** línea de tiempo unificada de obra (`/gestion/api/obras/[id]/linea-tiempo`) — UNA cronología con los acontecimientos reales del CPM (inicios/fines, hitos, cierres) y las anotaciones del Libro de Obra (Res. 742/2000) folio a folio; `LineaTiempoSeccion` en el detalle con filtro para la bitácora.

### F-E.5 FD-11 — Escenarios de precios (#14)
- **Añadido:** recálculo what-if de las partidas del inversionista contra los precios oficiales VIGENTES (`/gestion/api/obras/[id]/escenario-precios`) para simular suplementos y reajustes: cálculo EFÍMERO (nada se persiste), sección con KPIs de Δ y tabla por partida ordenada por impacto; suministros/códigos fuera de la base quedan reportados.

### F-E.6 FD-12 — Identidad, roles y plan (#15)
- **Añadido:** roles por módulo (`roles_por_modulo` JSONB: ADMIN/EDITOR/LECTOR por gestion/obra/precons, heredan del rol global legacy) y plan de suscripción `PRUEBA_30` estampado al registrarse con expiración POR CÁLCULO en runtime (sin cron) y transición validada para la pasarela de pago futura (webhook → `plan='ACTIVO'`). Dominio puro `infraestructura/plan/roles-plan`, ruta `/panel/api/plan` (lectura), migración `20261216000200` (DO-block según esquema físico auth/public). Las rutas de módulo NO gatean aún: FD-12 PREPARA el terreno (la regla de producción siempre viva prohíbe apagar acceso existente).
- **Corregido (CI del shell):** el cast `findUnique: Function` del `/panel/api/plan` (único error de lint) sustituido por la consulta tipada contra el cliente generado; migración espejo `20261216000200_fd12_roles_plan` en `apps/plataforma` para bases NUEVAS de E2E/local (el cliente del shell escribe columnas que `0_init_auth` no creaba — el e2e caía en el setup del seed); `TIMESTAMP(3)` de casa en ambas; 11 unitarios del dominio (14/14 en plataforma).

### Verificación en producción (fa25322)
- **Migraciones en Neon:** `20261216000000` y `20261216000100` viajan con los despliegues de main (`74a8fb5`/`8ac0ded` READY); `20261216000200` entró con la fusión de #15 — el despliegue de `construc-hub` sobre `fa25322` está READY y su buildCommand corre `prisma migrate deploy` contra Neon (una migración que fallara rompe el build). El `migrate status` directo no se re-ejecutó desde el sandbox (cadena de conexión reciclada): verificación por cadena de despliegue + humos en vivo.
- **Rutas nuevas en vivo:** `/gestion/api/obras/[id]/{control-obra,linea-tiempo,escenario-precios}` 401 `{"error":"Debe iniciar sesión"}` (perímetro SEC-10, fail-closed); `/obra/api/gestion/obras` 401 `{"error":"No autorizado"}` DESDE SU HANDLER — existencia probada a nivel handler (negativos 404 bajo `/obra/api/*` e invocación de su función serverless en los logs del despliegue); `/panel/api/plan` 401. Sanidad: `/` 307→`/panel`, `/precons/api/meta` 200 (base v39), `/gestion/api/version` 200.
- **CI:** 16/16 en el PR #15 (tras el fix) y 15/15 en el push a main; ensayos locales de `migrate deploy` + seed sobre bases frescas de ambos apps (usuario estampado `PRUEBA_30`; el DO-block altera la tabla física `auth.plataforma_user`).

## [0.28.0] — 2026-12-16 · Encargo del orquestador: dos bugs de producción del shell corregidos y el panel modernizado

### Bugs corregidos (reportados desde producción por el orquestador)
- **Corregido (/obra sin estilos):** el layout del montaje de Control de Obra en el shell nunca importó `@suite/modulo-controlobra/estilos.css` (patrón que `/precons` y `/gestion` sí siguen desde la regresión de estilos de F-D.3) — las 9 vistas del inversionista se renderizaban como HTML crudo desde el montaje de F-D.4: sin utilidades Tailwind, sin design system glass, sin KPIs con disposición. El fix añade la pasada del módulo, su fuente Inter (`next/font`) y el fondo azul-profundo con orbes de la app raíz, pisado al envoltorio del montaje (un módulo montado no pisa el cuerpo de su huésped).
- **Corregido (tokens inexistentes):** `globals.css` y el formulario de acceso referenciaban `--ui-superficie-1`, un token que no existe en `@suite/ui` — la declaración completa del fondo del `body` quedaba inválida (fondo blanco plano desde F-D.3) y los inputs sin fondo. Pisos correctos: `--ui-fondo` en el body, `--ui-superficie` + `--ui-entrada` (+ anillo de foco `--ui-foco`) en los campos.
- **Corregido (e2e destapado por el fix del CSS):** con los estilos del módulo montados, el diálogo de novedades (una vez por versión) tapa la toolbar con su velo fijo y el e2e de alta de obra hacía timeout — pasaba antes SOLO porque el CSS faltante impedía que el velo cubriera la pantalla. El spec ahora cierra el diálogo como haría el usuario (espera condicional del botón «Entendido»).

### Añadido (panel modernizado)
- **Añadido:** el `/panel` viste el ADN completo de `@suite/ui` — fondo ambiental con orbes + retícula blueprint, monograma «CH» con gradiente de marca, tarjetas de módulo en vidrio con brillo y elevación con glow, insignias «Público»/«Bajo sesión», chips de datos por módulo, y la marca de cada módulo pisada en su tarjeta con los valores verificados de sus paquetes (verde PreconsNav · azul constructivo Control de Obra · violeta ConstrucHub).
- **Añadido (informativo):** fila de métricas reales (3 módulos · 1 sesión · 16 847 renglones · 38 modelos), avatar de sesión con iniciales y rol, badge de versión del shell (v0.4.0), y sección «Cómo trabajan juntas» que resume en la UI la integración real (una sesión · una base · un despliegue). El shell importa además `@suite/ui/componentes.css` (las clases base, además de los tokens).
- **Cambiado:** el formulario de acceso y el botón Salir suben al mismo lenguaje de diseño; el panel muestra la versión del shell (v0.4.0, el bump de la sesión 27 de F-D.7).

### Decisión del orquestador
- **F-D.8 (dominio propio ante CUBANIC) queda pospuesta** hasta que el orquestador complete sus trámites. Con F-D.7 cerrada (0.27.0), la siguiente sección del plan es la fase F-E (flujos de datos entre módulos).

## [0.27.0] — 2026-12-16 · Fase D: F-D.7 — fusión de proyectos Vercel: APIs montadas en el shell, dominios legacy redirigiendo, límites Hobby verificados

### F-D.7(a) — Las APIs montadas como rutas físicas del shell (PR #7)
- **Añadido:** las 103 rutas API de gestión (`src/app/gestion/api/**`) y las 2 de precons (`src/app/precons/api/{meta,sync}`) viven dentro del despliegue del shell — deja de depender de los despliegues legacy para sus APIs. La capa servidor de gestión viaja verbatim bajo `src/gestion/**` (alias `@gestion/*`: auth pila dual, contenedor, 12 repositorios, 8 libs de servidor) con **Prisma propio** (`prisma/gestion.prisma` → cliente `src/generated/prisma-gestion`): el modelo `Obra` de gestión y el `Obra` del módulo de obra chocan en nombre y dos clientes evitan bifurcar archivos. El schema del shell gana los 5 modelos de precons (vistas de `public`, como leía preconsnav). SEC-10 portado como middleware del perímetro `/gestion/api/*` (públicas: login legacy, usuarios, auth-plataforma, version, health, cron).
- **Añadido (env en Vercel):** `JWT_SECRET` nuevo (los tokens legacy mueren con el redirect; la sesión de plataforma no se toca) y `SYNC_SERVICE_SECRET` (el valor que usan hoy los clientes PWA de obra — verificado 200 en vivo). Pendiente manual: `CLOUDINARY_*` (3) — `sensitive` en `construc-hub`, ilegibles por API; la subida de adjuntos falla cerrada por ruta hasta setearlos.
- **Verificación:** build 8/8 con las 103+2 rutas en el manifiesto; lint 0 errores (deuda heredada viaja como warnings, criterio F-D.4); typecheck 8/8; humo `next start` con la ruta física respondiendo localmente (no la red); CI 16/16; despliegue READY y humo de producción: cron montado ejecutado en vivo → `{"ok":true,"alertasCreadas":7}`; `/precons/api/meta` 200 contra la base consolidada.

### F-D.7(b) — Cutover de dominios (PR #8)
- **Cambiado:** los dominios legacy redirigen TODO su tráfico (307, `/(.*)`) al shell con traducción de prefijo — `construc-hub-nine` → `/gestion/$1` · `preconsnav` → `/precons/$1` · `control-obra-cuba` → `/obra/$1` — vercel.json de cada app, build intacto debajo (reversión por `git revert`). **`preconsnav` gana su vercel.json con buildCommand determinista** (`turbo run build --filter=preconsnav`, el patrón turbo `^build` de control-obra): fin de la dependencia del postinstall raíz documentada por la sesión 26.
- **Cambiado:** el shell retira las rewrites de F-D.5(c) del `next.config.ts` — las APIs ya son rutas físicas y los dominios legacy ya no pueden servir de respaldo. `PRECONS_API_URL`/`GESTION_API_URL` salen del `.env.example` con nota del cutover.
- **Verificación:** los 4 despliegues READY sobre `0525434`; redirects verificados desde internet (UI y APIs, con el JSON final del shell al final de cada cadena); **el flujo PWA legacy sigue sincronizando a través del redirect** (`/api/sync/pull` con el secreto de servicio → 307 → shell → 200 con datos reales); humo final del shell autosuficiente completo (guards, APIs montadas, cron fail-closed). **Límites Hobby verificados:** 1 cron diario en el shell (límite actual: 100 por proyecto en todos los planes; restricción Hobby «una vez al día» — cumplida), funciones por despliegue «dependiente del framework» y el despliegue con las 103+ rutas salió READY (la prueba), invocaciones 1 M/mes muy por encima del consumo real.

## [0.26.0] — 2026-12-15 · Fase D (cierre de pendientes de F-D.5(c)): par CRON_SECRET, cron de alertas verificado y buildCommand determinista

### Cierre de pendientes de F-D.5(c)
- **Corregido (cron de alertas):** el par `CRON_SECRET` existe ahora en AMBOS proyectos Vercel — `construc-hub` (la ruta `/api/cron/alertas` valida el header `Authorization: Bearer`) y `construchub-plataforma` (Vercel lo inyecta al invocar `/gestion/api/cron/alertas` a las 06:00 UTC). El secreto no existía en ninguno de los dos y el scheduler llevaba recibiendo 401 desde el origen de la ruta (las alertas llegaban solo al abrirse la app por `/api/notificaciones`). Valor cifrado de 32 caracteres, solo en variables de entorno, jamás en el repositorio.
- **Verificado de extremo a extremo:** invocación manual con el secreto, directa contra `construc-hub` y por el proxy del shell, ambas `{"ok":true,"alertasCreadas":0}`; control negativo con secreto inválido en 401 (fail-closed intacto). El header `Authorization` viaja intacto por el rewrite `/gestion/api/:path*`.
- **Corregido (build determinista de `apps/construchub`):** el buildCommand añade `--filter=@suite/modulo-construchub` — un despliegue con la caché de build restaurada corre una instalación no-op (45 ms) que salta el postinstall raíz y `next build` fallaba con 38 «Module not found»; el dist del módulo queda garantizado por el propio build (patrón turbo `^build` que ya usan plataforma y control-obra). Cierra el destapo que la sesión 25 documentó para F-D.7, adelantado a fix de producción.

## [0.25.0] — 2026-12-14 · Fase D (cierre de F-D.5): F-D.5(c) — /gestion montada en el shell, cron migrado y cutover del conmutador

### F-D.5(c) — Montaje real de /gestion en el shell (CERRADA)
- **Añadido:** `apps/plataforma` monta el módulo de gestión desde `@suite/modulo-construchub` bajo `/gestion` con sesión de plataforma (guard del layout → `/ingresar`, patrón F-D.4): layout con fuentes, tema dual y proveedores del módulo + su página orquestadora (splash → sesión → dashboard). El service worker y el aviso de actualización NO se montan (lección F-D.5(a): el canal de versiones vive SOLO en el despliegue dueño); la pasada Tailwind autónoma `./estilos.css` con `@source` del paquete, sí (lección F-D.3/F-D.4).
- **Añadido:** las 103 rutas API del módulo viajan proxoyadas del shell al despliegue que las hospeda — rewrite `/gestion/api/:path*` → `GESTION_API_URL` (por defecto `https://construc-hub-nine.vercel.app`; mismo origen, sin CORS). La cookie de plataforma viaja en cada fetch y el puente dual de F-D.1 la resuelve contra el usuario legacy: verificado contra producción antes del montaje (login del dueño 200, rol `DUEÑO`, `usuario_legado_id` intacto en la base consolidada).
- **Cambiado (cron de alertas):** migra al despliegue de la plataforma, como manda el plan — `apps/plataforma/vercel.json` (nuevo) lo invoca en `/gestion/api/cron/alertas` (diario 06:00 UTC, la misma programación) y el de `apps/construchub` se retira (la ruta sigue viva: es el destino del proxy; `CRON_SECRET` debe existir en el proyecto `construchub-plataforma` con el valor que valida la ruta).
- **Cambiado (cutover del conmutador):** la tarjeta ConstrucHub del `/panel` enlaza el módulo montado (`/gestion`) — fuera el `target="_blank"` al despliegue externo; los TRES módulos de la suite viven ya en este despliegue.
- **Añadido (regresiones):** `gestion` entra en `RUTAS_GUARD` de `verificar:build-dinamico` (ningún guard queda prerenderizado) y e2e `gestion.spec.ts` (guard sin sesión; con sesión: cutover del conmutador + arranque del dashboard con las 103 rutas interceptadas por su contrato — nada sale a producción desde E2E).
- **Verificación:** sandbox — `pnpm install` con la arista workspace nueva (diff del lockfile: 3 líneas, `link:../../packages/modulo-construchub`) y `turbo run lint typecheck build --filter=plataforma-construchub --concurrency=1` **10/10** (la primera pasada paralela tiró OOM, re-verificada en serie como manda la lección de F-D.5(b)); `/gestion` dinámica sin prerender (`verificar:build-dinamico` encadenado al build). CI: matriz completa + e2e de las 4 apps contra el PR.

## [0.24.0] — 2026-12-14 · Fase D (continuación): F-D.5(b) — @suite/modulo-construchub + fix del /panel estático

### F-D.5(b) — Extracción del paquete montable (CERRADA)
- **Añadido:** `@suite/modulo-construchub` — la presentación completa de la app de gestión (145 archivos: componentes de negocio de los 14 módulos, 22 viewmodels react-query, contexts, proveedores), las 48 primitivas UI shadcn/Radix, el dominio puro, las 7 libs de cliente (api-fetch, formato, export-excel, offline-store, subida-directa, miniaturas, utils) y el contrato DTO (`./tipos/*`) como paquete montable con subpaths por capa. `apps/construchub` queda en capas finas (103 rutas API + Prisma `@@schema` + infraestructura + middleware), URLs históricas intactas.
- **Cambiado:** 102 llamadas `fetch`/`apiFetch` a `/api/*` de la presentación prefijadas por `rutaInterna(NEXT_PUBLIC_GESTION_BASE)` (misma mecánica de F-D.3/F-D.4; en la app raíz la base es vacía — comportamiento idéntico); el interceptor de sesión compara sus endpoints excluidos contra la ruta CON base para seguir funcionando montado. Entrada Tailwind v4 autónoma `./estilos.css` con el sistema de diseño completo + `@source` (lección F-D.3/F-D.4); la app compila su propia pasada mínima.
- **Cambiado:** los DTO de `areas-ejecucion` y `cartas-limites` migran del código de repos de servidor al paquete — la dependencia queda app→paquete, nunca al revés. `tesseract.js` pasa a dependencia del paquete (OCR de la presentación). La deuda de lint heredada viaja en warning documentado (mismo criterio que la app y que F-D.4).
- **Verificación:** paquete lint 0 errores/typecheck/build ✓; app lint 0 errores/typecheck/tests **72/72**/build **48/48 páginas**; matriz turbo completa (los 4 fallos paralelos fueron OOM del sandbox, re-verificados en serie); humo `next start` con la portada renderizando componentes del paquete y el CSS servido con TODAS las utilidades y tokens del módulo.

### Corregido (producción)
- **`/panel` servido como página estática tras el login (destapado al sembrar al dueño, PR #4 `dce08bf`):** el login creaba sesión válida pero producción mandaba a `/ingresar` para siempre (`x-nextjs-prerender`). Causa doble: turbo retiraba `BETTER_AUTH_SECRET` del task build y sin secreto `sesionActual()` retornaba ANTES de tocar `headers()` — el guard se horneaba estático. Fix: envs declaradas en `turbo.json`, `headers()` siempre primero, regresión `verificar:build-dinamico` encadenada al build y corrida en CI sin secreto. La corrida inicial falló por un 403 transitorio del apt de Microsoft en el runner (infra); re-run 14/14 y mergeado.

## [0.23.0] — 2026-12-13 · Fase D (continuación): F-D.5(a) @@schema con ensayo local + tres fixes de producción

### F-D.5(a) — Adopción de @@schema (EJECUTADA con ensayo local, producción intacta)
- **Añadido:** `@@schema("construchub")` en los 38 modelos de negocio y los 19 enums de apps/construchub y `@@schema("auth")` en los 5 de identidad (`plataforma_*`) — el cliente pasa de las vistas puente de `public` a las **tablas físicas** de los esquemas que dejó la consolidación de F-D.6 (`previewFeatures=["multiSchema"]`, cero cambios en el código de la app). Migración puente `20261213120000_esquemas_consolidados`: reubica el replay histórico (sin calificar) a su esquema definitivo en bases NUEVAS (E2E/CI) y es un **no-op verificado** contra la consolidada (guards por existencia: en `public` solo hay vistas, que no viven en `pg_tables`); retira además un índice no único redundante sobre `usuario_legado_id` — deriva preexistente de F-D.1 destapada por el chequeo de deriva.
- **Añadido:** `apps/construchub/scripts/verificar-prisma.ts` — humo del cliente real contra cualquier `DATABASE_URL` (lecturas con enum, crear→leer→borrar en negocio e identidad); lo usa el ensayo y queda para las sesiones F-D.5(b)/(c).
- **Ensayo local (patrón F-D.6, clúster PG 18 propio):** (A) forma consolidada — deploy aplica la nueva como no-op, conteos de 43 tablas idénticos, cliente leyendo/escribiendo tablas físicas; (B) base nueva — colocación exacta 38/5/19 y seed+humo; (C) una migración efímera calificada viaja por `migrate deploy` a `construchub.AppVersion`; (D) `migrate diff` schema↔migraciones: **No difference detected**. E2E reales en sandbox: construchub 8/8, plataforma 9/9, preconsnav 2/2.

### Corregido (producción, reportado por el orquestador)
- **Bucle del diálogo de actualización en `/precons`:** el shell servía el `version.json` del despliegue standalone (0.11.0) contra la versión del PAQUETE horneada (0.1.0) — el «Actualizar ahora» solo recarga y el diálogo reaparecía a los 2,5 s, una y otra vez. Fix: el canal de versiones (version.json + SW) vive SOLO en el despliegue dueño (base vacía); montado en un huésped (`BASE_RUTAS`) el vigía calla y el SW no se registra. `VERSION_APP` pasa a `NEXT_PUBLIC_APP_VERSION` inyectado por cada huésped desde su package.json (el standalone también tenía el desajuste latente). Fuera el `version.json` copiado al `public/precons/` del shell.
- **404 en la ficha de renglón (`/renglon?codigo=…`):** los enlaces «Ver» del buscador y del navegador eran absolutos (herencia de la época en que la app era todo el sitio) y en el shell caían fuera del módulo. Fix: `rutaInterna()` en ambos + regresión e2e (buscar 011111 → ficha en `/precons/renglon`).
- **La raíz `/` vuelca en `/precons`:** diseño de F-D.3 cuando el login no existía. Ahora la portada es el panel (`/` → `/panel`, y su guard manda sin sesión a `/ingresar`) + regresión e2e.

## [0.22.0] — 2026-12-13 · Fase D (continuación): F-D.4 — Control de Obra bajo sesión de plataforma + dos fixes de producción

### F-D.4 — Montaje de Control de Obra en el shell (CERRADA y verificada en producción)
- **Añadido:** `@suite/modulo-controlobra` — las 9 vistas, el andamiaje de arranque y las librerías de dominio como paquete montable (`rutaInterna`/`BASE_RUTAS`, patrón F-D.3); **subpath `./servidor`** con el núcleo PURO LWW de F-B.6 — la app raíz (secreto de servicio) y el shell (sesión) ejecutan las mismas reglas sobre sus clientes Prisma. `apps/control-obra` queda en capas finas (URLs históricas intactas). En el shell: **`/obra` bajo sesión de plataforma** (guard del layout → `/ingresar`), Prisma con los 8 modelos verbatim sobre la base consolidada (baseline `20261213000000` para BDs nuevas), **`/obra/api/sync/{push,pull}`** con el contrato de red intacto y autorización **pila dual** (sesión o secreto), fail-closed 503 sin secreto; el panel enlaza `/obra`. CI: undécima entrada de la matriz + postinstall raíz.
- **Corregido (producción, reportado por el orquestador):** el índice `/precons` respondía **404** desde el primer despliegue del shell — el catch-all requerido `[...paginas]` no matchea la URL sin segmentos; la raíz `/` redirigía a los visitantes sin sesión directo al 404. Fix: catch-all **opcional** `[[...paginas]]` (cero cambios de código) + e2e del índice como regresión.
- **Corregido (producción, regresión de F-D.3):** las utilidades Tailwind de los módulos **no se generaban en ningún huésped** desde la extracción — `preconsnav.vercel.app` y `/precons` del shell servían las vistas sin su disposición (21 KB de CSS sin una sola utilidad; verificado contra el CSS desplegado). Causa: la detección automática de fuentes de Tailwind v4 no ve `packages/*` desde la app. Fix: `@source "../src"` en el CSS de ambos módulos — builds verificados con TODAS las utilidades (52 KB en preconsnav; chunk del módulo en el shell de 17 KB a 45 KB).
- **Añadido:** opción `limitador` en `@suite/auth` (mapea `rateLimit` de Better Auth) — hallazgo del e2e del montaje: el 4º sign-in seguido responde 429 (limitador más estrecho en `sign-in/email` que el global); el servidor de E2E la apaga (`E2E_AUTH_RATE_LIMIT_OFF`), producción conserva el límite.
### Verificación de la sesión
- Sandbox: matriz turbo **22/22** (módulo, auth 14/14, control-obra 124/124 contra el paquete, plataforma, modulo-preconsnav); e2e **7/7** del shell (guard+401 de la API de /obra, contrato pull/push por sesión, alta de obra por UI, precons índice/navegación, login ×4 sin 429), 1/1 control-obra, 2/2 preconsnav. CI del PR: **15/15** (matriz de 11 + e2e de las 4 apps). **Verificación en vivo desde internet:** `/precons` 200, `/obra` 307→`/ingresar`, `/obra/api/sync/pull` 401, `/ingresar` 200, `/panel` 307 sin sesión, preconsnav/control-obra-cuba vivos, CSS de ambos módulos completo. F-D.5 preparada con diseño (@@schema + paquete + 103 rutas API + cron) y F-D.7 con sus redirects; la transferencia del PR se verificó byte a byte contra el árbol validado.

## [0.21.0] — 2026-12-12 · Fase D (continuación): F-D.6 ejecutada — la base consolidada viva y el login del shell encendido

### F-D.6 — Consolidación de la base Neon (EJECUTADA y verificada en producción)
- **Añadido:** la suite vive en UN proyecto Neon, «construchub suite db» (`delicate-recipe-99057877`, us-east-2, PG 18.7), con un esquema por módulo — `construchub`, `precons`, `controlobra` y `auth` (las tablas `plataforma_*` movidas a `auth` con `SET SCHEMA`; FKs por OID intactas). El puente hacia los clientes es un set de **56 vistas actualizables en `public`** con los nombres sin calificar que Prisma espera: pgbouncer y el proxy HTTP las atraviesan de forma determinista y **ninguna app cambió una línea**. El ledger `_prisma_migrations` vuelve a `public` como TABLA REAL (una vista colisiona con el `CREATE TABLE` de migrate deploy — lección del ensayo).
- **Procesado:** volcados FRESCOS de las 3 bases de producción (SHA-256 en `download/F-D-6-dumps-neon-2026-12-12/` + conteos exactos antes/después: **56/56 tablas coinciden**); `neon_auth` (Neon Auth de la consola, ajeno a la suite) excluido del restore y respetado; `ANALYZE`; ventana de corte con **cero** escrituras en las bases originales (verificado tabla a tabla tras el repoint).
- **Cambiado:** `DATABASE_URL` de los 4 despliegues apunta a la consolidada (endpoint pooled, `sslmode=require`; rollback registrado fuera del repo y reconstruible vía API de Neon). **Go-live del login del shell:** `construchub-plataforma` recibe `DATABASE_URL` + `BETTER_AUTH_SECRET` → `/ingresar` vivo con Better Auth leyendo la identidad compartida del esquema `auth`.
- **Corregido:** preconsnav genera su cliente Prisma en el build (`prisma generate && next build` — el postinstall de pnpm no corre de forma fiable en los builders de Vercel por la caché del store: el mismo commit desplegó OK y horas después falló); el proyecto Vercel de control-obra-cuba pasaba `vite` → `nextjs` — **sus despliegues fallaban desde el port de F-D.2 buscando el `dist` de Vite; el port quedó en producción por primera vez**.
- **Descartado con evidencia:** `search_path` por rol (`ALTER ROLE … IN DATABASE SET`) — intermitente a través del pooler (0/10 en el test de repetibilidad tras pasar esporádicamente: pgbouncer en modo transacción no da afinidad de sesión entre sentencias en autocommit); `options=-csearch_path` — rechazado por pgbouncer y no aplicado por el proxy HTTP.
### Verificación de la sesión
- CI verde en `72d2ade` (run 49041661674). Ensayo local previo en clúster PG 18 propio (restaurar → renombrar esquemas → vistas → 56/56 conteos → DDL de `auth.*` idéntico al baseline del shell → `prisma migrate deploy` no-op). Verificación final **10/10 desde internet**: construchub 3 usuarios por las vistas y login PIN vivo; preconsnav `versionBase=39`; control-obra `pull` 401 JSON sin secreto y cambios reales con secreto; plataforma `get-session` null y `sign-in` 401 de Better Auth.

## [0.20.0] — 2026-12-12 · Fase D (apertura): identidad de plataforma, Control de Obra en Next y el shell en producción

### F-D.1 — Better Auth con adaptador Prisma sobre Neon (ConstrucHub)
- **Añadido:** tablas canónicas de Better Auth (`plataforma_user/account/session/verification/two_factor`, migración `20261212000000`) conviviendo con las legacy en la base de ConstrucHub hasta F-D.6; pila DUAL de sesión (PIN+JWT intacto + puente al legado con SEC-05 íntegro: activo en ambos lados, rol VIGENTE, revocación real); handler `/api/auth-plataforma/*` fail-closed 503 sin `BETTER_AUTH_SECRET`; alta administrativa con `credencialesPlataforma` en `PATCH /api/usuarios/[id]`; 2FA cableado; @suite/auth gana `rutaBase`.
- **Seguridad:** `pinHash`/`usuarioLegadoId` con `returned:false` (hallazgo: salían en las respuestas); regresión e2e que lo congela.
### F-D.2 — Control de Obra portado de Vite a Next.js 16
- **Cambiado:** las 9 vistas montadas en App Router sin cambios; router propio mapeado a rutas de archivo; `/api/sync` como route handlers con el contrato de red intacto; Prisma a la forma Next (patrón PreconsNav); `VITE_*` horneada por `next.config` env (cero cambios en Vercel). **Fuera:** vite, @vercel/node, index.html, App.tsx, router.ts.
### F-D.3 — Shell de plataforma + PreconsNav montado
- **Añadido:** `@suite/modulo-preconsnav` (módulo montable con `rutaInterna`); `apps/plataforma` (shell: `/ingresar`, `/panel` con conmutador, `/precons/*`, `/api/auth/*` fail-closed; esquema de identidad con baseline del DDL de F-D.1); proyecto Vercel **`construchub-plataforma`** en producción verificada desde internet (módulo público sirviendo su base real; login pendiente de 2 secretos).
- **Corregido:** lockfile regenerado (el alias `prettier@@suite/config` rompía installs frescos — ERR_PNPM_LOCAL_SUBDEP_NOT_ALLOWED).
### Verificación de la sesión
- CI verde en los tres pushes (48955843829 y siguientes); 72+124+22+14 unitarios de las apps/paquetes tocados; e2e: 8/8 construchub (incl. puente Better Auth→legado), 1/1 control-obra (port Next), 2/2 preconsnav (paquete), 3/3 shell (módulo montado + sesión + conmutador); producciones: 3× legacy vivas + shell nuevo en HTTP 200.

## [0.19.0] — 2026-12-12

### Añadido — F-C.5: consumo real desde las tres apps (cierre del hito M3)

- **preconsnav consume `@suite/precons-datos` + `@suite/sync`**: tipos
  re-exportados del paquete; el ciclo diff-pull corre por
  `verificarYAplicar`/`PuertoCatalogo` (puerto Dexie de la app); la
  búsqueda es `buscarRenglones` del paquete sobre el índice local (sin
  validación estricta: lenitud histórica con huérfanos). El validador
  del paquete queda como regresión de dominio en tests de la app.
- **control-obra consume `@suite/sync`**: `src/sync/orden.ts` borrado
  (idéntico del paquete); `engine.ts` reescrito sobre `pushCola`
  (puerto cola Dexie + transporte con cabecera de servicio F-0.1),
  `decisionLWW`, `crearEstadoSync` y `iniciarAutoSync` — superficie
  pública intacta (las 9 vistas no cambiaron imports).
- **Tokens `@suite/ui` en las tres apps** (solo tokens; componentes
  quedan): import antes del CSS propio + marca con contraste WCAG
  ≥4.5:1 calculado en ambos temas — preconsnav verde/dorado,
  control-obra azul/ámbar, construchub default (el default ES su
  paleta). Verificado dentro de los bundles compilados.
- `@suite/auth` no se consume aún: F-D.1 lo cablea (por diseño).

### Corregido — los dist/ de los paquetes son dependencias de BUILD

- El primer push rompió CI-e2e y dos builds de Vercel (`Module not
  found: '@suite/*'`): nada compilaba los paquetes en un checkout
  limpio. Postinstall raíz vía **turbo** (installs frescos: CI y
  clones locales) + **buildCommand de Vercel vía turbo** (su build
  cache completa installs en ~80 ms sin correr hooks). construchub
  compila solo los paquetes y conserva su cadena prisma+next build
  (el postbuild de bun nunca corrió en Vercel y sigue sin correr:
  `.vercelignore` excluye `scripts/` a propósito).
- Paridad F-B.8 verificada: e2e de las tres apps en verde con base
  postgres sembrada (10/10 jobs en CI, tres corridas consecutivas);
  unitarios 22+130+49; turbo local 28/28; producciones 3× HTTP 200.
- Documentado: los deployments «CANCELED» de preconsnav en commits
  que no la afectan son el skip de proyectos no afectados de Vercel
  (monorepos con Turbo), no fallos.

## [0.18.0] — 2026-12-12

### Añadido

- **F-C.4 — `@suite/auth`**: esqueleto de autenticación compartida.
  Envoltorio de Better Auth (cliente servidor + tipos) listo para F-D.1,
  sin cablear a ninguna app. La fábrica `crearServidorAuth` fija las
  decisiones de plataforma: correo+contraseña, sesión de 7 días (paridad
  con el JWT actual de ConstrucHub), campos `rol`/`activo`, secreto
  obligatorio ≥32 sin fallback, cookie prefijo `plataforma.`; extensible
  por opciones (`camposAdicionales` para el PIN de transición, `plugins`
  para el 2FA opcional, `origenesDeConfianza`). Cliente agnóstico
  (`better-auth/client`) y tipos inferidos del envoltorio
  (`UsuarioPlataforma`/`SesionPlataforma` vía `$Infer`). 14 tests sin
  mocks con el adaptador de memoria de Better Auth (flujos completos:
  alta/login/sesión por HTTP con cookie real/revocación, y contrato del
  envoltorio). CI: séptima entrada en la matriz de calidad (10/10 jobs).

## [0.17.0] — 2026-12-12

### Añadido

- **F-C.3 — `@suite/ui`**: tokens de diseño glass/neón (claro/oscuro) y
  componentes base compartidos, unificando el ADN de los tres sistemas
  en producción (shadcn OKLCH de construchub, glass azul con lift y
  orbes de control-obra, superficies 1/2/3 con brillo de vidrio y
  aurora de preconsnav). Tokens `--ui-*` con marca redefinible (la app
  pisa 4-6 variables y todo el sistema sigue su tono); clases
  `.ui-tarjeta` / `.ui-boton` / `.ui-insignia` / `.ui-kbd` + utilidades
  glass/ambiente/rejilla; componentes React (peer ^19) envoltorios
  finos (Boton con type=button por defecto). 33 tests, incluido el
  CONTRASTE WCAG calculado sobre el CSS parseado (oklch→luminancia:
  texto ≥7:1, tonos como texto ≥4.5:1, pares de relleno ≥4.5:1; alerta
  en claro documentado AA-grande). CSS puro: con o sin Tailwind, con o
  sin React. CI: sexta entrada en la matriz de calidad (9/9 jobs).
  Ninguna app consume aún el paquete (F-C.5 hará la adopción).

## [0.16.0] — 2026-12-11

### Añadido

- **F-C.2 — `@suite/sync`**: motor de sincronización unificado con dos
  modos, generalizados de los patrones ya probados en producción y
  agnósticos del almacenamiento y del transporte (las apps inyectan
  puertos). Modo catálogo (diff-pull, PreconsNav): `verificarYAplicar`
  con la semántica exacta del original — cinco estados, nunca lanza,
  validación con `esDifValido` de `@suite/precons-datos`. Modo
  transaccional (cola LWW, Control de Obra): `pushCola` conserva todas
  las reglas de producción (recuperación de trabadas, purga de muertas,
  lote de 200, orden por jerarquía FK, resultados por opId, red caída →
  pending) y `fusionarCambios` decide el LWW puro por rev con tombstones.
  Compartido: estado observable (`crearEstadoSync`) y disparadores
  automáticos (`iniciarAutoSync`, con guards de plataforma). 44 tests
  con dobles en memoria de las consultas Dexie y del contrato alambre.
- **turbo.json**: `test` y `typecheck` dependen de `^build` — los
  paquetes que dependen de otro paquete del workspace resuelven su
  `dist` antes de probar.
- **CI**: quinta entrada en la matriz de calidad (@suite/sync).

### Cambios

- **El repositorio pasó a PÚBLICO** (a petición del dueño, tras escaneo
  de secretos del árbol rastreado: limpio): GitHub Actions vuelve a
  correr gratis. El run de F-C.1 que la facturación bloqueó se
  re-ejecutó y completó SUCCESS — la deuda de la sesión 15 queda
  saldada.

## [0.15.0] — 2026-12-11

### Añadido

- **F-C.1 — `@suite/precons-datos`** (apertura de la fase C): tipos y
  acceso de lectura a la jerarquía PRECONS III (Sobre Grupo 2 dígitos →
  Grupo 3 → Sub Grupo 4 → Renglón 5-7; 16 847 renglones en la v39) con
  semántica de `versionBase` y tombstones. Base de FD-3, FD-4 y FD-11.
  Tipos canónicos con los mismos nombres de campo de las tres
  representaciones existentes (JSON empaquetado, IndexedDB, /api/sync),
  reglas de códigos (nivel por longitud, padre por prefijo), `cargarBase`
  con validación estructural completa, consultas puras (porCodigo,
  hijosDe, rutaDeRenglon, buscarRenglones con la semántica de PreconsNav,
  contarBase) y `difDesde`/`esDifValido`/`snapshotVigente` — la semántica
  exacta de /api/sync en puro. 50 tests, con los invariantes estructurales
  corriendo contra la base real v39. Sin dependencias de runtime.
- **`@suite/config`: variante `eslint/ts`** para paquetes TypeScript sin
  framework (typescript-eslint recomendado, sin reglas de React) — la
  usarán sync/ui/auth en F-C.2–F-C.4.
- **CI**: cuarta entrada en la matriz de calidad (@suite/precons-datos)
  con el mismo bloqueo lint+typecheck+test+build.

### Notas

- ⚠ Los minutos de GitHub Actions de la cuenta se agotaron al final de la
  sesión (repo privado): el run del commit (`c9ae0a57`) no arrancó. La
  verificación local completa pasó (turbo 16/16 en los 4 miembros del
  workspace) y Vercel desplegó con normalidad. Pendiente: resolver la
  facturación y re-ejecutar el workflow.

## [0.14.0] — 2026-12-11

### Añadido

- **F-B.8 — Vitest de construchub (primera suite de tests de la app):**
  49 tests del núcleo de autenticación — PIN/bcrypt, JWT (roundtrip,
  alterado, decodificar), guardián de JWT_SECRET al importar, sesión
  server-side con el endurecimiento SEC-05 (jti, revocación, rol vigente,
  usuario desactivado), secret-compare en tiempo constante, URLs de anexo
  y helpers de autorización de API routes (401/403/400 + pertenencia al
  ejercicio, con el caso especial expedienteObra).
- **F-B.8 — Playwright E2E de los tres flujos críticos**, contra builds de
  producción reales: sesión de ConstrucHub (4 specs: proxy fail-closed,
  PIN incorrecto uniforme, ciclo login/logout por API, login completo por
  UI), sync de PreconsNav (2: diff bien formado + delta hasta IndexedDB y
  el navegador) e importación de Control de Obra (1: obra real por UI +
  fixture XLSX hasta la pantalla de éxito). Seeds idempotentes por app.
- **CI: job `e2e`** (matriz de las tres apps) con postgres de servicio
  efímero para las dos con BD; la matriz de calidad añade `test` a
  construchub — bloqueo completo lint+typecheck+test+build 3/3. Con esto
  la FASE B del plan queda completa.

### Cambiado

- Adapter Prisma condicional en construchub y preconsnav: Neon HTTPS en
  producción y `@prisma/adapter-pg` por TCP con URLs no-Neon — desbloquea
  dev local y los E2E con BD; producción sin cambios de comportamiento.
- `apps/construchub/.gitignore` fuera la regla heredada `tests/` (y el
  tsconfig deja de excluir `tests/`: los tests ahora se typechequean).
- `@playwright/test` 1.57 → 1.66 en las tres apps (ubuntu-latest ya es
  26.04 y 1.57 no soporta chromium allí).

## [0.13.0] — 2026-12-11

### Añadido

- **F-B.7:** `packages/config` (@suite/config) — configuración compartida
  de calidad: ESLint 9 flat en tres variantes (`base`, `next`, `react` —
  los plugins viven en el paquete), `tsconfig/base.json` con TS estricto
  completo y Prettier compartido (mínimo, sin re-formato histórico). Las
  tres apps extienden el paquete (`workspace:*`). ConstrucHub estrena
  `typecheck` (`tsc --noEmit`) con TS estricto completo
  (`noImplicitAny` false→true, verificado en 0 errores); control-obra
  estrena lint con 16 arreglos mecánicos pagados (código muerto,
  `prefer-const`, `Object.hasOwn`) y los 129 `any` heredados como
  warnings visibles (`no-explicit-any: warn`).

### Cambiado

- **CI (F-B.7):** la matriz bloquea por `lint typecheck` en las tres apps
  (antes construchub corría solo `build` y control-obra no tenía lint);
  los tasks de cada job se serializan con `--concurrency=1` (turbo
  paralelo pisó memoria en pruebas locales: tsc SIGKILL 137).
- Los tsconfigs de las tres apps extienden `@suite/config/tsconfig/base.json`
  (construchub sube de target ES2017 a ES2022); los eslint.config.mjs
  extienden las variantes del paquete; fuera `@eslint/eslintrc` de
  preconsnav (huérfano).

### Corregido

- ConstrucHub: comentario `eslint-disable-next-line` malformado en
  `logo-marca-chip.tsx` (la descripción pegada al nombre de regla con un
  guion largo era en sí un error de lint; queda como comentario normal).
  `react-hooks/set-state-in-effect` pasa a las excepciones heredadas
  documentadas (7 usos legados, 2 en shadcn/ui vendido).

## [0.12.0] — 2026-12-11

### Añadido

- **F-B.6:** Control de Obra de SQL crudo a Prisma 7 — las 8 tablas de
  Neon (obras, suplementos, partidas, certificaciones, lineas_cert,
  conceptos_normativa, config_items, sync_log) como esquema
  `prisma/schema.prisma` con los tipos exactos de producción
  (SMALLINT/BIGINT/NUMERIC/TIMESTAMPTZ/JSONB/UUID), FK en cascada y
  baseline de migraciones `0_init` (SQL verbatim del esquema real,
  incluidos los DOS índices únicos parciales sobre filas vivas y el
  índice de expresión de partidas, que viven solo en el SQL del
  baseline: Prisma no los expresa en el DSL). `/api/sync/push|pull`
  reescritos sobre Prisma 7 + `@prisma/adapter-neon` (PrismaNeonHttp)
  con el núcleo LWW extraído a módulo puro (`src/servidor/sync/logica.ts`)
  detrás de una interfaz de repositorio, conservando el contrato de red
  (filas snake_case, timestamps ISO, números JS) y las 6 reglas del push:
  orden FK, idempotencia por `op_id`, LWW por `rev` (>=), soft-delete,
  purga física de lineas_cert y descarte de huérfanos. Pruebas de
  paridad del push/pull + superficie HTTP: suite 86 → 130. `db push`
  queda solo para local; el bootstrap `migrate resolve --applied 0_init`
  de la BD real queda documentado para F-D.6 (este build NO toca la BD).

### Corregido

- Fix ESM del bundle de Vercel (hallazgo del primer despliegue de F-B.6):
  @vercel/node transpila archivo por archivo sin reescribir
  especificadores, y con la app en `type: module` los imports relativos
  sin extensión no resuelven en runtime (`ERR_MODULE_NOT_FOUND`).
  Módulos de soporte fuera de `api/` (a `src/servidor/sync/`) — todo .ts
  en api/ se convierte en función aparte —, imports `.js` explícitos y
  generador con `moduleFormat esm` + `importFileExtension js`.
  Verificado ejecutando el bundle real construido en local: la cadena
  handler → logica → repo → Prisma → fetch (contra BD falsa) carga
  completa; producción responde 401 fail-closed en ambos endpoints.

## [0.11.0] — 2026-12-11

### Añadido

- **F-B.5:** fin del `prisma db push` en el build de Vercel de ConstrucHub
  — el buildCommand pasa a `npx prisma generate && npx prisma migrate
  deploy && next build`. El backfill «Última edición» (v1.39.0–v1.41.0)
  se convierte en migración versionada
  (`20261211000000_backfill_ultima_edicion`) y el postbuild pierde su
  backfill inline. Bootstrap de `_prisma_migrations` verificado en logs
  (baseline `0_init` marcado con `migrate resolve` + primer `migrate
  deploy` real aplicando el backfill); el build final muestra
  `No pending migrations to apply.`. Se eliminan las 11 migraciones
  datadas huérfanas heredadas del repo original (quedan en el historial
  de git) y `prisma/sql/`. El `prisma generate` explícito corrige la
  dependencia oculta del `db push` (que regeneraba el cliente cuando el
  postinstall se saltaba por caché de instalación). Cierra el riesgo de
  producción detectado en la Fase 1.

## [0.10.0] — 2026-12-11

### Añadido

- **F-B.4:** Prisma 7 (7.10.1) en ConstrucHub — generador `prisma-client`
  con output `src/generated/prisma`, `prisma.config.ts`, cliente con el
  driver HTTP de Neon (`@prisma/adapter-neon`) y codemod de imports; los
  38 modelos y 19 enums sin cambios. Baseline de migraciones `0_init`
  (38 CREATE TABLE + 19 CREATE TYPE) y `migration_lock.toml` como base de
  F-B.5. Ajuste mínimo del `buildCommand` de Vercel (`db execute` sin
  `--schema`, rechazado por el CLI v7). Verificado: validate + build local
  con env de CI, CI verde 3/3 y build de producción en Vercel bajo
  Prisma 7 + Node 26 con `db push` exitoso contra la BD real.
- **F-B.2 (cierre total):** flip del proyecto Vercel `construc-hub` a
  Node 26.x con el token nuevo del orquestador, verificado end-to-end con
  un redeploy de `main` bajo 26 (READY y promovido). Los tres proyectos
  de la suite quedan en 26.x.

## [0.9.0] — 2026-12-11

### Añadido

- **F-B.3:** Control de Obra en Tailwind 4.3.5 (`@tailwindcss/vite`,
  CSS-first con `@theme`) con paridad visual verificada contra v3: A/B
  de las 10 vistas en navegador headless con la misma data — geometría
  del DOM y árbol de accesibilidad idénticos, diff de píxeles < 1% en
  todas (peor 0.888%, splash 0.003%). Paridades fijadas: paleta v3 (v4
  la regenera en oklch y desplaza el azul de marca), gradientes en
  srgb, line-heights absolutos, padding de inputs de fecha y de celdas,
  cursor de botones y cascada (CSS custom sin capa + `!` en las 3
  variantes que ganaban en v3). Typecheck ✓, suite 86/86 ✓, CI verde
  3/3 y despliegue verificado en producción.

### Pendiente del orquestador

- Flip del proyecto Vercel `construc-hub` (Node 24.x → 26.x): token
  rotado; dashboard o token nuevo.
- Confirmaciones visuales automatizadas en esta sesión: badge de sync en
  producción y cliente de ficha de costo vivo (la homepage del repo App
  da 404 — corregirla queda para F-G).

## [0.8.0] — 2026-12-11

### Añadido

- **F-B.2:** `engines.node >=26.0.0` en `package.json` (raíz) y en las
  tres apps. El `.nvmrc` de la raíz ya fijaba 26; pnpm 12 trata el campo
  como declarativo (`engine-strict` false por defecto). CI verde 3/3 (run
  48707403044) y los tres despliegues de producción reconstruidos y
  verificados tras el push (cambio de `x-vercel-id` 3/3 + HTTP 200;
  `/api/sync/pull` fail-closed 401). La BD de ConstrucHub se despertó
  antes del push para evitar la P1001 de la sesión 6.

### Cambios sin código

- **F-B.1:** cierre por construcción de las importaciones — un solo
  `pnpm-lock.yaml` (importers: raíz + 3 apps), `packageManager
  pnpm@12.28.0` pineado en raíz y apps; el `package-lock.json` restante
  es el del subproyecto Tauri `desktop/`, fuera del workspace y excluido
  de Vercel por `.vercelignore`.

### Pendiente

- Flip del proyecto Vercel `construc-hub` de Node 24.x a 26.x: el token
  de Vercel fue rotado por el orquestador (403 en la API); ajuste de un
  minuto en el dashboard (Settings → General → Node.js Version) o vía
  API con un token nuevo.

## [0.7.0] — 2026-12-11

### Añadido

- **F-A.7:** CI unificada en la raíz (`.github/workflows/ci.yml`): matriz por
  app (construchub, preconsnav, control-obra-cuba) con filtros Turbo sobre
  los scripts que cada app define y corre en verde — lint + typecheck + test
  + build (preconsnav), typecheck + test + build (control-obra) y build
  (construchub; su lint llega con F-B.7) — en cada PR y push a `main`.
  pnpm 12.28.0 desde `packageManager`, Node 26 según `.nvmrc` con caché del
  store, `--frozen-lockfile` y variables dummy (nunca secretos). Primera
  ejecución verde 3/3 (run 48704679716). **Con esta sección la fase A queda
  completa** (F-A.8 estaba cubierta desde F-A.1/A.2).

### Corregido

- CI (iteración n.º 1 → n.º 2): bun en la celda de construchub con
  `oven-sh/setup-bun@v2` — su postbuild tolerante (`scripts/postbuild.ts`)
  necesita bun y los runners de GitHub no lo traen preinstalado (exit 127 en
  el run n.º 1; el sandbox de desarrollo y las imágenes de Vercel sí lo
  tienen).
- README raíz al día: había quedado en la era F-A.4; ahora registra F-A.5,
  F-A.6, F-0.3 y F-A.7 con la fase A completa.

## [0.6.0] — 2026-12-10

### Añadido

- **F-A.6:** los tres proyectos Vercel (`construc-hub`, `preconsnav`,
  `control-obra-cuba`) repunteros a este monorepo (rama `main`) con Root
  Directory `apps/<app>`; los tres despliegues de producción sirven desde
  `main` (READY + HTTP 200 verificados; `/api/sync/pull` de control-obra
  sigue fail-closed 401). Los repos originales quedan intactos como rollback.
  Cada push a `main` despliega los tres proyectos; Vercel cancela los no
  afectados por el cambio (con Turbo detectado).
- **F-0.3:** volcados con SHA-256 de las 4 bases Neon del plan (ConstrucHub DB,
  preconsnav, control-obra-cuba, Calculo de Materiales DB) más la base de
  ficha de costo, con **restauración de prueba 5/5** en un clúster PostgreSQL
  18 local (tablas y filas contadas). Los archivos y su manifiesto se entregan
  al orquestador; no se suben al repo.

### Corregido

- `apps/preconsnav/package-lock.json` retirado (`66f0375`; llegó con el subtree
  de F-A.4): su presencia en el Root Directory hacía que Vercel dejara de
  usar el par raíz `pnpm-lock.yaml` + `packageManager` y el build de preconsnav
  corriera con un pnpm heredado incompatible con Node 26 (ERROR dos veces). El
  lockfile raíz queda como el único del monorepo, como establecía F-A.5.
- `packageManager` fijado a `pnpm@12.28.0` en los package.json de las tres
  apps (`c6605de`): detección determinista del gestor en cada Root Directory.

## [0.5.0] — 2026-12-10

### Añadido

- **F-A.5:** importación de Control de Obra v1.4.1 con TODO su historial git (21
  commits, punta `ab22d30`) a `apps/control-obra` mediante `git subtree` (merge
  `e22e4ed`) e integración en el workspace: lockfile con sus dependencias y
  **doble lockfile resuelto** (`bun.lock` y `package-lock.json` fuera del módulo,
  como exige el plan). `pnpm-workspace.yaml` y `turbo.json` sin cambios (la entrada
  `esbuild` de F-A.4 ya cubre cualquier versión y el build de Vite del módulo no
  consume variables de entorno). Verificación completa: `turbo run build` 3/3
  exitosos (control-obra + regresión de construchub y preconsnav), reejecución
  FULL TURBO (182 ms); funciones `/api` tipadas por `tsc -b` y compiladas con
  esbuild; suite del módulo 86/86 en verde. **Fase A completa** — las tres apps
  viven en el monorepo y F-A.6 (repuntero de Vercel) queda habilitada.

## [0.4.0] — 2026-12-10

### Añadido

- **F-A.4:** importación de PreconsNav v0.11.0 con TODO su historial git (32
  commits, punta `18f7414`) a `apps/preconsnav` mediante `git subtree` (merge
  `f699935`) e integración en el workspace: lockfile con sus dependencias y
  `esbuild@0.28.2` (vía vitest) clasificado en `pnpm-workspace.yaml`
  (`permissions`). `turbo run build` del workspace completo: 2/2 exitosos
  (preconsnav + regresión de construchub), con caché en la reejecución (FULL
  TURBO). El método verificado en F-A.3 se reutilizó sin cambios estructurales.

## [0.3.0] — 2026-12-10

### Añadido

- **F-A.3:** importación de ConstrucHub v1.44.0 con TODO su historial git (179
  commits, punta `4c6536e`) a `apps/construchub` mediante `git subtree` (merge
  `e4ac452`) e integración en el workspace (`868307b`): lockfile con sus
  dependencias, `turbo.json` con las variables del task `build` declaradas
  (`env`) y `pnpm-workspace.yaml` con la clasificación `allowBuilds` +
  `permissions` de pnpm 12. Build verificado: `turbo run build
  --filter=construchub` verde y con caché (FULL TURBO en la segunda ejecución).

### Cambiado

- `packages/prueba` retirado: su función de verificación del andamiaje la cumple
  ya la primera aplicación real del workspace.

### Cerrado (fuera del monorepo)

- **F-0.4:** PR n.º 1 de `Ficha-de-Costo-Cuba` fusionado (`2313eae`): la API de
  fichas exige la cabecera `x-service-secret` (fail-closed 503 sin
  `FICHA_SERVICE_SECRET`; 401 con la cabecera incorrecta; `/api/health` abierto).
  Variables configuradas en Vercel antes del merge y verificación desde
  internet: 401 sin credencial / 200 con credencial; el bundle del cliente en
  producción ya envía la cabecera.

## [0.2.0] — 2026-12-10

### Añadido

- **F-A.2:** andamiaje pnpm + Turborepo: `pnpm-workspace.yaml` (`apps/*` +
  `packages/*`), `turbo.json` (tareas `build`/`lint`/`typecheck`/`test` con caché),
  `.npmrc` (`engine-strict=true`), `package.json` raíz (pnpm 12.28.0,
  turbo ^2.11.14) y lockfile raíz `pnpm-lock.yaml` versionado. El paquete de
  verificación temporal `packages/prueba` (se retira en F-A.3) acredita el criterio
  «turbo run verde con caché»: cache hit y banner FULL TURBO en la segunda ejecución.

### Cambiado

- **F-A.1:** la estructura base quedó publicada en `main` (commit `ada287a`, 13
  archivos). El bloqueo de la sesión 1 (la integración del agente no podía crear
  repos) se resolvió con las credenciales de trabajo facilitadas por el orquestador:
  el repositorio se creó por API y la sección está cerrada.

### Cerrado (fuera del monorepo)

- **F-0.1:** PR n.º 1 de `control-obra-cuba` fusionado (`ab22d30`, v1.4.1), variables
  `SYNC_SERVICE_SECRET`/`VITE_SYNC_SECRET` configuradas en Vercel y verificación
  desde internet completada: 401 sin credencial, 200 con credencial. Pendiente solo
  la confirmación visual del badge de sync por el orquestador.

## [0.1.0] — 2026-12-10

### Añadido

- **F-A.1:** creación del monorepo con la estructura base: `apps/`, `packages/` y `docs/`.
- Documentación fundacional importada: informe de Fase 1 (`docs/investigacion/`),
  plan de ejecución de Fase 2 y Adenda 1 con la valoración de Ficha de Costo Cuba
  (`docs/planificacion/`).
- Bitácora de desarrollo inicializada con la primera sesión de la Fase 3
  (`docs/bitacora/2026-12-10-fase-3-sesion-1.md`).
- ADR-0001 (creación del monorepo, Estrategia C) y ADR-0002 (valoración del quinto
  módulo, propuesto).
- Directrices de trabajo del repositorio (`AGENTS.md`).

### En curso (fuera del monorepo)

- **F-0.1:** PR n.º 1 en `control-obra-cuba` protege los endpoints de sincronización
  con autorización de servicio (pendiente: variables de entorno en Vercel, CI verde
  y fusión del orquestador).

---

*Formato de entradas: los cambios desplegables de cada app se listan también en el
CHANGELOG de la app correspondiente con su versión interna.*
