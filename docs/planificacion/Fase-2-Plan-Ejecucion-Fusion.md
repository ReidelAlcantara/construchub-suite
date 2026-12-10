# FASE 2 — PLAN DE EJECUCIÓN DETALLADO DE LA FUSIÓN

**Proyecto:** Fusión de ConstrucHub + PreconsNav + Control de Obra (+ CalcMat Cuba como cuarto módulo)
**Orquestador:** Reidel Alcantara Castellano · **Agente de desarrollo:** GLM 5.3 (z.ai)
**Fecha:** 2026-12-09 · **Estado:** Fase 2 redactada — pendiente de aprobación para arrancar la Fase 3

> Este plan despliega la Estrategia C aprobada en la Fase 1 (monorepo progresivo hacia plataforma unificada) en **7 fases ejecutables** (F-0 más F-A a F-F) y **43 secciones verificables**, cada una con identificador, esfuerzo, dependencias y criterio de aceptación. Está destinado a convertirse en `docs/planificacion/` del repositorio fusionado y a regir la Fase 3 (desarrollo).

---

## 1. Resumen ejecutivo

La fusión se ejecuta en **siete fases** que van de lo urgente (seguridad) al estado final (suite unificada de cuatro módulos con dominio propio): **F-0** medidas inmediatas de seguridad e higiene; **F-A** esqueleto del monorepo con las tres apps intactas; **F-B** normalización de la pila (pnpm, Node 26, Tailwind 4, Prisma 7); **F-C** extracción de los cinco paquetes compartidos; **F-D** unificación de plataforma (Better Auth, shell, port de Control de Obra, base consolidada, un solo despliegue); **F-E** los doce flujos de datos FD-1 a FD-12; **F-F** integración de CalcMat Cuba como cuarto módulo.

Cada fase termina en un **hito verificable** (M0 a M6) y cada sección se cierra con un criterio de aceptación comprobable y su registro en la bitácora. La producción nunca se interrumpe: las apps siguen desplegándose en cada fase, los proyectos Vercel originales y las bases Neon originales se conservan vivos hasta que el hito siguiente verifique al anterior, y toda la transición se apoya en reverts de PR o re-punteros de proyecto, no en pasos destructivos.

La estimación central del plan es de **unas 79 sesiones de trabajo del agente (rango 55–104)**, lo que a una cadencia de 4 a 6 sesiones por semana da un **escenario central de 16 semanas (rango 9–26)**. El camino crítico pasa por la Fase F-D (port a Next.js, shell, consolidación de base y fusión de despliegues), que concentra 13 a 25 sesiones.

Lo único verdaderamente urgente no espera a nadie: los endpoints `/api/sync/push` y `/api/sync/pull` de control-obra-cuba responden hoy sin autenticación en producción. La sección **F-0.1** los protege y puede ejecutarse en cuanto el orquestador apruebe este plan, independientemente del resto.

**Dos decisiones quedan a confirmación del orquestador** (marcadas en el texto): el nombre del repositorio fusionado (propuesta: `construchub-suite`, alineada con la candidata de dominio construchub.cu) y la fecha de compra del dominio propio (F-D.8, cuando la plataforma esté lista).

---

## 2. Alcance, insumos y método del plan

### 2.1 Insumos

El plan se construye exclusivamente sobre la Fase 1 cerrada: el informe `Fase-1-Informe-Final-Fusion.docx` y su fuente Markdown, el inventario verificado por API el 2026-12-09 (GitHub: 4 repos privados activos; Neon: 3 organizaciones, 12 proyectos, 4 bases independientes; Vercel: 20 proyectos de equipo, 4 de la fusión en producción), las decisiones adoptadas por el orquestador (Better Auth, pnpm + Turborepo, dominio .cu futuro) y los doce flujos de datos formalizados (FD-1 a FD-12). No se incorporan fuentes web nuevas: todo dato factual proviene de la verificación directa de la Fase 1.

### 2.2 Fuera de alcance

Por decisión del orquestador (pregunta 7 de la Fase 1), quedan fuera: `dosifica-cuba` y la familia Ficha de Costo, la creación del bot de Telegram de la Mini App de PreconsNav (compromiso pendiente del propio orquestador) y los envoltorios multiplataforma (Tauri, Capacitor, releases de escritorio), que siguen en sus repositorios satélite actuales. El plan reserva su hueco, pero no los toca.

### 2.3 Convenciones del plan

| Convención | Definición |
|---|---|
| Sección (F-X.N) | Unidad mínima de trabajo con criterio de aceptación verificable; una sesión de trabajo ejecuta una sección completa o parte documentada de una |
| Esfuerzo S | ≤ 1 sesión de trabajo del agente |
| Esfuerzo M | 1–2 sesiones |
| Esfuerzo L | 2–4 sesiones |
| Sesión | Jornada de trabajo del agente que termina con revisión del orquestador y registro en la bitácora |
| Hito (M0–M6) | Criterio de salida de una fase; una fase no se da por cerrada hasta que su hito está verificado |
| Regla de producción | Ninguna app se apaga ni se migra de dominio antes de que el hito siguiente haya verificado el anterior |

### 2.4 Método

Cada fase se describe con: objetivo, criterio de entrada (hito anterior), secciones numeradas con esfuerzo y dependencias, y criterio de salida (hito). El Anexo A consolida las 43 secciones en un cuadro de mando. Las estimaciones son rangos derivados de la escala S/M/L; al cierre de cada fase la bitácora registra la desviación real y el plan se recalibra.

---

## 3. Arquitectura de referencia y estructura del monorepo

La arquitectura objetivo es la aprobada en la Fase 1: **una plataforma Next.js 16 con conmutador de módulos, cinco paquetes compartidos y una sola base Neon con esquemas por módulo**, desplegada en un único proyecto Vercel con Node 26. Las fases F-A a F-F construyen ese estado de forma incremental; nada de lo que se hace en una fase se descarta en la siguiente.

```
construchub-suite/                    # nombre propuesto (F-A.1)
├─ apps/
│  ├─ construchub/                    # módulo de gestión (hoy repo propio)
│  ├─ preconsnav/                     # módulo de consulta PRECONS III
│  ├─ control-obra/                   # módulo del inversionista
│  ├─ calcmat/                        # cuarto módulo (entra en F-F)
│  └─ plataforma/                     # shell unificado con sesión y conmutador (F-D.3)
├─ packages/
│  ├─ ui/                             # tokens glass/neón + componentes base (F-C.3)
│  ├─ sync/                           # diff-pull (catálogos) y cola LWW (F-C.2)
│  ├─ precons-datos/                  # tipos y acceso al PRECONS III (F-C.1)
│  ├─ auth/                           # envoltorio Better Auth (F-C.4)
│  └─ config/                         # ESLint 9, TS estricto, Tailwind 4, Prettier (F-B.7)
├─ docs/
│  ├─ investigacion/                  # informe Fase 1
│  ├─ planificacion/                  # este plan (Fase 2)
│  ├─ bitacora/                       # biblia de desarrollo por secciones
│  └─ adr/                            # decisiones de arquitectura
├─ turbo.json · pnpm-workspace.yaml · .npmrc · .nvmrc
└─ AGENTS.md · README.md · CHANGELOG.md
```

Consolidación de bases (detalle en F-D.6): un único proyecto Neon en us-east-1 con un esquema PostgreSQL por módulo (`construchub`, `precons`, `controlobra`, `calcmat`, `auth`), migraciones versionadas con `prisma migrate` y ramas de Neon para vistas previas. Los cuatro proyectos Neon actuales quedan archivados (no borrados) al cierre del hito M5.

---

## 4. Fase F-0 — Medidas inmediatas de seguridad e higiene

**Objetivo:** cerrar los hallazgos urgentes de la Fase 1 sin esperar al monorepo. **Entrada:** aprobación de este plan. **Salida: hito M0.**

- **F-0.1 Mitigación de los endpoints de sincronización sin autenticación** (S; sin dependencias). Añadir autorización de servicio a `/api/sync/push` y `/api/sync/pull` de control-obra-cuba (secreto compartido por variable de entorno), desplegar y verificar desde internet que sin la credencial responden 401/403 y que la app con credencial sigue sincronizando. Es la mitigación mínima; la solución definitiva es la sesión de plataforma (F-D.1).
- **F-0.2 Rotación de credenciales de trabajo** (S; sin dependencias). Rotar el PAT de GitHub y el token de Vercel que se compartieron en texto plano durante la Fase 1 (el de Neon ya lo revocó el orquestador). Los nuevos tokens operan con el alcance mínimo necesario; la bitácora registra la rotación, nunca los valores.
- **F-0.3 Copia de seguridad inicial de las cuatro bases** (S; sin dependencias). Volcado verificado (dump con sha256) de ConstrucHub DB, preconsnav, control-obra-cuba y Calculo de Materiales DB, con prueba de restauración de al menos una en una rama de Neon. Es la línea base de restauración de todas las migraciones posteriores.

---

## 5. Fase F-A — Esqueleto del monorepo

**Objetivo:** crear el monorepo con las tres apps tal cual están (cero cambio funcional), conservando el historial git, con CI unificada y los tres despliegues de Vercel sirviendo desde el nuevo repositorio. **Entrada:** M0. **Salida: hito M1.**

- **F-A.1 Creación del repositorio y estructura base** (M; —). Repo privado nuevo (propuesta: `construchub-suite`, a confirmar por el orquestador), con `apps/`, `packages/`, `docs/` (se importan los documentos de Fase 1 y 2), `.gitignore` con higiene de carpetas operacionales y `.nvmrc` con Node 26.
- **F-A.2 Andamiaje pnpm + Turborepo** (M; F-A.1). `pnpm-workspace.yaml`, `turbo.json` con pipelines `build`/`lint`/`typecheck`/`test` y caché, `.npmrc`; verificación con un paquete de prueba.
- **F-A.3 Importación de ConstrucHub** (M; F-A.2). Traslado con historial (`git merge --allow-unrelated-histories` o `git subtree`) a `apps/construchub`; las carpetas operacionales de la raíz (`upload/`, `download/`, `tool-results/`) salen del control de versiones; los scripts `bun run` se expresan como scripts npm estándar; build verificado.
- **F-A.4 Importación de PreconsNav** (M; F-A.2). Mismo traslado a `apps/preconsnav`; su `package-lock.json` desaparece en favor del lockfile raíz; build y tests verificados.
- **F-A.5 Importación de Control de Obra** (M; F-A.2). Traslado a `apps/control-obra`; se resuelve el doble lockfile (fuera `bun.lock` y `package-lock.json`); build de Vite y funciones `/api` verificados.
- **F-A.6 Repuntero de despliegues en Vercel** (M; F-A.3/4/5). Cada proyecto Vercel (`construc-hub`, `preconsnav`, `control-obra-cuba`) pasa a construirse desde el monorepo con Root Directory `apps/<app>`, dominios sin cambio. Los repos originales quedan archivados pero intactos: el rollback es volver a apuntar el proyecto a su repo.
- **F-A.7 CI unificada** (M; F-A.2). `ci.yml` en la raíz con filtros Turbo por app (lint + typecheck + tests + build) en cada PR; los workflows existentes de cada app siguen vivos durante la transición.
- **F-A.8 Documentación raíz y bitácora** (M; F-A.1). `AGENTS.md` generalizado desde el estándar de PreconsNav (directrices, commits convencionales en español con coautoría, SemVer), `README.md`, `CHANGELOG.md` enlazado en la app, `docs/bitacora/` inicializada con el registro de secciones y ADR-0001 (creación del monorepo).

---

## 6. Fase F-B — Normalización de la pila tecnológica

**Objetivo:** una sola pila en las tres apps: pnpm, Node 26, Tailwind 4, Prisma 7 con adaptador Neon HTTP, ESLint 9 + Prettier + TS estricto, y migraciones versionadas en lugar de `prisma db push`. **Entrada:** M1. **Salida: hito M2.**

- **F-B.1 pnpm único y lockfile raíz** (S; F-A). Todas las dependencias por el workspace; los builds de Vercel usan pnpm vía corepack.
- **F-B.2 Node 26 en todo** (S; F-A). `.nvmrc` + `engines` en todas las apps; ajuste de los proyectos Vercel que aún van en Node 24 (ConstrucHub).
- **F-B.3 Tailwind 4 en Control de Obra** (M; F-A). Migración 3→4 (configuración en CSS); su design system propio reduce la exposición; verificación visual de las 9 vistas.
- **F-B.4 Prisma 7 en ConstrucHub** (L; F-A). Salto 6→7 con PreconsNav como referencia interna (generador `prisma-client`, `prisma.config.ts`, `@prisma/adapter-neon`); los 38 modelos y 19 enums; verificación con `prisma migrate diff` y migración baseline.
- **F-B.5 Fin del `prisma db push` en el build** (M; F-B.4). El buildCommand de Vercel de ConstrucHub sustituye `prisma db push` + backfill SQL por `prisma migrate deploy`; el backfill se convierte en migración versionada. Cierra el riesgo de producción detectado en la Fase 1.
- **F-B.6 Control de Obra de SQL crudo a Prisma 7** (L; F-A). Las 8 tablas se expresan como esquema Prisma conservando `rev`/`deleted` (LWW), índices únicos parciales sobre filas vivas e idempotencia por `op_id`; pruebas de paridad del push/pull.
- **F-B.7 Configuración compartida de calidad** (M; F-B.1). `packages/config`: ESLint 9 + Prettier + TS estricto; las apps lo extienden; la CI bloquea por lint/typecheck.
- **F-B.8 Arnés de pruebas** (M; F-B.7). Vitest por app y Playwright para E2E de los flujos críticos (sesión de ConstrucHub, sync de PreconsNav, importación de Control de Obra), integrados a la CI de F-A.7.

---

## 7. Fase F-C — Extracción de paquetes compartidos

**Objetivo:** los cinco paquetes compartidos existen y las tres apps los consumen sin cambio visible de comportamiento. **Entrada:** M2. **Salida: hito M3.**

- **F-C.1 `packages/precons-datos`** (M; —). Tipos y acceso de lectura a la jerarquía PRECONS III (2→3→4→5-7 dígitos, 16 847 renglones), con semántica de `versionBase` y tombstones; base de FD-3, FD-4 y FD-11.
- **F-C.2 `packages/sync`** (L; F-C.1). Motor unificado con dos modos: diff-pull (catálogos, patrón maduro de PreconsNav) y cola LWW (transaccionales, patrón maduro de Control de Obra); ambos ya probados en producción, el paquete los generaliza.
- **F-C.3 `packages/ui`** (M; —). Tokens de diseño glass/neón (claro/oscuro) y componentes base compartidos; cada app conserva sus componentes y solo adopta tokens.
- **F-C.4 `packages/auth` (esqueleto)** (M; —). Envoltorio de Better Auth (cliente servidor + tipos) listo para F-D.1; aún no cableado a ninguna app.
- **F-C.5 Consumo real desde las tres apps** (L; F-C.1–F-C.4). Refactor de imports para consumir los paquetes; paridad visual y funcional verificada con las pruebas de F-B.8.

---

## 8. Fase F-D — Unificación de plataforma

**Objetivo:** la plataforma unificada en producción: una app Next.js 16 con sesión Better Auth y conmutador de módulos, los tres módulos montados, una sola base Neon y un solo proyecto Vercel con los dominios antiguos redirigiendo. Es la fase más larga del plan. **Entrada:** M3. **Salida: hito M4.**

- **F-D.1 Better Auth con adaptador Prisma sobre Neon** (L; F-C.4). Instancia de plataforma: tablas de usuario/sesión/cuenta en la base consolidada; los usuarios de ConstrucHub migran de PIN+JWT a correo/contraseña (el PIN sigue válido como credencial de transición); 2FA opcional; PreconsNav permanece público; los endpoints LWW de Control de Obra pasan de la autorización de servicio de F-0.1 a la sesión de plataforma.
- **F-D.2 Port de Control de Obra a Next.js** (L; F-B.6, F-C.2). Las 9 vistas (componentes cliente puros) se montan en App Router; el router propio se mapea a rutas de archivo; `/api` pasa a `app/api`; Dexie y la lógica LWW no cambian (van sobre `packages/sync`); paridad pantalla a pantalla con las pruebas de F-B.8.
- **F-D.3 Shell de plataforma y montaje de PreconsNav** (L; F-D.1). `apps/plataforma`: sesión común, conmutador de módulos y primer módulo montado (PreconsNav, público), en un despliegue paralelo al de las apps mientras dura la transición.
- **F-D.4 Montaje de Control de Obra en el shell** (M; F-D.2, F-D.3). El módulo del inversionista vive bajo la sesión de plataforma.
- **F-D.5 Montaje de ConstrucHub en el shell** (L; F-D.3). El módulo de gestión (38 modelos) entra en el shell; su cron `/api/cron/alertas` (diario 6:00) migra al despliegue de la plataforma.
- **F-D.6 Consolidación de la base Neon** (L; F-D.3). Un proyecto Neon en us-east-1, un esquema por módulo; migración de datos por módulo con dumps de F-0.3 como línea base y checksums antes/después; los cuatro proyectos originales quedan archivados (no borrados) hasta el cierre de M5.
- **F-D.7 Fusión de proyectos Vercel y rewrites** (M; F-D.4/5/6). Un solo proyecto Vercel sirve la plataforma; los dominios actuales (`construc-hub-nine.vercel.app`, `preconsnav.vercel.app`, `control-obra-cuba.vercel.app`) redirigen al nuevo; verificación de límites del plan Hobby (funciones y crons) antes de archivar los proyectos antiguos.
- **F-D.8 Dominio propio** (S; F-D.7). Registro directo ante CUBANIC/nic.cu (Res. 20/2022) del dominio elegido (recomendada: construchub.cu), DNS apuntando a Vercel y alias con HTTPS automático.

---

## 9. Fase F-E — Flujos de datos entre módulos (FD-1 a FD-12)

**Objetivo:** los doce flujos aprobados operativos sobre la plataforma unificada (lectura directa entre módulos, sin APIs entre servicios). Cada flujo queda tras una bandera de funcionalidad (feature flag) para poder revertirlo por flujo. **Entrada:** M4. **Salida: hito M5.**

- **F-E.1 FD-8 · Catálogo global único** (L; F-D.5). Unificación de `ConfiguracionItem` (ConstrucHub) y `config_items` (Control de Obra) en un catálogo compartido de constructores, objetos de obra, ubicaciones e inversionistas, con administración en el shell; es la base de los demás flujos.
- **F-E.2 FD-4 + FD-3 · PRECONS oficial en presupuestos** (M; F-C.1, F-E.1). Los renglones oficiales rellenan `PresupuestoObra`/`ModeloPrecons3` sin digitar precios (FD-4) y validan los precios de presupuestos importados contra el renglón oficial, marcando desviaciones como «precio modificado» (FD-3).
- **F-E.3 FD-1 + FD-2 + FD-9 · Control de certificaciones** (L; F-E.1). La estructura de obras de ConstrucHub llega al módulo del inversionista sin re-digitar (FD-1); la pestaña «Presupuesto y Certificaciones» del detalle de obra muestra contratado vs certificado, % de ejecución, saldos por código RC, alertas al 90 % y tope del concepto 17 (FD-2); las alertas de exceso alimentan el centro de notificaciones con el cron diario existente (FD-9).
- **F-E.4 FD-7 + FD-10 · Cronograma y bitácora** (M; F-E.1). La taxonomía de etapas/brigadas del cronograma CPM normaliza partidas (FD-7); la línea de tiempo unificada de obra incorpora las anotaciones del libro de obra (Res. 742/2000) (FD-10).
- **F-E.5 FD-11 · Escenarios de precios** (M; F-E.2). Recálculo de presupuestos a precios de otra `VersionBase` para simular suplementos y reajustes (what-if).
- **F-E.6 FD-12 · Identidad, roles y plan** (M; F-D.1). Roles por módulo y concepto de plan generalizando el patrón premium de CalcMat (prueba 30 días), preparado para pasarela de pago.

---

## 10. Fase F-F — Integración de CalcMat Cuba

**Objetivo:** el cuarto módulo de primera clase dentro de la plataforma. **Entrada:** M5. **Salida: hito M6.**

- **F-F.1 CalcMat al monorepo** (M; patrón F-A). Traslado con historial de `calcmat-cuba` a `apps/calcmat`.
- **F-F.2 Montaje en el shell** (M; F-F.1, F-D.3). El módulo de cálculo de materiales vive bajo la sesión de plataforma.
- **F-F.3 Migración de NextAuth a Better Auth** (M; F-F.2). Re-hash de contraseñas al primer inicio (decisión de la Fase 1).
- **F-F.4 FD-5 + FD-6 · Vínculos con almacén y cronograma** (L; F-F.2). La lista de compra costeada alimenta `InventarioItem` y `ValeSalida` (FD-5); los materiales requeridos por etapa se muestran junto al cronograma CPM (FD-6).
- **F-F.5 Patrón premium generalizado** (M; F-E.6). Prueba de 30 días y gating por plan operando con la identidad única de FD-12.

---

## 11. Cronograma, hitos y camino crítico

Estimación por fase (suma de las secciones según la escala S/M/L; una sesión S suma 1, M suma 1–2, L suma 2–4):

| Fase | Sesiones (rango) | Escenario central | Semanas (central, 5 ses/sem) |
|---|---|---|---|
| F-0 | 3–3 | 3 | 0,5 |
| F-A | 8–16 | 12 | 2,5 |
| F-B | 10–18 | 14 | 3 |
| F-C | 7–14 | 10 | 2 |
| F-D | 13–25 | 19 | 4 |
| F-E | 8–16 | 12 | 2,5 |
| F-F | 6–12 | 9 | 2 |
| **Total** | **55–104** | **79** | **≈16** |

El escenario central cronológico sitúa el cierre de cada fase en: F-0 en la semana 0,5; F-A en la 3; F-B en la 6; F-C en la 8; F-D en la 12; F-E en la 14,5; y F-F en la 16,5 (a 5 sesiones/semana).

Hitos: **M0** seguridad cerrada (fin de F-0) · **M1** monorepo en producción (fin de F-A) · **M2** pila normalizada (fin de F-B) · **M3** paquetes en uso (fin de F-C) · **M4** plataforma unificada (fin de F-D) · **M5** flujos de datos vivos (fin de F-E) · **M6** suite completa (fin de F-F).

El **camino crítico** es F-0 → F-A.2 → F-A.3/4/5 → F-B.4 y F-B.6 → F-C.2 → F-D.1–F-D.7 → F-E.3 → F-F. La fase F-D concentra el mayor riesgo de calendario (port a Next.js, shell, consolidación de base y fusión de despliegues encadenados); F-B.4/F-B.6 y F-C pueden solaparse parcialmente en el tiempo si el orquestador lo aprueba.

*(El diagrama de Gantt del escenario central y el de arquitectura objetivo están incorporados en la versión formal del documento.)*

---

## 12. Verificación, aceptación y reversión por fase

| Fase | Criterio de salida | Evidencia exigida | Vía de reversión |
|---|---|---|---|
| F-0 | Hito M0 | Pruebas 401/403 desde internet; tokens antiguos revocados; 4 dumps con sha256 y restauración de prueba | No destructivo |
| F-A | Hito M1 | Los 3 proyectos Vercel despliegan verde desde el monorepo; dominios y matriz de rutas sin cambio | Repuntero del proyecto Vercel a su repo original (archivado, intacto) |
| F-B | Hito M2 | CI verde; `prisma migrate diff` limpio; paridad de las 9 vistas y de los flujos de sync | Cambios por PR revertible; bases no consolidadas aún |
| F-C | Hito M3 | Builds verdes consumiendo los paquetes; paridad visual y funcional | Paquetes aditivos; revert de imports |
| F-D | Hito M4 | E2E de sesión y flujos críticos; checksums de datos migrados; dominios antiguos redirigiendo | Proyectos Vercel originales vivos hasta M5; bases Neon originales intactas hasta M5 |
| F-E | Hito M5 | E2E por flujo FD con datos de prueba | Feature flag por flujo |
| F-F | Hito M6 | E2E del módulo y migración de cuentas | Feature flag del módulo |

Regla transversal: ninguna base Neon original se elimina y ningún proyecto Vercel original se archiva hasta que el hito siguiente haya verificado al anterior. El archivo definitivo (bases y proyectos) es una sección de cierre con checklist propio.

---

## 13. Riesgos del plan y mitigaciones

| Riesgo | Prob. | Impacto | Fase(s) | Mitigación |
|---|---|---|---|---|
| Port Vite→Next mayor de lo estimado | Media | Medio | F-D.2 | Port por pantallas con pruebas de paridad; la lógica de dominio (importadores, LWW) no cambia |
| Prisma 6→7 en 38 modelos | Media | Medio | F-B.4 | PreconsNav como referencia; `migrate diff`; migración baseline |
| Pérdida de datos en la consolidación | Baja | Alto | F-D.6 | Dumps F-0.3 + checksums antes/después; bases originales intactas hasta M5 |
| Límites del plan Hobby durante la transición (shell + 3 apps) | Media | Medio | F-D.7 | Verificar límites de funciones/crons al inicio de F-D; la consolidación los reduce |
| Fricción de usuarios en el cambio PIN→Better Auth | Media | Medio | F-D.1 | PIN válido como credencial de transición; migración gradual por usuario |
| Estimación optimista del calendario | Media | Medio | Todas | Rangos S/M/L; recalibrado al cierre de cada fase en la bitácora |
| Dependencia externa del dominio .cu | Media | Bajo | F-D.8 | La plataforma funciona en .vercel.app hasta que el dominio llegue |
| Scope creep en los flujos F-E | Media | Medio | F-E | Cada FD es una sección acotada con criterio de aceptación; lo no listado en FD-1..12 queda fuera |

---

## 14. Recursos, límites de los planes gratuitos y costos

El plan está diseñado para consumir solo planes gratuitos: GitHub (repos privados + Actions con caché de Turborepo), Vercel Hobby (de 4 proyectos vivos a 1 al final, menos funciones y un solo cron) y Neon gratuito (de 4 bases a 1 proyecto con esquemas, liberando capacidad para ramas de vista previa). Los límites vigentes de cada plan se verifican en F-D.7 antes de archivar proyectos, tal como pidió la Fase 1.

Único costo previsto: el dominio propio. La Fase 1 recomendó el registro directo ante CUBANIC/nic.cu (Res. 20/2022, CITMATEL/CITMA); la referencia internacional de revendedores parte de ~1 320 USD/año (Gandi), razón por la que se prefiere la vía directa. El plan no asume ningún otro desembolso.

---

## 15. Conclusiones y arranque de la Fase 3

El plan convierte la Estrategia C en 43 secciones verificables con reglas explícitas de producción siempre viva, evidencia por hito y reversión por fase. La estimación central es de unas 79 sesiones (rango 55–104) y ~16 semanas a cadencia de 5 sesiones/semana, con F-D como camino crítico.

El arranque de la Fase 3 no requiere más que la aprobación de este plan: la primera sesión ejecuta **F-0.1** (proteger los endpoints públicos de control-obra-cuba), seguida de F-0.2 y F-0.3, y la primera sesión de F-A confirma con el orquestador el nombre del repositorio (`construchub-suite` propuesto). Cada sesión posterior ejecuta una sección de este plan, registra la bitácora y cierra con la revisión del orquestador.

---

## Anexo A. Cuadro de mando de secciones (43)

| ID | Sección | Esfuerzo | Depende de | Resultado verificable |
|---|---|---|---|---|
| F-0.1 | Endpoints de sync protegidos | S | — | 401/403 sin credencial; app sincroniza con credencial |
| F-0.2 | Rotación de GitHub y Vercel | S | — | Tokens antiguos invalidados; nuevos con alcance mínimo |
| F-0.3 | Dumps de las 4 bases | S | — | 4 volcados con sha256; restauración de prueba |
| F-A.1 | Repositorio y estructura | M | — | Repo privado con apps/ + packages/ + docs/ |
| F-A.2 | pnpm + Turborepo | M | F-A.1 | turbo run verde con caché |
| F-A.3 | Importar ConstrucHub | M | F-A.2 | Build verde en apps/construchub con historial |
| F-A.4 | Importar PreconsNav | M | F-A.2 | Build y tests verdes en apps/preconsnav |
| F-A.5 | Importar Control de Obra | M | F-A.2 | Build Vite + api verdes en apps/control-obra |
| F-A.6 | Repuntero Vercel | M | F-A.3/4/5 | 3 despliegues verdes desde el monorepo |
| F-A.7 | CI unificada | M | F-A.2 | ci.yml con filtros Turbo en cada PR |
| F-A.8 | AGENTS.md y bitácora | M | F-A.1 | Documentación raíz + ADR-0001 |
| F-B.1 | pnpm único | S | F-A | Un lockfile raíz |
| F-B.2 | Node 26 | S | F-A | .nvmrc + engines + Vercel alineados |
| F-B.3 | Tailwind 4 en Control de Obra | M | F-A | 9 vistas con paridad visual |
| F-B.4 | Prisma 7 en ConstrucHub | L | F-A | migrate diff limpio; baseline |
| F-B.5 | migrate deploy en build | M | F-B.4 | Sin db push en producción |
| F-B.6 | Control de Obra a Prisma | L | F-A | Paridad push/pull LWW |
| F-B.7 | packages/config | M | F-B.1 | ESLint 9 + Prettier + TS estricto |
| F-B.8 | Vitest + Playwright | M | F-B.7 | E2E de flujos críticos en CI |
| F-C.1 | precons-datos | M | — | Paquete con tipos y lectura PRECONS |
| F-C.2 | sync | L | F-C.1 | Dos modos: diff-pull y LWW |
| F-C.3 | ui | M | — | Tokens + componentes base |
| F-C.4 | auth (esqueleto) | M | — | Envoltorio Better Auth listo |
| F-C.5 | Consumo desde apps | L | F-C.1–4 | Paridad visual y funcional |
| F-D.1 | Better Auth en producción | L | F-C.4 | Sesión de plataforma operativa |
| F-D.2 | Port de Control de Obra | L | F-B.6, F-C.2 | 9 vistas en Next con paridad |
| F-D.3 | Shell + PreconsNav | L | F-D.1 | Plataforma con módulo público |
| F-D.4 | Control de Obra en shell | M | F-D.2, F-D.3 | Módulo bajo sesión |
| F-D.5 | ConstrucHub en shell | L | F-D.3 | Módulo de gestión + cron migrado |
| F-D.6 | Base consolidada | L | F-D.3 | 1 proyecto Neon, esquemas, checksums |
| F-D.7 | Un proyecto Vercel | M | F-D.4/5/6 | Dominios antiguos redirigiendo |
| F-D.8 | Dominio propio | S | F-D.7 | Dominio con DNS a Vercel y HTTPS |
| F-E.1 | FD-8 catálogo global | L | F-D.5 | Catálogo único administrado |
| F-E.2 | FD-4 + FD-3 presupuestos | M | F-C.1, F-E.1 | Renglones oficiales y validación de precios |
| F-E.3 | FD-1/2/9 certificaciones | L | F-E.1 | Pestaña «Presupuesto y Certificaciones» + alertas |
| F-E.4 | FD-7 + FD-10 cronograma | M | F-E.1 | Partidas normalizadas + bitácora unificada |
| F-E.5 | FD-11 escenarios | M | F-E.2 | Recálculo por VersionBase |
| F-E.6 | FD-12 identidad y plan | M | F-D.1 | Roles por módulo + plan premium |
| F-F.1 | CalcMat al monorepo | M | patrón F-A | apps/calcmat con historial |
| F-F.2 | CalcMat en el shell | M | F-F.1, F-D.3 | Módulo bajo sesión |
| F-F.3 | NextAuth→Better Auth | M | F-F.2 | Re-hash al primer inicio |
| F-F.4 | FD-5 + FD-6 vínculos | L | F-F.2 | Compras→almacén; materiales→CPM |
| F-F.5 | Premium generalizado | M | F-E.6 | Prueba 30 días + gating |

## Anexo B. Fuentes del plan

Este plan no incorpora fuentes web nuevas. Su insumo primario es el informe de Fase 1 (`Fase-1-Informe-Final-Fusion.docx`) con su verificación directa de GitHub, Neon y Vercel (2026-12-09) y las fuentes allí listadas (documentación de Neon, Better Auth/Auth.js, Next.js 16, Turborepo, CUBANIC/nic.cu), que se reproducen en la versión formal del documento para su autonomía.

---

*Plan producido por GLM 5.3 (agente de desarrollo) para Reidel Alcantara Castellano (orquestador). Fase 2 redactada el 2026-12-09; pendiente de aprobación. La Fase 3 ejecuta este plan sección por sección, con la bitácora como fuente de verdad.*
