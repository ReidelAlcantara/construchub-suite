# AGENTS.md — Lineamientos de Desarrollo del Proyecto PreconsNav

> **Convención de autoría de commits:** `git commit` SIEMPRE con autoría de **Reidel Alcantara Castellano** (`reidelalcantarac@gmail.com`) como autor, y **GLM 5.3** (agente de desarrollo IA, z.ai) como coautor (`Co-authored-by: GLM 5.3 <glm53@z.ai>`). Esto garantiza que los despliegues en Vercel no se bloqueen y reconoce el trabajo conjunto.

Este archivo es la fuente de verdad de los lineamientos de trabajo acordados entre el orquestador del proyecto (Reidel Alcantara Castellano) y el agente de desarrollo (GLM 5.3). Cualquier cambio a estas reglas debe reflejarse aquí y quedar registrado en el changelog y en `docs/Estado de Desarrollo.md`.

## 1. Idioma y comentarios

1. **Todos los comentarios del código en español y bien explícitos.** Cada módulo, función o bloque no trivial lleva un comentario que explica su propósito en el contexto de la aplicación (presupuestistas cubanos, PRECONS III).
2. La UI, la documentación, los mensajes de commit, los nombres de las ramas de trabajo y todo texto visible para el usuario van en español (los nombres técnicos de APIs y librerías permanecen en inglés, como es estándar).
3. Terminología de dominio respetada tal como la usan los presupuestistas: *Sobre Grupo, Grupo, Sub Grupo, Código, Descripción, u/m (unidad de medida), C. Directo, C.M (costo de materiales), C.H (costo de mano de obra), C.E (costo de equipo)*, renglón, variante, norma de consumo, norma de rendimiento.

## 2. Versionado (SemVer)

El versionado de la app sigue [SemVer](https://semver.org/lang/es/) `MAYOR.MENOR.PARCHE`, bumping en cada interacción con cambios de código, según criticidad:

| Tipo de cambio | Bump |
|---|---|
| Cambios incompatibles de API/modelo de datos, rediseño mayor | `MAYOR` |
| Nuevas funciones, pantallas, plataformas (P2, P3…), mejoras visibles | `MENOR` |
| Corrección de errores, textos, ajustes de estilo, dependencias | `PARCHE` |

- La versión vive en `package.json`, `src-tauri/tauri.conf.json` y `public/manifest.webmanifest` (iconos/manifesto PWA) — mantenerlas sincronizadas.
- El changelog registra cada versión con su fecha y alcance.

## 3. Organización del repositorio

```
preconsnav/                    ← raíz del repo (código y lo operacional)
├── AGENTS.md                  ← este archivo (lineamientos)
├── README.md                  ← presentación y guía del proyecto (siempre actualizado)
├── CHANGELOG.md               ← registro de versiones y cambios
├── docs/                      ← TODA la documentación de desarrollo
│   ├── Estado de Desarrollo.md   ← "biblia" del proyecto (registro de cada interacción)
│   ├── investigacion/            ← investigación (PRECONS III, PRECODI, capturas)
│   ├── propuesta-tecnica/        ← propuesta técnica y decisiones de arquitectura
│   └── flujos-trabajo/           ← documentación de los GitHub Actions
└── (más adelante: src/, src-tauri/, public/, etc.)
```

- **Nada de documentación histórica suelta en la raíz** (solo `AGENTS.md`, `README.md`, `CHANGELOG.md`, licencia y archivos operacionales). Todo lo demás va a `docs/`.
- Las capturas de pantalla y material de referencia aportado por el orquestador se archivan en `docs/investigacion/`.
- Los artefactos de análisis (por ejemplo, transcripciones de las capturas de PRECODI) también viven en `docs/investigacion/`.

## 4. Changelog

- `CHANGELOG.md` en la raíz, formato [Keep a Changelog](https://keepachangelog.com/es-2.1.0/), versionado SemVer.
- Cada interacción con cambios produce una entrada nueva (Añadido / Cambiado / Corregido / Eliminado / Seguridad).
- **El changelog está enlazado desde la aplicación** (pantalla "Novedades" o sección de ajustes que lee `CHANGELOG.md` empaquetado en build), para que el usuario vea el historial de versiones dentro de la propia app.

## 5. README siempre actualizado

- El `README.md` describe: qué es PreconsNav, para quién, plataformas, stack, estructura del repo, cómo ejecutar en dev, cómo construir cada plataforma, y estado actual del desarrollo (con enlace a la biblia `docs/Estado de Desarrollo.md`).
- Se actualiza en cada interacción que cambie algo de lo anterior (nueva dependencia, nueva plataforma, nuevo flujo de CI, cambio de estructura).

## 6. Estado de Desarrollo.md — la biblia del proyecto

- Ruta: `docs/Estado de Desarrollo.md`.
- **En cada interacción** (sección numerada, desde la Sección 1) se registra: fecha, qué se hizo, qué se decidió, qué quedó pendiente, y referencias a commits/PRs.
- Es el registro histórico completo del proceso de desarrollo: toda decisión de arquitectura, cambio de stack, hallazgo de investigación y error corregido queda documentado ahí.
- Cada sección nueva se añade al final con el formato establecido (ver el propio archivo).

## 7. Repo de releases de escritorio

- Repo público: [`ReidelAlcantara/preconsnav-releases`](https://github.com/ReidelAlcantara/preconsnav-releases).
- Contiene: instaladores `.exe`/`.msi` (NSIS) y `.msi` (WiX) de Tauri por versión, checksums `SHA-256`, y documentación de instalación/descarga organizada por versión.
- **Se actualiza con cada interacción que produzca cambios importantes en la app de escritorio** (nueva función, fix relevante, bump de versión publicado).
- Mantenido con el mismo estándar profesional que el repo principal: README propio, changelog espejo, instrucciones de instalación y verificación de firmas/checksums.

## 8. Flujos de trabajo automatizados (CI/CD)

Todos los flujos viven en `.github/workflows/` del repo principal; cada uno documentado en `docs/flujos-trabajo/`. Flujos previstos:

1. **CI** (`ci.yml`): en cada push/PR → lint, typecheck, tests y build de la web (Next.js). Bloquea merges que rompan.
2. **Deploy Vercel** (`deploy-vercel.yml`): en push a `main` tras CI exitoso → despliegue a producción (Vercel Hobby, token en secretos).
3. **Release Escritorio** (`release-desktop.yml`): manual o en tag `v*` → build Tauri para Windows (NSIS+MSI), sube artefactos al repo de releases público y crea el GitHub Release con checksums.
4. **Docs** (`docs.yml`): al cambiar `docs/**` o `README.md` → verificación de enlaces y formato de la documentación (link checker).
5. **Sync changelog → app** (`changelog.yml`): al cambiar `CHANGELOG.md` → recordatorio/validación de que la app empaqueta la versión vigente.

> Los flujos 3-5 se materializan progresivamente según las fases del desarrollo; cada uno nace ya documentado en `docs/flujos-trabajo/`.

## 8.1 Protección de credenciales

- **Jamás** tokens, claves ni `.env` en el repositorio. Los secretos viven en GitHub Secrets (CI) y Vercel (runtime).
- `.gitignore` excluye `.env*`, `node_modules`, `dist`, `target`, `src-tauri/target`, `.secrets/`.
- Los tokens de sección se manejan solo en el entorno de trabajo del agente, nunca quedan en el historial git.

## 8.2 Seguridad de datos y contenido

- Los datos del PRECONS III (normas, renglones, precios) son información pública del MICONS (Resolución 173/2025); la app los organiza para consulta. El contenido de la base de datos se versiona en el repo como seed normalizado (JSON/SQL), citando la fuente oficial.
- Sin datos personales de usuarios en la app (la fase 1 es consulta anónima). Si se añaden cuentas/sincronización más adelante, se documentará el modelo de privacidad correspondiente en la biblia.

## 9. Autoría de commits (bloqueo Vercel)

- **Autor siempre:** Reidel Alcantara Castellano `<reidelalcantarac@gmail.com>` (dueño de la cuenta Vercel/GitHub → evita bloqueos de deploy por identidad).
- **Coautor siempre:** `Co-authored-by: GLM 5.3 <glm53@z.ai>` (crédito del agente de desarrollo).
- Mensajes de commit en español, formato [Conventional Commits](https://www.conventionalcommits.org/es/) adaptado: `tipo(alcance): descripción` — p. ej. `docs(propuesta): Sección 1 - investigación y propuesta técnica`.
- Prefijo por tipo: `feat`, `fix`, `docs`, `build`, `ci`, `refactor`, `test`, `chore`.

## 10. Reglas adicionales incorporadas por el agente

Estas reglas las añade GLM 5.3 para calidad y mantenibilidad (propuesta aceptada por defecto; el orquestador puede vetarlas):

1. **Rama `main` protegida conceptualmente:** no se pushea directamente a `main` sin mensaje descriptivo y versión bumpada si toca código; el trabajo de cada sección se agrupa en commits limpios.
2. **Verificación antes de push:** cada push pasa por lint/typecheck/build local antes de subir. Lo que rompe, no se sube.
3. **Un commit = una unidad lógica:** no mezclar docs + código + CI en el mismo commit cuando sean cambios grandes independientes.
4. **Idempotencia de seeds:** los scripts de carga de datos PRECONS III deben poder ejecutarse repetidamente sin duplicar datos (upsert por código de renglón).
5. **Accesibilidad y bajo ancho de banda:** UI usable con teclado, contraste AA mínimo, y presupuesto de red ajustado a conexiones cubanas (2G/3G intermitentes) — imágenes ligeras, caché agresivo, sin fuentes pesadas externas.
6. **Testing:** mínimo una prueba de humo por flujo crítico (búsqueda de renglón, navegación jerárquica, exportación) antes de liberar versión.
7. **Licencia:** MIT para el código de la app (orquestador la puede cambiar cuando desee).
8. **Registro de decisiones:** toda decisión técnica relevante se anota como ADR (Architecture Decision Record) numerado dentro de `docs/propuesta-tecnica/adr/`.

## 11. Flujo de trabajo por sección (interacción)

Cada interacción con el orquestador sigue este ciclo:

1. **Recibir objetivos de la sección** (el orquestador orquesta; el agente ejecuta).
2. **Investigar/analizar** lo necesario (quedar en `docs/investigacion/`).
3. **Ejecutar el desarrollo** siguiendo estos lineamientos.
4. **Documentar** en la biblia (`docs/Estado de Desarrollo.md`), changelog y README si aplica.
5. **Versionar** (bump según criticidad) y **commit/push** con autoría correcta.
6. **Verificar** CI y despliegues; reportar al orquestador con evidencia (enlaces, logs).
7. Rotación de tokens al cierre de la sección (el orquestador rota los tokens de Vercel/GitHub/Neon).

---

*Última actualización: 2026-12-02 — Sección 1 (Investigación y Propuesta Técnica).*
