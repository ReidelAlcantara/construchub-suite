# Changelog

Todo los cambios notables de este proyecto se documentarán en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-2.1.0/),
y este proyecto se adhiere a [SemVer](https://semver.org/lang/es/).

## [No publicado]

### Añadido — Sección 1: Investigación y Propuesta Técnica (2026-12-02)

- **Infraestructura del repositorio:** creación del repo privado principal `preconsnav` y del repo público `preconsnav-releases` para los instaladores de escritorio.
- **Lineamientos de desarrollo** (`AGENTS.md`): autoría de commits (autor: Reidel Alcantara, coautor: GLM 5.3), versionado SemVer, español en comentarios y UI, organización de documentación en `docs/`, reglas de seguridad de credenciales y flujo de trabajo por secciones.
- **Investigación de dominio** (`docs/investigacion/`):
  - Análisis de las 3 capturas del software PRECODI: estructura jerárquica de 4 paneles sincronizados (Sobre Grupo → Grupo → SubGrupo → Renglón) con columnas Código, Descripción, u/m, C. Directo, C.M, C.H, C.E.
  - Investigación PRECONS III: Resolución 173/2025 (MICONS) + Resolución 153/2025 (MFP), Gaceta Oficial No. 45 del 12/05/2025; deroga Res. 38/2021 y 104/2021 (PRECONS II); utilidad máx. 15 % sobre costos y gastos; tarifas de mano de obra hasta 5 veces las vigentes; vigencia desde julio de 2025.
- **Propuesta Técnica completa** (`docs/propuesta-tecnica/PROPUESTA_TECNICA.md`): visión, alcance por fases, arquitectura multiplataforma (un solo repo), stack detallado, modelo de datos PRECONS III, estrategia offline-first + sincronización, CI/CD y plan de releases.
- **Biblia del proyecto** (`docs/Estado de Desarrollo.md`): registro completo de la Sección 1.
- Diagrama de arquitectura del sistema.

[No publicado]: https://github.com/ReidelAlcantara/preconsnav
