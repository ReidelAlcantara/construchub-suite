# Estado de Desarrollo — Biblia del Proyecto PreconsNav

> **Este documento es el registro histórico completo del desarrollo de PreconsNav.** Cada interacción (sección) con el orquestador queda registrada aquí: qué se hizo, qué se decidió, qué quedó pendiente. Se escribe cronológicamente; las secciones nuevas se añaden al final.

---

## Sección 1 — Investigación y Propuesta Técnica

- **Fecha:** 2026-12-02
- **Orquestador:** Reidel Alcantara Castellano
- **Agente de desarrollo:** GLM 5.3 (z.ai)
- **Objetivo de la sección:** analizar el material de referencia (capturas de PRECODI), investigar el PRECONS III, verificar el entorno, crear la infraestructura de repos y CI/CD planificada, y entregar la propuesta técnica completa para aprobación.

### 1.1 Análisis del software PRECODI (capturas aportadas)

Se analizaron con visión artificial las 3 capturas del software PRECODI (archivadas en `docs/investigacion/captura-precodi-*.png`). Hallazgos clave (detalle completo en `docs/investigacion/ANALISIS_PRECODI.md`):

- La pantalla principal es un explorador jerárquico en cascada de **4 paneles sincronizados**: Sobre Grupo (cod. 2 dígitos) → Grupo (3) → SubGrupo (4) → Renglón (5–7 dígitos).
- El renglón muestra: **Código, Descripción, u/m, C. Directo, C.M, C.H, C.E**.
- Regla verificada: **C. Directo = C.M + C.H + C.E** (comprobado en todas las filas transcritas; p. ej. 230101: 0.2173 + 0.6112 + 0 = 0.8285).
- El código del hijo siempre hereda el prefijo del padre (13 → 130 → 1301 → 130101).
- Listado completo de los 46 Sobre Grupos transcritos (01 Movimiento de tierra… 99 registro de cierre), con ejemplos de grupos, subgrupos y renglones literales.

### 1.2 Investigación PRECONS III (web)

Detalle y fuentes en `docs/investigacion/INVESTIGACION_PRECONS_III.md`. Síntesis:

- **PRECONS III** = Sistema de Precios de Construcción y Montaje: **Resolución 173/2025 (MICONS)** + **Resolución 153/2025 (MFP)**, publicadas en la **Gaceta Oficial No. 45 del 12/05/2025** (GOC-2025-200-O45).
- Deroga Res. 38/2021 y 104/2021 (PRECONS II). Vigencia ~julio 2025 (60 días tras publicación); disposiciones transitorias para obras en continuación.
- Alcance: todas las personas jurídicas y naturales (estatales y no estatales) vinculadas a procesos constructivos con entidades estatales.
- Reglas económicas: utilidad máx. **15 %** sobre costos y gastos; tarifas de mano de obra hasta **5×** las vigentes; gastos indirectos con topes.
- Las normas se publican como **PDF por sobregrupo** en micons.gob.cu/marco-normativo (Bases de Costos 2025 PRECONS III, tablas v3.1).
- **Limitación:** los servidores cubanos bloquean descargas desde el exterior (403/timeout); el texto íntegro de la Gaceta y los PDF de normas quedan pendientes. **Acción:** el orquestador los descargará desde Cuba y los aportará en la Sección 2.

### 1.3 Verificación del entorno

- Herramientas: git 2.47.3, Node v24.22.3, npm 11.19.1, Python 3.12.16. ✓
- Conectividad a APIs de GitHub, Vercel y Neon verificada. ✓
- Tokens de sección verificados: GitHub (**ReidelAlcantara**, plan Free), Vercel (**reidelalcantara**, plan Hobby), Neon (**reidelalcantarac**). Guardados fuera del repo con permisos restrictivos; jamás en el historial git.

### 1.4 Infraestructura creada

- **Repo principal (privado):** [github.com/ReidelAlcantara/preconsnav](https://github.com/ReidelAlcantara/preconsnav) — código + documentación.
- **Repo de releases (público):** [github.com/ReidelAlcantara/preconsnav-releases](https://github.com/ReidelAlcantara/preconsnav-releases) — instaladores de escritorio + checksums + docs de instalación (se poblará desde F3).
- **Estructura de documentación** creada conforme a los lineamientos (AGENTS.md §3): `docs/investigacion/`, `docs/propuesta-tecnica/` (+ `adr/`), `docs/flujos-trabajo/`.

### 1.5 Documentación producida en esta sección

| Archivo | Contenido |
|---|---|
| `AGENTS.md` | Lineamientos de desarrollo (versión 1: idioma, SemVer, estructura, changelog, README, biblia, repo de releases, CI/CD, autoría de commits, reglas del agente, flujo por secciones) |
| `README.md` | Presentación del proyecto: qué es, por qué, plataformas, stack, estructura, descargas, autores |
| `CHANGELOG.md` | Entrada inicial [No publicado] con todo lo añadido en la Sección 1 |
| `docs/investigacion/ANALISIS_PRECODI.md` | Análisis completo del software de referencia (jerarquía, columnas, reglas de codificación, transcripciones literales) |
| `docs/investigacion/INVESTIGACION_PRECONS_III.md` | Investigación normativa y de contexto con fuentes citadas |
| `docs/propuesta-tecnica/PROPUESTA_TECNICA.md` | Propuesta técnica completa: visión, fases, arquitectura, stack justificado, modelo de datos, offline/sync, UX, CI/CD, riesgos, plan, decisiones pendientes |
| `docs/propuesta-tecnica/adr/ADR-001…004` | Decisiones: Next.js 16 base única; Tauri 2 escritorio; offline-first Dexie+SQLite+Repository; Neon+Prisma+pipeline de ingesta |

### 1.6 Decisiones tomadas (pendientes de refrendo del orquestador)

1. **Stack confirmado según requisito:** Next.js 16 + TS estricto, Tailwind CSS 4 + shadcn/ui, Prisma + Neon Free, Vercel Hobby, Tauri 2.0+ (NSIS+MSI, auto-update vía GitHub Releases), Telegram Mini Apps SDK, Dexie.js + patrón Repository para datos locales, GitHub Actions para CI/CD.
2. **Nombre propuesto del producto:** **PreconsNav** (pendiente de aprobación).
3. **Modelo de datos** basado en jerarquía PRECODI/PRECONS con `VersionBase` para diffs (pendiente de revisión del orquestador).
4. **Fases:** F1 web PWA MVP → F2 offline/sync → F3 escritorio → F4 Telegram → F5 valor agregado.

### 1.7 Pendientes para la Sección 2

- [ ] Aprobación (o ajustes) de la propuesta técnica por el orquestador.
- [ ] Aprobación del nombre "PreconsNav" y de la paleta visual (azul industrial + ámbar, modo oscuro).
- [ ] **Orquestador:** descargar de [micons.gob.cu/marco-normativo](https://www.micons.gob.cu/marco-normativo) los PDF de Bases de Costos 2025 PRECONS III (preliminares + sobregrupos) y aportarlos para el seed real.
- [ ] Scaffolding Next.js 16 + TS + Tailwind 4 + shadcn/ui + PWA.
- [ ] Pantalla de bienvenida con efectos de carga + navegador jerárquico con datos demo (jerarquía completa + renglones de las capturas).
- [ ] Flujos CI (`ci.yml`) y deploy Vercel operativos; primer deploy `v0.1.0`.

### 1.8 Registro técnico de la sección

- Commits: `docs(inicial): Sección 1 — lineamientos, investigación y propuesta técnica` (ver CHANGELOG).
- Versión de la app: aún sin código (el versionado comienza en `0.1.0` con el primer build de F1).
- Tokens usados solo para: crear ambos repos y configurar el remoto. Sin despliegues todavía (Vercel se conecta en F1 cuando exista código que desplegar).

---

*Próxima entrada: Sección 2 — Scaffolding y MVP web PWA.*
