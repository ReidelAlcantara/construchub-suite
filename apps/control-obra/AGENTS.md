# AGENTS.md — Directivas de desarrollo · Control de Obra Cuba

> App de control de obra y certificaciones PRECONS III para el inversionista (Cuba).
> Repo: `ReidelAlcantara/control-obra-cuba` (privado) · Propietario: **Reidel Alcantara Castellano**.

## 1. Qué es este proyecto

El inversionista registra obras contratadas, importa los presupuestos PRECONS III
(contrato + suplementos) que presenta el constructor, y va importando
certificaciones. La app **descuenta automáticamente** los saldos y **detecta
excesos** (actividades certificadas por encima de los volúmenes contratados +
suplementados), reportando cuántas actividades se exceden y por qué valor (CUP).

## 2. Stack (no cambiar sin acordar con el propietario)

| Capa | Tecnología |
|---|---|
| Frontend | React 19 + TypeScript + Vite 6 + Tailwind CSS 3 (design system glass propio en `src/index.css`) |
| BD local (offline-first) | IndexedDB vía **Dexie 4** (`src/db.ts`) — fuente de verdad del cliente |
| Sincronización | Cola de ops en Dexie + API serverless en Vercel (`api/sync/*`) + **Neon Postgres** |
| Parser Excel | SheetJS (`xlsx`) — parser PRECONS III propio en `src/importador/parser.ts` |
| PWA | `public/manifest.webmanifest` + `public/sw.js` (cache-first shell) |
| Tests | Vitest (`tests/`) — **86 tests con los Excel reales del usuario** |
| CI/CD | GitHub Actions (`.github/workflows/ci.yml`, `cd-deploy.yml`) → Vercel |

## 3. Reglas de dominio (la biblia del negocio)

Estas reglas están testeadas en `tests/motor.test.ts`. NO cambiarlas sin entender el impacto:

1. **Techo por código RC**: el presupuesto máximo de una actividad es la SUMA de
   todos los volúmenes con ese código en la obra (contrato + todos los
   suplementos), sin importar etapa ni listado. El constructor certifica por
   código de actividad; puede repetirlo en varios listados (Puente, Ranchón…).
2. **Cantidades acumuladas**: PRECONS certifica cantidades ACUMULADAS, no
   incrementales. El exceso se mide: `acumulado (previas + esta) > techo`.
3. **Renglones vs suministros**: solo los renglones RC/UO (código de 6 dígitos,
   sin código de suministro en la columna B) son certificables. Los suministros
   (código de 7-10 dígitos) son materiales anidados que se importan pero no se
   certifican solos.
4. **Totales PRECONS**: "Total Etapa" = solo renglones; "Total General (Obra)" =
   renglones + suministros. El importador valida su suma contra el total del
   archivo con ±2% y avisa si difiere.
5. **Análisis retro-vigente (v1.3.0)**: el análisis de excesos de una
   certificación se congela como snapshot al importar, PERO se re-verifica
   contra el presupuesto VIGENTE cuando llegan suplementos/normativa
   posteriores (`reanalizarCertificacionesObra`): una certificación presentada
   antes de un suplemento se descuenta y verifica contra ese suplemento
   aunque haya llegado después. El techo por código RC es siempre contrato +
   TODOS los suplementos vivos, sin importar el orden de presentación.
6. **Moneda única**: CUP, sin conversión.

## 4. Estructura del repo

```
src/
  shared/types.ts        # Modelo de dominio compartido (cliente+servidor)
  db.ts                  # Esquema Dexie (IndexedDB) + uuid helpers
  format.ts              # Formateadores es-CU (money, qty, pct, fecha)
  router.ts              # Router hash minimalista (#/obras/:id/:tab, #/config)
  domain/motor.ts        # Saldos, excesos, resúmenes, alertas al límite ≥90% (LÓGICA PURA, testeada)
  domain/catalogo.ts     # Catálogo de configuración (listas desplegables)
  domain/exportar.ts     # Exportación de la hoja de resumen a Excel (5 hojas, SheetJS)
  importador/parser.ts   # Parser inteligente Excel PRECONS III (fuzzy + detección tipo)
  importador/orquestador.ts  # Aplica parseos a Dexie + matching + reanálisis retro
  sync/engine.ts         # Cola de sincronización offline-first (push/pull LWW)
  views/                 # UI glass: Splash, Obras, ObraNueva, ObraDetalle, Importar,
                         #   Configuracion (catálogos), ReporteImprimible (hoja de
                         #   resumen para PDF/papel), TopBar, NovedadesDialog
  App.tsx / main.tsx / index.css
  servidor/sync/logica.ts     # Núcleo LWW puro (reglas del push + serialización del pull)
  servidor/sync/repo-prisma.ts # RepoSync sobre el cliente Prisma generado
  servidor/sync/db.ts         # Cliente Prisma singleton (PrismaNeonHttp)
api/
  sync/push.ts           # POST /api/sync/push (idempotente, LWW por rev) — Prisma 7 (F-B.6)
  sync/pull.ts           # GET /api/sync/pull?since=... — mismo contrato de red
prisma/
  schema.prisma          # Las 8 tablas como esquema Prisma 7 (rev/deleted LWW)
  migrations/0_init/     # Baseline verbatim del esquema de producción (+ índices parciales)
tests/
  parser.test.ts         # Tests contra los Excel REALES del usuario (+ detección tipo)
  motor.test.ts          # Saldos/excesos/resúmenes + verificación retroactiva
  alertas-export.test.ts # Alertas al límite ≥90% + exportación Excel (86 tests en total)
  changelog.test.ts      # Consistencia de versiones
  orden-sync.test.ts     # Orden FK de la cola de sync
  fixtures/              # Copias de los Excel reales (contrato, supl 1-2, certs, tabla)
docs/
  BIBLIA-DE-DESARROLLO.md   # Registro histórico de todo el proceso (obligatorio mantenerlo)
  ARQUITECTURA.md           # Decisiones técnicas y flujo de datos
  IMPORTADORES.md           # Semántica del formato PRECONS III y matching
  DESPLIEGUE.md             # Vercel + Neon + CI/CD paso a paso
.github/workflows/       # ci.yml (tests+build) y cd-deploy.yml (deploy)
```

## 5. Comandos

```bash
npm install         # dependencias
npm run dev         # desarrollo (http://localhost:5173)
npm test            # vitest (debe pasar SIEMPRE antes de commit)
npm run typecheck   # tsc --noEmit (debe pasar SIEMPRE)
npm run build       # build producción a dist/
npm run preview     # servir dist/ localmente
```

## 6. Reglas de contribución (obligatorias)

1. **Commits**: autoría del propietario (`Reidel Alcantara Castellano
   <reidelalcantarac@gmail.com>`) con coautoría del agente (Vercel free lo exige
   para no fallar el deploy desde la API):
   ```
   git commit --author="Reidel Alcantara Castellano <reidelalcantarac@gmail.com>" \
     -m "feat: descripción" \
     -m "Co-authored-by: ZCode <zcode@z.ai>"
   ```
   Prefijos conventional: `feat:`, `fix:`, `docs:`, `test:`, `chore:`, `refactor:`.
2. **Antes de cada push**: `npm test` + `npm run typecheck` + `npm run build`
   en verde. CI lo verifica igual, pero no subas nada roto.
3. **Nada de datos sensibles en el repo**: los tokens (GitHub, Vercel, Neon)
   viven SOLO en variables de entorno locales / secrets de GitHub / Vercel.
   Jamás commitear `.env`, tokens o connection strings.
4. **Excel del usuario**: los archivos reales viven en `tests/fixtures/` como
   fixtures de test. No subir presupuestos nuevos sin pedir permiso; si el
   propietario rota datos, actualizar fixtures y tests.
5. **Cambios de esquema** (F-B.6): si se toca `src/shared/types.ts` o
   `prisma/schema.prisma`, bump de `this.version(n)` en `src/db.ts` (migración
   Dexie) + migración Prisma versionada (`pnpm db:migrate` en local → commit →
   el historial de `prisma/migrations/` es la fuente de verdad; la BD de
   producción arrancó con el baseline `0_init`) + documentar en
   `docs/BIBLIA-DE-DESARROLLO.md`. La BD real NO se toca con `db push` desde
   el build; los índices parciales y de expresión viven SOLO en SQL crudo del
   baseline (drift conocido de `migrate diff`).
6. **UI**: seguir el design system glass de `src/index.css` (clases `.glass`,
   `.btn-primary`, `.input-glass`, `.table-glass`, `.badge-*`). Todo texto en
   español de Cuba. Formato monetario siempre `money()` de `src/format.ts`
   (es-CU, tabular-nums).
7. **Tests primero**: cualquier cambio en `domain/` o `importador/` debe incluir
   o actualizar tests con datos verificables.
8. **Docs vivas**: todo cambio relevante se registra en
   `docs/BIBLIA-DE-DESARROLLO.md` (qué, por qué, fecha).
9. **Versiones**: todo cambio desplegable lleva bump de `APP_VERSION` en
   `src/changelog.ts` (semántico MAJOR.MINOR.PATCH) + entrada nueva al inicio
   de `CHANGELOG` (título corto, 1-6 novedades en lenguaje de usuario de una
   línea, `detalles` técnicos opcionales). Al abrir la app tras el deploy, los
   usuarios ven el diálogo de novedades una sola vez; el chip `vX.Y.Z` del
   TopBar lo reabre con todo el historial. `tests/changelog.test.ts` valida
   formato y orden — mantenerlo verde.

## 7. Sincronización offline-first (resumen técnico)

- Toda escritura va a Dexie y encola una `SyncOp` (`src/sync/engine.ts`).
- Push por lotes (200 ops) a `/api/sync/push`; idempotente por `opId`; LWW por
  `rev` (mayor rev gana).
- Pull delta (`/api/sync/pull?since=lastPullAt`) trae cambios de otros
  dispositivos; merge LWW local.
- Auto-sync: al abrir/visible, al volver la red, cada 60s. La UI muestra
  online/offline/pendientes en el badge superior.
- Neon se suspende tras inactividad (free plan): el primer request puede tardar
  ~500ms extra; la cola reintenta sola.

## 8. Límites conocidos del plan free (a vigilar)

- **Neon free**: 0.5 GB storage, 190 compute-hours/mes, autosuspend. Para
  decenas de obras es de sobra.
- **Vercel free (Hobby)**: 100 GB bandwidth/mes, serverless 10s/invocación.
  El push de 800 ops tarda ~2-4s: OK. Si crece, trocear en el cliente.
- **IndexedDB**: sin límite duro práctico para este volumen (obras de ~500 KB).

## 9. Plataformas objetivo

- **Web/PWA** (producción en Vercel): funciona offline tras primera visita;
  instalable en Windows (Edge/Chrome → "Instalar app"), Android e iOS.
- **Escritorio Windows**: usar la PWA instalada (Edge/Chrome) — es el camino
  soportado sin añadir Electron/Tauri. Si más adelante se quiere un .exe
  nativo, empaquetar con Tauri usando el mismo `dist/`.
