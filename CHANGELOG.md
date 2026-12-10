# Changelog

Todas las versiones notables del monorepo se documentan aquí. El formato se basa en
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el versionado en
[SemVer](https://semver.org/lang/es/). Cada app conserva además su propio versionado
interno en `apps/<app>`.

## [0.1.0] — 2026-12-10

### Añadido

- **F-A.1:** creación del monorepo con la estructura base: `apps/`, `packages/` y `docs/`.
- Documentación fundacional importada: informe de Fase 1 (`docs/investigacion/`),
  plan de ejecución de Fase 2 y Adenda 1 con la valoración de Ficha de Costo Cuba
  (`docs/planificacion/`).
- Bitácora de desarrollo inicializada con la primera sesión de la Fase 3
  (`docs/bitacora/2026-12-10-fase-3-sesion-1.md`).
- ADR-0001 (creación del monorepo, Estrategia C) y ADR-0002 (valoración del quinto
  módulo, propuesto).
- Directrices de trabajo del repositorio (`AGENTS.md`).

### En curso (fuera del monorepo)

- **F-0.1:** PR n.º 1 en `control-obra-cuba` protege los endpoints de sincronización
  con autorización de servicio (pendiente: variables de entorno en Vercel, CI verde
  y fusión del orquestador).

---

*Formato de entradas: los cambios desplegables de cada app se listan también en el
CHANGELOG de la app correspondiente con su versión interna.*
