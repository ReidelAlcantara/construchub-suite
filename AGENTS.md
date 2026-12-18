# AGENTS.md — Directrices de desarrollo · ConstruHub Suite

> Monorepo de la suite de aplicaciones para el sector de la construcción en Cuba.
> Repo: `ReidelAlcantara/construchub-suite` (privado) · Propietario: **Reidel Alcantara Castellano**.

## 1. Qué es este repositorio

La fusión progresiva de ConstrucHub, PreconsNav y Control de Obra (más CalcMat Cuba como cuarto módulo y Ficha de Costo Cuba en valoración como quinto) hacia **una sola plataforma**: una app Next.js 16 con sesión común (Better Auth), un conmutador de módulos, una base Neon con un esquema por módulo y un único despliegue en Vercel con Node 26. La hoja de ruta es el plan de la Fase 2 (`docs/planificacion/`), enmendado por sus adendas; su ejecución es la Fase 3.

## 2. Estructura

```
apps/
  construchub/      # módulo de gestión (entra en F-A.3 con su historial)
  preconsnav/       # módulo PRECONS III (F-A.4)
  control-obra/     # módulo del inversionista (F-A.5)
  calcmat/          # cuarto módulo (F-F.1)
  fichacosto/       # quinto módulo, en valoración (F-G.1 propuesto)
  plataforma/       # shell con sesión y conmutador (F-D.3 ✓)
  (módulo-preconsnav/ — paquete montable)
packages/
  precons-datos/    # tipos y lectura del PRECONS III (F-C.1)
  sync/             # diff-pull y cola LWW (F-C.2)
  ui/               # tokens glass/neón + componentes base (F-C.3)
  auth/             # envoltorio Better Auth (F-C.4)
  config/           # ESLint 9 + Prettier + TS estricto (F-B.7)
docs/
  investigacion/    # Fase 1
  planificacion/    # Fase 2 + adendas
  bitacora/         # registro de cada sección ejecutada
  adr/              # decisiones de arquitectura
```

## 3. Reglas de trabajo (obligatorias)

1. **El plan manda.** Cada unidad de trabajo es una sección `F-X.N` del plan o de sus adendas, con su criterio de aceptación. Nada fuera del plan se ejecuta sin una adenda aprobada por el orquestador.
2. **Producción siempre viva.** Ninguna app se apaga, se migra de dominio o se consolida antes de que el hito siguiente verifique al anterior. Los pasos destructivos no existen: reversión por PR o repuntero de proyecto.
3. **Bitácora como fuente de verdad.** Cada sección ejecutada se registra en `docs/bitacora/` el mismo día: qué, por qué, evidencia y desviación respecto a la estimación.
4. **Commits.** Conventional Commits **en español** (`feat:`, `fix:`, `docs:`, `test:`, `chore:`, `refactor:`), autoría del propietario y coautoría del agente:
   ```
   git commit --author="Reidel Alcantara Castellano <reidelalcantarac@gmail.com>" \
     -m "feat: descripción" \
     -m "Co-authored-by: ZCode <zcode@z.ai>"
   ```
5. **Versionado.** SemVer por app y para el monorepo; `CHANGELOG.md` raíz siempre actualizado y enlazado desde la plataforma.
6. **Secretos.** Jamás en el repositorio: tokens, connection strings ni claves viven solo en variables de entorno de Vercel o secrets de GitHub. Ningún valor sensible se registra en la bitácora.
7. **Calidad.** CI verde obligatoria para fusionar: lint + typecheck + tests + build (filtros Turbo por paquete). TypeScript estricto en todo lo nuevo.
8. **Stack común** (decidido en la Fase 1): pnpm + Turborepo · Node 26 · Tailwind 4 · Prisma 7 con `@prisma/adapter-neon` (HTTP serverless, nunca pools TCP) · migraciones con `prisma migrate deploy` (nunca `db push` en build) · Better Auth · ESLint 9 + Prettier · Vitest + Playwright. **Dueño único de migraciones (sesión 35):** la carpeta `apps/plataforma/prisma/migrations` es el dueño del esquema consolidado; el build de producción del shell (guardado por `VERCEL_ENV`) corre `prisma migrate deploy` — las demás apps ya no migran la base. Toda migración nueva nace en esa carpeta y toda columna añadida a una tabla puenteada termina llamando `SELECT public.refrescar_vistas_puente();`.
9. **Datos de dominio.** Las reglas de negocio cubanas (PRECONS III, Res. 148/2023, Decreto 327/2014, Res. 742/2000) no se cambian sin el orquestador: son normativa, no preferencias.
10. **Español de Cuba** en todo lo visible al usuario y en la documentación.

## 4. Fases e hitos

F-0 seguridad → F-A esqueleto (M1) → F-B normalización (M2) → F-C paquetes (M3) → F-D unificación (M4) → F-E flujos FD-1..12 (M5) → F-F CalcMat (M6) → F-G ficha de costo (M7, propuesto). El cuadro de mando completo está en `docs/planificacion/`.

## 5. Plataformas

Web/PWA en Vercel (producción); los envoltorios (Tauri, Capacitor, Mini Apps de Telegram) viven en sus repos satélite y el monorepo no los toca, según el alcance aprobado.
