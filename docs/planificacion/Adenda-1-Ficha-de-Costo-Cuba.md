# ADENDA 1 AL PLAN DE FASE 2 — VALORACIÓN DE FICHA DE COSTO CUBA Y ARRANQUE DE FASE 3

**Proyecto:** Fusión de ConstrucHub + PreconsNav + Control de Obra (+ CalcMat Cuba como cuarto módulo; Ficha de Costo Cuba en valoración como quinto)
**Orquestador:** Reidel Alcantara Castellano · **Agente de desarrollo:** GLM 5.3 (z.ai)
**Fecha:** 2026-12-10 · **Estado:** Fase 3 arrancada — F-0.1 ejecutado (PR abierto), F-A.1 listo para subir tras la creación manual del repositorio

> Esta adenda enmienda el plan aprobado de la Fase 2 con tres elementos: (1) el registro de las decisiones del orquestador del 2026-12-10, (2) la valoración de la incorporación de la familia Ficha de Costo —petición expresa del orquestador— con su plan de integración propuesto (fase F-G), y (3) el registro de la primera sesión de ejecución de la Fase 3. Destinada a `docs/planificacion/` del repositorio fusionado junto al plan que enmienda.

---

## 1. Registro de decisiones del orquestador (2026-12-10)

| # | Decisión | Efecto en el plan |
|---|---|---|
| D-1 | **Nombre del repositorio y de la suite confirmado: `construchub-suite`** | Cierra la primera de las dos decisiones pendientes de la Fase 2 (F-A.1). Alineado con la candidata de dominio construchub.cu. |
| D-2 | **Compra del dominio diferida hasta probar la app con la URL de Vercel** | F-D.8 no cambia de contenido ni de dependencias: se ejecutará cuando el orquestador verifique la plataforma unificada en producción (`*.vercel.app`) y dé su conformidad. Ya estaba prevista la operación en .vercel.app como mitigación del riesgo de calendario (sección 13 del plan); esta decisión la hace oficial. |
| D-3 | **Petición de valorar la incorporación de la app Ficha de Costo Cuba** | Reabre parcialmente el alcance fijado en la pregunta 7 de la Fase 1 (que dejó fuera «la familia Ficha de Costo»). Las disculpas del orquestador sobran: la petición es razonable y llega en el mejor momento —antes de F-A—, cuando incorporarla al diseño del monorepo todavía es gratis. Esta adenda la valora y propone su plan (secciones 3-8). |

Alcance tras esta adenda: `dosifica-cuba` sigue fuera; la familia Ficha de Costo entra **a valoración**, con la app web `Ficha-de-Costo-Cuba` como candidata canónica y los otros dos repos de la familia como satélites (sección 4).

---

## 2. Inventario de la familia Ficha de Costo (verificado por API, 2026-12-10)

La familia son **tres repositorios privados** en la cuenta, no uno. Se inventariaron los tres con sus fechas, contenido y despliegues.

| Repo | Creado / último push | Qué es | Dominio declarado | Estado |
|---|---|---|---|---|
| `Ficha-de-Costo-Telegram` | 2026-04-07 / 2026-04-07 | Mini App de Telegram + bot con webhook (`/api/telegram`), CRUD `/api/cost-sheets`, Next.js **15**, Prisma con **5 modelos normalizados** (CostSheet, RawMaterial, DirectLaborItem, EquipmentUsage, OtherDirectCost), guía de despliegue con Root Directory `app/` | ficha-de-costo.vercel.app | Sin proyecto visible en el equipo de Vercel (por verificar si el dominio sigue vivo) |
| `Ficha-de-Costo-Cuba-App` | 2026-04-09 / 2026-04-15 | Variante «para miniapp de Telegram y escritorio»: incluye `src-tauri` (Tauri), `vercel.json` propio, carpetas de configuración de múltiples agentes IA | ficha-de-costo-cuba-app.vercel.app | Ídem |
| **`Ficha-de-Costo-Cuba`** | **2026-07-13 / 2026-07-14** | **La app web principal**: cálculo automatizado de fichas de costos y gastos según la **Resolución 148/2023 del MFP** (GOC-2023-593-O64) | ficha-de-costo-cuba.vercel.app | **Proyecto Vercel verificado y vivo** (`ficha-de-costo-cuba`, última actualización 2026-07-14) |

**Criterio de canonicidad propuesto:** `Ficha-de-Costo-Cuba` es la más reciente (5 meses más nueva que los otros dos), la única con despliegue verificado en el equipo, la más completa funcionalmente y la de pila más cercana a la suite. Los otros dos son experimentos/variantes de la misma idea (miniapp + escritorio) y quedan como satélites archivables, igual que los envoltorios de las otras apps.

---

## 3. Auditoría técnica de Ficha-de-Costo-Cuba (la canónica)

**Qué hace:** calcula la ficha de costos y gastos de un producto o servicio conforme al Anexo I de la Res. 148/2023 MFP: modelo de **11 filas** (Gasto Material → Salario Directo → Gastos Asociados con coeficiente tope ≤1,5× producción / 1,0× servicios → Gastos Generales y de Administración → Distribución y Ventas → Total de Costos y Gastos → Costo Unitario → Utilidad con tope ≤10 %/15 %/30 % → **Precio Mayorista** → Margen Comercial ≤30 % → **Precio Minorista Final** con impuesto sobre ventas), con **validaciones en tiempo real de los topes normativos**, **6 plantillas por sector** (Gastronomía, Transporte, Servicios, Comercio, **Construcción** y vacía), dashboard con KPIs y gráficos, importación/exportación JSON, generación de PDF e impresión A4, modo oscuro y PWA instalable.

| Aspecto | Detalle |
|---|---|
| Framework | Next.js 16.1 (App Router), React 19, TypeScript 5 |
| Estilos | Tailwind CSS 4 + shadcn/ui (Radix completo, New York) |
| Estado | Zustand (persist) + TanStack Query/Table |
| Base de datos | Neon PostgreSQL + **Prisma 6.11**; persistencia **dual**: Neon (`USE_DATABASE=true`) + localStorage offline |
| Esquema | **1 modelo** (`FichaCosto`: `data Json` + columnas indexadas de metadatos: nombre/código de producto, entidad productora, actividad económica, fecha, validez cacheada, advertencias, plantilla de origen). El más compacto de todo el ecosistema |
| API | `/api/fichas` (GET lista, POST upsert, DELETE por id), `/api/fichas/export`, `/api/fichas/import`, `/api/health` |
| Extras | next-intl, Recharts, framer-motion, sonner, react-hook-form + zod, dnd-kit, z-ai-web-dev-sdk |
| Auth | **next-auth 4.24 declarado en `package.json` pero sin flujo de login visible en la app pública** — auth real pendiente de confirmar/cablear |
| Gestor | Bun (`bun.lock`); sin CI (no hay workflows); sin tests |
| Normativa citada | Res. 148/2023 MFP, Decreto 24/2020, Ley 113/2012 (impuesto sobre ventas), Res. 441/2013 (histórica) y **Res. 173/2025 MICONS** (KGA de obra) para la plantilla de Construcción |

### 3.1 Hallazgos de seguridad e higiene (a resolver en la integración)

1. **API sin autenticación (hallazgo urgente, mismo tipo que el F-0.1 de control-obra-cuba).** Verificado en el código de `src/app/api/fichas/route.ts`: `GET /api/fichas` devuelve **todas** las fichas con sus datos completos; `POST` escribe cualquiera; `DELETE?id=…` borra cualquiera. Si la app en producción tiene `USE_DATABASE=true`, los datos de costos de la entidad están expuestos a quien descubra la URL. Mitigación propuesta: **nueva sección F-0.4** (sección 7).
2. **`prisma db push` como práctica** (`db:push` en scripts, sin migraciones versionadas): el mismo patrón de riesgo que se corrige en ConstrucHub (F-B.5).
3. **Dependencias declaradas sin usar**: `@prisma/adapter-neon` y `@neondatabase/serverless` constan en `package.json`, pero `lib/db.ts` instancia `PrismaClient` directo — o se cablea el adaptador HTTP (objetivo de convergencia) o salen del paquete.
4. **next-auth sin uso aparente**: se sustituye por Better Auth de plataforma en el montaje (F-G.3).
5. **Residuos de plantilla**: `.zscripts/` y `Caddyfile` (autohospedaje abandonado) en la raíz.
6. **Quinta base Neon sin identificar**: la app declara conexión propia (`fichacosto` en su guía), pero la Fase 1 inventarió 4 bases en uso. El orquestador debe confirmar desde el dashboard de Neon si la app corre hoy con base o solo en localStorage; en cualquier caso, su base (si existe) se suma a la consolidación de F-D.6 y a los respaldos de F-0.3.

---

## 4. Matriz de compatibilidad con el ecosistema

| Aspecto | Ficha de Costo Cuba | ConstrucHub | PreconsNav | Control de Obra |
|---|---|---|---|---|
| Framework | Next.js 16.1 ✓ | Next.js 16.1 ✓ | Next.js 16.0 ✓ | **Vite 6 (SPA)** |
| React / TS | 19 / 5 ✓ | 19 / 5 ✓ | 19.2 / 5.9 ✓ | 19.3 / 5.7 ✓ |
| Estilos | Tailwind 4 + shadcn ✓ | Tailwind 4 + shadcn ✓ | Tailwind 4 + propios | **Tailwind 3** |
| ORM | Prisma 6 + Neon ✓ | Prisma 6 + Neon ✓ | Prisma 7 + adaptador HTTP | **SQL crudo** |
| Estado | Zustand + TanStack ✓ | Zustand + TanStack ✓ | Dexie | Dexie |
| i18n / gráficos | next-intl / Recharts ✓ | next-intl / Recharts ✓ | — | — |
| Offline | localStorage (dual) | PWA server-first | Offline-first (Dexie) | Offline-first (Dexie) |
| Auth | next-auth (declarado) | PIN + JWT | Ninguna | Ninguna |
| Gestor | Bun | Bun | npm | npm + Bun |
| Modelos | **1** | 38 | 5 | 8 tablas |

**Lectura:** la ficha es, técnica y culturalmente, **un clon de la pila de ConstrucHub**. Su integración es la más barata de las cinco apps: 1 modelo Prisma, 4 rutas de API, 1 página + ~10 componentes; todo ya en Next.js 16, Tailwind 4, shadcn y Neon. El esfuerzo de portarla a módulo es una fracción del port de Control de Obra (8 tablas, 9 vistas, Vite→Next).

**Veredicto de viabilidad: alta.** No añade ninguna fricción nueva al plan: consume las normalizaciones ya previstas (Prisma 7 + adaptador HTTP, pnpm, Node 26) y el patrón de satélites ya decidido para Telegram/Tauri.

---

## 5. Valor estratégico para la suite

1. **Cierra el ciclo normativo del nicho.** La suite cubana de la construcción queda completa: presupuestar con precios oficiales (PreconsNav, Res. 173/2025), modelar la ejecución (ModeloPrecons3, Res. 153/2025), controlar y certificar (Control de Obra), gestionar la inversión (ConstrucHub), calcular materiales (CalcMat) y ahora **fijar precios formalmente con ficha de costo aprobable** (Res. 148/2023 MFP). Ninguna solución del mercado cubano ofrece ese ciclo integrado.
2. **Expande la audiencia más allá de la construcción.** Las plantillas de Gastronomía, Transporte, Servicios y Comercio convierten la plataforma en la herramienta de fijación de precios de **cualquier mipyme cubana** — la construcción sigue siendo el nicho central, pero el módulo es una puerta comercial a otros sectores con el mismo despliegue.
3. **Sinergia de datos única (el argumento más fuerte).** El Gasto Material (fila 1) de una ficha de obra puede rellenarse con los **16 847 renglones oficiales** de PreconsNav — una ficha de costo de obra con precios PRECONS III y coeficiente KGA (Res. 173/2025, ya citada en la propia app) que hoy nadie hace integrado. La ficha con la plantilla «Construcción» es el puente natural.
4. **Candidato natural al patrón premium (FD-12).** La ficha de costo es un documento con valor regulado y comercial: encaja en el gating por plan (prueba 30 días → pago) junto a CalcMat.
5. **Costo marginal mínimo.** Llega antes de F-A: el hueco del quinto módulo se diseña desde el esqueleto del monorepo (espacio `fichacosto` en `apps/` y en el esquema de Neon) y no cuesta nada ahora.

---

## 6. Flujos de datos propuestos: FD-13 a FD-16

| FD | Flujo | Descripción | Base |
|---|---|---|---|
| **FD-13** | PreconsNav → FichaCosto | Precios oficiales de renglones y suministros rellenan y validan el Gasto Material (fila 1) de la ficha de obra; desviaciones marcadas como «precio modificado». | Extiende FD-3/FD-4 al quinto módulo |
| **FD-14** | CalcMat → FichaCosto | La lista de compra costeada alimenta el Gasto Material sin re-digitar (la ficha «hermana» del flujo FD-5 hacia el almacén). | Sinergia con FD-5 |
| **FD-15** | FichaCosto → ConstrucHub | El precio mayorista propuesto alimenta `OfertaComercial`/`FacturaComercial` con la ficha oficial adjunta (ofertas del constructor con respaldo normativo). | Nuevo |
| **FD-16** | Catálogo global ↔ FichaCosto | Entidades productoras y actividades económicas normalizadas en el catálogo único (extensión de FD-8). | Extiende FD-8 |

---

## 7. Plan de integración propuesto: F-0.4 + fase F-G

### F-0.4 · Mitigación inmediata de la API abierta de ficha-de-costo-cuba (S; sin dependencias)

Mismo patrón del PR #1 de F-0.1 aplicado a `/api/fichas*`: secreto de servicio por variable de entorno (`FICHAS_SERVICE_SECRET` servidor / `VITE_FICHAS_SECRET` cliente), comparación en tiempo constante, **fail-closed** (503 sin variable, 401 sin cabecera), documentación y verificación desde internet. Puede ejecutarse **ya**, en paralelo con F-0.1, sin esperar al monorepo. La solución definitiva es la sesión de plataforma en F-G.3.

### Fase F-G · Ficha de Costo Cuba como quinto módulo

**Objetivo:** la ficha de costo dentro de la plataforma unificada, con sus datos integrados al ecosistema. **Entrada:** M5 (F-E.1). **Salida: hito M7.**

| ID | Sección | Esfuerzo | Depende de | Resultado verificable |
|---|---|---|---|---|
| F-G.1 | Traslado al monorepo con historial a `apps/fichacosto` | M | patrón F-A | Build verde con historial conservado |
| F-G.2 | Normalización de pila: Prisma 6→7 + adaptador Neon HTTP, fin de `db push` → `migrate deploy`, pnpm, Node 26, CI y tests (Vitest) | M | F-G.1, F-B | CI verde; migración baseline del modelo `FichaCosto` |
| F-G.3 | Montaje en el shell + Better Auth: el módulo vive bajo la sesión de plataforma; la API abierta se cierra con la sesión (retira la mitigación de F-0.4) | M | F-G.1, F-D.3 | Módulo bajo sesión; API rechaza sin sesión |
| F-G.4 | Dataflows FD-13 a FD-16 con feature flag por flujo | L | F-G.3, F-E.1 | E2E por flujo con datos de prueba |
| F-G.5 | Patrón premium: gating del módulo con la identidad única de FD-12 | S | F-G.3, F-E.6 | Prueba 30 días + plan operativo |

Los satélites `Ficha-de-Costo-Telegram` y `Ficha-de-Costo-Cuba-App` se archivan sin tocar (misma política que los envoltorios de las otras apps). F-G puede solaparse parcialmente con F-F (CalcMat) si el orquestador lo aprueba: comparten dependencias de plataforma pero no se bloquean entre sí.

### Impacto en el cuadro de mando y el calendario

| Concepto | Plan original (Fase 2) | Con la adenda |
|---|---|---|
| Secciones | 43 | **49** (43 + F-0.4 + F-G.1–5) |
| Sesiones (rango) | 55–104 | **62–116** |
| Sesiones (central) | ~79 | **~88** |
| Semanas (central, 5 ses/sem) | ~16 | **~17,5** |
| Hitos | M0–M6 | M0–M6 + **M7** (suite de cinco módulos) |
| Camino crítico | F-0 → F-A.2 → F-A.3/4/5 → F-B.4/B.6 → F-C.2 → F-D.1–7 → F-E.3 → F-F | Sin cambios: F-G cuelga de M5, no lo alarga |
| Bases Neon | 4 → 1 consolidada | **5 → 1** (la base de ficha, si existe, entra en F-0.3 y F-D.6) |

---

## 8. Estado de ejecución de la Fase 3 (sesión 1, 2026-12-10)

| Sección | Estado | Detalle |
|---|---|---|
| **F-0.1** · Endpoints de sync protegidos | **Ejecutada como PR #1** | `control-obra-cuba` PR #1 «feat: autorización de servicio en endpoints de sync (F-0.1 — seguridad)»: cabecera `x-sync-secret` con comparación en tiempo constante en `push`/`pull`, fail-closed (503 sin variable, 401 sin cabecera), cliente con `VITE_SYNC_SECRET`, `.env.example` + README documentados, bump v1.4.1 con entrada de changelog (regla §6.9 de AGENTS.md). **Pendiente del orquestador:** (1) crear la clave (`openssl rand -hex 32`), (2) configurar `SYNC_SERVICE_SECRET` y `VITE_SYNC_SECRET` en Vercel **antes** del merge, (3) merge, (4) verificar 401/200 con curl, (5) confirmar badge de sync verde. El orden importa: merge antes de las variables deja el sync fail-closed (seguro, pero caído). |
| **F-0.2** · Rotación de credenciales | **Pendiente del orquestador** (solo él puede) | Checklist: revocar el PAT de GitHub compartido en la Fase 1 y crear uno nuevo de alcance mínimo (Settings → Developer settings); rotar el token de Vercel (Settings → Tokens); el de Neon ya está revocado. La bitácora registra la rotación, nunca los valores. |
| **F-0.3** · Dumps de las bases | **Pendiente del orquestador** (acceso a Neon) | Checklist por base (ConstrucHub DB, preconsnav, control-obra-cuba, Calculo de Materiales y **ficha si existe**): export desde la consola de Neon o `pg_dump` con sha256, restauración de prueba de al menos una en una rama. Si prefiere delegar, puede crear un token de solo-lectura temporal para que el agente lo ejecute y lo revoque después (como en la Fase 1). |
| **F-A.1** · Repositorio y estructura | **Contenido listo; creación manual pendiente** | La integración de GitHub del agente puede push/PR pero no crear repos (403 al crear). El orquestador debe crear `construchub-suite` como **repo privado** en su cuenta (con README inicial o vacío); el agente sube de inmediato la estructura completa: `apps/`, `packages/`, `docs/` (investigación + plan + adenda), `.gitignore` con higiene, `.nvmrc` (Node 26), `AGENTS.md` generalizado, `CHANGELOG.md`, bitácora de la sesión y ADR-0001/ADR-0002. |
| **F-A.2** · pnpm + Turborepo | Siguiente sesión | Requiere F-A.1 publicado. |

**Inventario listo para el push de F-A.1:** estructura completa redactada y verificada localmente (14 archivos); se sube en cuanto el repo exista.

---

## 9. Preguntas para el orquestador

1. **F-G:** ¿Apruebas la incorporación de Ficha de Costo Cuba como quinto módulo con la fase F-G y los flujos FD-13 a FD-16 propuestos?
2. **Canonicidad:** ¿confirmas `Ficha-de-Costo-Cuba` como app canónica y el archivado de los otros dos repos de la familia como satélites?
3. **Neon:** ¿qué base usa hoy la ficha en producción (o corre solo en localStorage)? Confirmar desde el dashboard; se suma a F-0.3 y F-D.6.
4. **F-0.4:** ¿autorizas ejecutar la mitigación de la API abierta de ficha-de-costo-cuba ya (mismo PR de servicio que F-0.1, en el repo de la ficha), sin esperar la aprobación formal de F-G?
5. **Solapamiento:** ¿F-G avanza en paralelo con F-F (CalcMat) tras M5, o estrictamente después?

---

## 10. Verificación de esta sesión (2026-12-10)

- Familia Ficha de Costo: 3 repos localizados y auditados por API (fechas, tamaños, lenguaje, README, esquema Prisma, rutas de API, `lib/db.ts`); proyecto Vercel `ficha-de-costo-cuba` verificado vivo en el equipo (actualizado 2026-07-14); los dominios de los otros dos repos no aparecen como proyectos del equipo.
- control-obra-cuba: `api/sync/push.ts`, `api/sync/pull.ts` y `src/sync/engine.ts` leídos completos; tests revisados (`motor.test.ts` no toca el fetch del motor: el cambio es seguro para la suite de 86 tests); AGENTS.md y `changelog.ts` leídos para cumplir las reglas de contribución (commits con coautoría, bump de versión).
- PR #1 de F-0.1: creado con 6 archivos (diff verificado: +114/−3 en api/sync, src/sync, src/changelog.ts, README, .env.example), sintaxis TypeScript validada (esbuild) y convenciones del repo respetadas.
- F-A.1: intento de creación del repo por API rechazado por el alcance de la integración (403 al crear; push/PR sí permitidos). Contenido completo preparado para el push inmediato.

---

*Adenda producida por GLM 5.3 (agente de desarrollo) para Reidel Alcantara Castellano (orquestador). Se suma al plan de la Fase 2 como documento vivo del monorepo. Con la aprobación de las preguntas de la sección 9, el cuadro de mando pasa a 49 secciones y la suite objetivo a cinco módulos.*
