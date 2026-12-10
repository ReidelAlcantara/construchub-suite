# Flujos de trabajo automatizados (GitHub Actions)

> Documentación de los flujos CI/CD previstos para PreconsNav. Los workflows YAML viven en `.github/workflows/` y se materializan progresivamente: `ci.yml` y `deploy-vercel.yml` nacen con la F1 (cuando exista código); `release-desktop.yml` con la F3; los de documentación desde la Sección 2.

## Índice de flujos

| # | Workflow | Archivo | Disparador | Estado |
|---|---|---|---|---|
| 1 | CI de calidad | `ci.yml` | push / pull_request | Previsto (F1) |
| 2 | Deploy a Vercel | `deploy-vercel.yml` | push a `main` (tras CI) | Previsto (F1) |
| 3 | Release de escritorio | `release-desktop.yml` | tag `v*` / manual | Previsto (F3) |
| 4 | Verificación de docs | `docs.yml` | cambios en `docs/**`, `README.md` | Previsto (Sección 2) |
| 5 | Sync changelog → app | `changelog.yml` | cambios en `CHANGELOG.md` | Previsto (Sección 2) |

## 1. CI de calidad (`ci.yml`)

**Propósito:** garantizar que nada que rompa llegue a `main`.

- **Pasos:** checkout → Node 22 (LTS) con caché de npm → `npm ci` → ESLint → `tsc --noEmit` (typecheck estricto) → Vitest (tests unitarios) → `next build` (build de producción).
- **Regla:** PR bloqueado si falla cualquier paso. Matriz: `ubuntu-latest` (build web); `windows-latest` se añade en F3 para compilar Tauri.

## 2. Deploy a Vercel (`deploy-vercel.yml`)

**Propósito:** desplegar producción automáticamente en Vercel (plan Hobby).

- **Pasos:** solo tras CI exitoso en `main` → acción oficial `amondnet/vercel-action` (o CLI de Vercel) con `VERCEL_TOKEN` y `VERCEL_ORG_ID`/`VERCEL_PROJECT_ID` como GitHub Secrets.
- **Previews:** Vercel genera preview por PR automáticamente (integración GitHub nativa).
- **Nota:** la identidad del autor del commit (Reidel Alcantara, dueño de la cuenta) evita bloqueos de deploy — ver `AGENTS.md` §9.

## 3. Release de escritorio (`release-desktop.yml`)

**Propósito:** compilar la app de escritorio Windows (Tauri 2) y publicarla.

- **Disparador:** push de tag `v*` o ejecución manual (`workflow_dispatch`).
- **Pasos:** checkout → Rust toolchain + Node 22 → `npm ci` → `next build` (estático) → `tauri build` (NSIS `.exe` + MSI) → cálculo de checksums SHA-256 → creación de GitHub Release **en el repo público `preconsnav-releases`** (con `GH_RELEASE_PAT` en secrets) con notas de versión extraídas del `CHANGELOG.md`.
- **Frecuencia:** con cada interacción con cambios importantes en la app de escritorio (lineamiento 6 del orquestador).

## 4. Verificación de docs (`docs.yml`)

**Propósito:** mantener la documentación (la "biblia" incluida) sana.

- **Pasos:** al cambiar `docs/**` o `README.md` → link checker (enlaces internos y externos) → validación de estructura de `docs/Estado de Desarrollo.md` (cada sección con fecha y contenido) → verificación de que todo ADR citado existe en `adr/`.

## 5. Sync changelog → app (`changelog.yml`)

**Propósito:** que la app siempre muestre el changelog real (lineamiento 4: changelog enlazado a la aplicación).

- **Pasos:** al cambiar `CHANGELOG.md` → validar formato Keep a Changelog → comprobar que la versión superior del changelog coincide con `package.json` (y con `src-tauri/tauri.conf.json` cuando exista) → avisar (o fallar) si hay desincronización.

## Secretos requeridos (GitHub Secrets)

| Secreto | Uso | Flujo |
|---|---|---|
| `VERCEL_TOKEN` | Despliegue a Vercel | 2 |
| `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID` | Identificación del proyecto | 2 |
| `NEON_CONNECTION_STRING` | Migraciones/seed en CI (opcional por ahora) | 1 (futuro) |
| `GH_RELEASE_PAT` | Publicar releases en el repo público | 3 |

> **Seguridad:** ningún secreto se imprime en logs; los workflows usan `actions/checkout` con permisos mínimos (`contents: read` por defecto; `contents: write` solo en el flujo 3 y contra el repo de releases).

## Convenciones de ramas y commits

- Rama principal: `main` (siempre desplegable).
- Ramas de trabajo: `feat/<seccion>-<tema>` (p. ej. `feat/s2-scaffolding`), merge a `main` vía PR cuando el CI esté verde (o push directo controlado en fases tempranas).
- Commits: Conventional Commits en español — `feat(navegador): cascada de 4 niveles con datos demo`.
- Versionado: bump en cada interacción según criticidad (SemVer), sincronizado `package.json` + changelog (+ `tauri.conf.json` en F3).
