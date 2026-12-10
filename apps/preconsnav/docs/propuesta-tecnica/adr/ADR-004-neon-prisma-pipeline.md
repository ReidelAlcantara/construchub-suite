# ADR-004: Neon PostgreSQL + Prisma como fuente de verdad y pipeline de ingesta versionado

**Estado:** Propuesto (Sección 1) · **Fecha:** 2026-12-02 · **Decisor:** GLM 5.3, aprobación pendiente del orquestador

## Contexto

El orquestador exige **Neon plan gratuito** como base de datos. El contenido PRECONS III (sobregrupos, grupos, subgrupos, renglones con u/m y costos) proviene de documentos oficiales públicos del MICONS (PDF por sobregrupo) que pueden cambiar (nuevas bases de costos). La base debe ser auditable, versionada y servir diffs a los clientes.

## Decisión

1. **Neon PostgreSQL (plan Free)** como fuente de verdad, con esquema `SobreGrupo/Grupo/SubGrupo/Renglon/VersionBase` (ver Propuesta Técnica §4).
2. **Prisma** como ORM: migraciones versionadas, seeds idempotentes (upsert por código) — los seeds viven en el repo como JSON normalizado.
3. **Pipeline de ingesta reproducible:** script `scripts/ingesta/` que parsea los PDF oficiales → JSON normalizado → seed Prisma → genera `VersionBase` con diff JSON y lo publica como paquete estático en el build (servido por CDN de Vercel).
4. **API de sync mínima** (Next.js API routes): `GET /api/sync?desde=N` devuelve el diff; `GET /api/meta` devuelve la versión vigente y hash del paquete completo.

## Justificación

- Neon Free ofrece 0.5 GB (suficiente: la base completa estimada en decenas de MB), escalado a cero (sin costo ocioso) y branching para staging.
- Prisma garantiza que el seed sea verificable en CI (idempotente = ejecutable N veces sin duplicar).
- El versionado por `VersionBase` desacopla contenido de código: una actualización normativa no requiere release de la app.

## Consecuencias

- El trabajo de parseo de PDFs es la parte más laboriosa; se documenta el formato en `docs/investigacion/` y se pide al orquestador los PDF oficiales.
- Los precios de la DB solo sirven como referencia de consulta; si en el futuro se guardan presupuestos de usuarios (F5+), se revisa privacidad y esquema.

## Alternativas descartadas

- **Supabase:** excelente, pero el orquestador especificó Neon.
- **Sin DB (solo JSON estático):** suficiente para consulta pura, pero sin diffs ni API de sync escalable; se mantiene como fallback del paquete estático que igualmente generamos.
