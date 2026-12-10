# ADR-0001 · Creación del monorepo construchub-suite

- **Estado:** ACEPTADA
- **Fecha:** 2026-12-10 (nombre confirmado por el orquestador; ejecución F-A.1)
- **Decisores:** Reidel Alcantara Castellano (orquestador) · GLM 5.3 (agente)

## Contexto

La Fase 1 evaluó la fusión de ConstrucHub, PreconsNav y Control de Obra y recomendó la
Estrategia C: un monorepo que acoge las aplicaciones tal cual están (riesgo cero de
producción) y converge por fases verificables hacia una plataforma unificada con
sesión común, paquetes compartidos, una base Neon consolidada y un único despliegue
en Vercel. El plan de la Fase 2 despliega esa estrategia en 43 secciones; el nombre
del repositorio quedó como decisión pendiente.

## Decisión

1. Crear el repositorio privado **`construchub-suite`** en la cuenta del orquestador
   (nombre confirmado por decisión D-1 del 2026-12-10, alineado con la candidata de
   dominio construchub.cu).
2. Estructura base el primer día: `apps/` (con huecos de primera clase para
   construchub, preconsnav, control-obra, calcmat y fichacosto), `packages/`
   (precons-datos, sync, ui, auth, config), `docs/` (investigación, planificación,
   bitácora, ADR), `.gitignore` con higiene de carpetas operacionales, `.nvmrc`
   (Node 26), `AGENTS.md` generalizado del estándar de PreconsNav, `CHANGELOG.md`.
3. Las aplicaciones NO se importan todavía: cada importación es su propia sección
   (F-A.3/4/5) con historial git conservado y build verificado.
4. El andamiaje pnpm + Turborepo queda para F-A.2, inmediatamente después.

## Consecuencias

- **Positivas:** una sola fuente de verdad documental desde el día 1 (la bitácora
  nace con la sesión inaugural de la Fase 3); el diseño del monorepo contempla los
  cinco módulos desde el esqueleto, lo que hace gratis la futura entrada de fichacosto.
- **Negativas / restricciones:** la integración de GitHub del agente no puede crear
  repositorios, por lo que la creación del repo es manual del orquestador; el agente
  publica la estructura inmediatamente después.
- **Reversión:** ninguna necesaria (creación aditiva; no toca producción).

## Referencias

- Fase 1, sección 6 (Estrategia C) y sección 13 (nombre y dominio).
- Fase 2, F-A.1 y F-A.8.
- Adenda 1, decisión D-1.
