# ConstruHub Suite

**Suite unificada de aplicaciones para el sector de la construcción en Cuba** — monorepo de la fusión de ConstrucHub, PreconsNav y Control de Obra, con CalcMat Cuba como cuarto módulo y Ficha de Costo Cuba en valoración como quinto.

## Módulos

| Módulo | Qué hace | Origen | Fase de entrada |
|---|---|---|---|
| `apps/construchub` | Gestión integral de la inversión (obras, cronogramas CPM, almacén, facturación, expediente) | repo `ConstrucHub` | F-A.3 |
| `apps/preconsnav` | Navegador del PRECONS III (Res. 173/2025 MICONS), 16 847 renglones, offline-first | repo `preconsnav` | F-A.4 |
| `apps/control-obra` | Control de obra y certificaciones del inversionista, offline-first | repo `control-obra-cuba` | F-A.5 |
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

## Estado (2026-12-10)

- **F-0.1 en revisión:** PR n.º 1 de control-obra-cuba protege los endpoints de sincronización (pendiente: variables de entorno en Vercel y merge).
- **F-A.1 ejecutándose:** repositorio creado con la estructura base; el andamiaje pnpm + Turborepo llega en la siguiente sesión (F-A.2).
- **Ficha de Costo Cuba:** valoración de incorporación en `docs/planificacion/Adenda-1-Ficha-de-Costo-Cuba.md` (pendiente de aprobación del orquestador).

---

*Orquestador: Reidel Alcantara Castellano · Agente de desarrollo: GLM 5.3 (z.ai)*
