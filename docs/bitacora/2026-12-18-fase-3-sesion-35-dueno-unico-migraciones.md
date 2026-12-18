# Bitácora Fase 3 · Sesión 35 — 2026-12-18

## Dueño único de migraciones: el esquema viaja con el shell (hallazgo 3 del informe de integraciones)

- **Sección:** horizonte corto plazo del informe de integraciones
  (hallazgo n.º 3, severidad media) — cierre del último hallazgo
  pendiente del plan de acción. Prerrequisito cumplido esta sesión:
  la llave de Neon entregada autentica (la de la sesión 34 no).
- **Alcance:** `apps/plataforma/prisma/migrations` (dueño único del
  esquema consolidado), `apps/plataforma/vercel.json`,
  `apps/construchub/vercel.json`, `apps/construchub/prisma/migrations`
  (coherencia de bytes de fd12), `AGENTS.md` (regla 8), README del
  shell, `versions.ts` ×2, `package.json` del legacy, CHANGELOG.

## El problema (por qué)

Las migraciones de la base consolidada vivían en `apps/construchub` y
solo viajaban a producción por el build del despliegue legacy
(`construc-hub`: `vercel.json` con `npx prisma migrate deploy`), mientras
el código que CONSUME el esquema vive en el shell. Dos consecuencias:

1. **Ventana de desalineación:** un cambio de esquema puede quedar
   «verde» en CI y aun así dejar al shell sirviendo datos desalineados
   durante la ventana entre despliegues — y a la inversa: el hotfix del
   16-12 demostró que una app (el shell) puede necesitar migrar la base
   que otra app (el legacy) consume.
2. **El replay de bases nuevas (CI/E2E) reproducía los esquemas físicos
   pero NO las vistas puente:** la CI era ciega al riesgo P2022 que
   rompió el login del dueño.

## La evidencia (qué se leyó de producción — novedad de la sesión)

Con la llave de Neon se operó por la **API de Neon** (requiere `org_id`
— la cuenta está migrada a organizaciones; el token va como `Bearer`):

- Proyecto: **«construchub suite db»** (`delicate-recipe-99057877`,
  org `org-gentle-term-14196999`, rama única `production`,
  endpoint `ep-divine-sound-bdaaoicr`, base `neondb`, PG 18.7).
- **Ledger real de producción** (`public._prisma_migrations`, 9
  registros): exactamente el histórico de `apps/construchub`. Las tres
  migraciones del shell (`0_init_auth`, `20261213000000_controlobra`,
  espejo fd12) **nunca se aplicaron a producción** — solo replayaban en
  CI/local. El baseline de obra llegó a producción por F-D.6 con
  `migrate resolve` y SQL crudo, fuera de cualquier ledger.
- **Hallazgo forense — el accidente de fd12:** el checksum de fd12 en
  el ledger (`8eb9bbc7…`) NO coincide con el archivo actual del legacy
  (`bb3711b8…`). Git lo explica: es el checksum de la versión
  **original** del PR #15 (commit `5889abf`, con `TIMESTAMPTZ(6)…now()`);
  el push `68570b5` del MISMO PR editó el archivo (TIMESTAMPTZ→
  TIMESTAMP(3)) y un **deploy de preview lo aplicó a producción** entre
  ambos (los env vars del proyecto comparten la misma `DATABASE_URL`
  en preview y producción — por eso el shell tiene `targets:
  production,preview`). `migrate deploy` nunca re-verifica lo aplicado:
  la divergencia quedó invisible hasta hoy. La columna física real en
  producción es `timestamptz(6)`. **Acción correctiva incluida:** el
  archivo del legacy se revierte a los bytes originales (coherencia
  ledger↔repo restaurada) y esa es la versión que viaja al shell.
- **Topología física verificada:** identidad en `auth` (5 tablas),
  negocio de gestión en `construchub`, inversionista en `controlobra`
  (8 tablas: obras, suplementos, partidas, certificaciones,
  lineas_cert, conceptos_normativa, config_items, sync_log), normativa
  en `precons`, y **56 vistas puente en public** — las 13 que el
  cliente del shell lee sin calificar (5 de identidad con las columnas
  FD-12, 8 de obra) extraídas con sus listas de columnas exactas.

## La decisión (qué se hizo)

1. **El shell es el dueño único.** Su carpeta de migraciones ahora
   contiene el histórico completo:
   - Las **9 migraciones históricas** copiadas byte-exactas del legacy
     (verificado: 9/9 checksums iguales a los del ledger tras la
     reversión de fd12 a sus bytes originales).
   - El **baseline de obra reescrito**: `CREATE SCHEMA/TABLE/INDEX IF
     NOT EXISTS`, tablas **calificadas a `controlobra`**, FK inline —
     no-op contra producción (todo existe), topología correcta en bases
     nuevas. Los tres índices que Prisma no expresa siguen viviendo
     solo aquí (drift conocido).
   - **Nueva `20261218120000_vistas_puente_topologia`:** crea las 13
     vistas puente con las definiciones exactas de producción
     (`CREATE OR REPLACE`: no-op de definición contra producción,
     creación en bases nuevas). Las vistas del esquema precons quedan
     fuera (llegaron con F-D.6 por db push de preconsnav, fuera de
     este histórico — igual que hoy).
   - Retirados los baselines redundantes `0_init_auth` y el espejo
     fd12 del shell: el histórico ya produce esas tablas/columnas en
     el replay de bases nuevas.
2. **`vercel.json`:** el build del shell ejecuta `migrate deploy`
   **solo cuando `VERCEL_ENV=production`** (`[… && npx prisma
   migrate deploy || echo omitido…]`) — los previews jamás vuelven a
   tocar la base: la causa raíz del accidente de fd12 queda cerrada de
   raíz. El legacy pierde el `migrate deploy` (queda `prisma generate +
   next build`): ya no migra.
3. **Contrato documentado:** `AGENTS.md` regla 8 (toda migración nace
   en la carpeta del shell; columna nueva en tabla puenteada → llamar
   `refrescar_vistas_puente()`), README del shell con la operación
   completa, CHANGELOG 0.32.2.

## Los ensayos (evidencia, todos re-ejecutables)

Contra una **rama de ensayo de Neon** hija de `production`
(copy-on-write: copia exacta de producción; producción intacta;
credenciales reseteadas SOLO en la rama; borrada al final):

1. **No-op sobre la copia de producción:** `migrate deploy` del shell
   → solo el baseline de obra (resuelto: era el único hueco del
   ledger) y la nueva de vistas topología. Ledger 9→11, tablas
   intactas (8 controlobra, 5 auth), 56 vistas intactas.
2. **Replay completo sobre la copia vaciada:** 11 migraciones
   aplicadas; topología exacta de producción: 4 esquemas físicos,
   8 tablas controlobra, 5 auth, **13 vistas puente**, columnas
   FD-12 visibles por la vista, lectura sin calificar OK.
3. **Write-through por las vistas** (como el seed del E2E y el sync
   de obra): INSERT de user/account por `public.plataforma_user`
   llega a `auth` con `plan='PRUEBA_30'` y `plan_prueba_desde`
   estampada; INSERT por `public.obras` llega a `controlobra`;
   índice único parcial `uq_supl_obra_numero_vivo` activo (dos
   vivos con el mismo (obra_id, numero) rechazados; un muerto
   coexiste — soft-delete LWW); DELETE por la vista OK;
   `refrescar_vistas_puente()` tolera el estado post-replay.
4. **Local:** replay idéntico contra postgres efímero (zonky 17.12,
   sesiones 14/28/34); `e2e:setup` del shell (migrate deploy + seed
   por Prisma sin calificar) en verde contra esa topología; tests del
   shell 18/18 y del legacy 72/72; lint y typecheck de ambos en verde
   (warnings heredados, ya documentados); build del shell con el
   buildCommand nuevo (VERCEL_ENV=production, BD efímera) en verde y
   `verificar-build-dinamico` OK (las rutas con guard siguen
   dinámicas); caminos negativos del guard verificados (preview y
   sin VERCEL_ENV → migrate omitido).
5. **e2e de navegador:** el Chromium de Playwright está irrecuperable
   en el kernel de este sandbox (binario no ejecutable — `Exec
   format error`, el mismo límite que impide correr turbo aquí). La CI
   de GitHub ejecuta los 11 specs con `--with-deps` en cada PR: es su
   trabajo, no una omisión.

## Incidente del despliegue y corrección en caliente

El primer deploy de producción del shell con el cambio (a748fa1)
terminó en ERROR **antes de construir**: la validación de esquema de
`vercel.json` de Vercel limita `buildCommand` a **256 caracteres** y
el pipeline inline (turbo + dos generate + migrate deploy guardado +
build + verificación dinámica) los excede (~440). **Producción nunca
se vio afectada**: el deploy anterior (8fa7bdf, READY) siguió
sirviendo — el fallo es de validación de configuración, no de base ni
de código.

Corrección: el pipeline completo pasa a un script del repo,
`apps/plataforma/scripts/build-produccion.mjs` (mismo contenido, mismo
guard `VERCEL_ENV=production`, documentado en el propio archivo), y
`vercel.json` queda con la llamada corta (`node scripts
build-produccion.mjs`, 33 caracteres). Ensayado localmente en verde
(generate ×2 → migrate deploy no-op → next build → verificación
dinámica OK) antes de salir.

## Riesgos y mitigaciones

- **El deploy del shell tocará producción una vez** (al fusionar): el
  ensayo 1 lo reprodujo contra la copia exacta — aplica el baseline
  (no-op de objetos) y la migración de vistas (no-op de definición:
  mismas listas de columnas). Si algo fallara, el despliegue anterior
  queda a un rollback de Vercel y el ledger no registra nada parcial
  (transacción por migración).
- **Ventana preview→producción:** si se fusiona código que AÑADE una
  migración, los previews del PR no la aplican (guard VERCEL_ENV) —
  deliberado: los previews comparten `DATABASE_URL` con producción y
  jamás deben migrarla (el accidente de fd12). La CI prueba el replay
  en postgres efímero, no contra la base real.
- **Carpeta del legacy:** se deja intacta y congelada (su e2e:setup
  hace replay de ella en CI). Es histórico; el dueño vivo es la del
  shell. Su único cambio: fd12 revertida a los bytes originales por
  coherencia con el ledger.

## Versionado

- Monorepo `0.32.1` → **`0.32.2`** (endurecimiento infraestructural).
- `apps/construchub` `1.44.2` → **`1.44.3`** (entrada de novedades).
- `versions.ts` (paquete + escritorio): entrada 1.44.3,
  `VERSION_ACTUAL` sincronizada.

## Desviación respecto al plan

Ninguna funcional: ejecución del horizonte corto plazo del informe de
integraciones (hallazgo 3), el último pendiente. Con este cierre, los
ocho hallazgos del informe de integraciones quedan atendidos (1, 2, 4,
5, 6 y 7 en las sesiones 33-34; 3 en esta; 8 era observación de
duplicación ya documentada como decisión de transición). El siguiente
paso del plan sigue siendo la fase F-F (CalcMat + FD-5/FD-6), más el
paso estructural opcional de sentenciar las vistas puente migrando el
cliente a tablas calificadas cuando el orquestador lo apruebe.
