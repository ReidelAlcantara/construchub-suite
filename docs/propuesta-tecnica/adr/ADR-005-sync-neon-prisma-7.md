# ADR-005: Implementación del pipeline F2 — Neon + Prisma 7 con diffs calculados

**Estado:** Aceptado (Sección 10) · **Fecha:** 2026-12-03 · **Decisor:** GLM 5.3, ejecución del plan aprobado en ADR-004

## Contexto

La Fase 2 pide sincronización inteligente por diffs con Neon PostgreSQL como fuente de
verdad y Prisma como ORM (ADR-004). Este ADR registra las decisiones concretas de
implementación (y las desviaciones justificadas respecto al esquema original de la
propuesta técnica §4, que se redactó antes de existir los datos reales).

## Decisiones

1. **Proyecto Neon `preconsnav`** (id `muddy-tooth-58807043`), región `aws-us-east-1`
   (mejor ruta para Cuba), PostgreSQL 18, plan Free de la cuenta personal
   (`reidelalcantarac`). Creado por API; ojo: la API v2 exige el `org_id` **dentro del
   objeto `project`** del cuerpo (ni query param ni endpoint org-scoped funcionan para
   POST /projects).
2. **Prisma 7.10 (estable) con driver adapters, sin motor Rust en runtime**: el cliente
   generado (`prisma-client` → `src/generated/`, recreado por postinstall en cada build,
   jamás en git) se instancia con `PrismaNeonHttp` (@prisma/adapter-neon sobre fetch):
   todas las consultas van por HTTPS — el patrón correcto para funciones serverless y
   sin binarios nativos. El CLI (db push / studio) usa `prisma.config.ts` con
   `datasource.url` (Prisma 7 quitó la URL del schema).
3. **Diff calculado al vuelo, no almacenado** (desviación menor del `VersionBase.cambios`
   JSON de la propuesta §4): cada registro lleva su propia `versionBase` (la versión en
   que entró o cambió por última vez) y `activo` (tombstone). `GET /api/sync?desde=N` es
   un `findMany(versionBase > N)` + activo → resultado equivalente, sin duplicar los
   datos en una columna JSON y con la misma atomicidad para el cliente.
4. **Reconstrucción de versiones por registro desde el historial git**: el seed
   (`herramientas/ingesta/sembrar-neon.mjs`) recorre los commits de
   `public/data/precons.json` y calcula para CADA registro la última versión donde
   cambió. Así un cliente en v35 pide desde=35 y recibe exactamente la tanda 42–45
   (1.942 renglones, 377 KB) en vez de la base completa.
5. **Campos de costo `Decimal(12,4)`** en el esquema (fidelidad numérica) convertidos a
   `number` en las respuestas JSON (el cliente ya consume números; el seed JSON es la
   referencia). `sinMat` se almacena tal cual aunque `sinMat ≠ mo+eq` en 19 filas del
   listado oficial (redondeos del propio PDF, documentados desde la Sección 2).
6. **Caché CDN + CORS**: `/api/meta` (s-maxage 300) y `/api/sync` (s-maxage 3600, por
   URL: mismo `desde` → mismo diff) cacheadas en el edge de Vercel para proteger las
   horas de cómputo del plan Free de Neon; `Access-Control-Allow-Origin: *` porque los
   datos son públicos y el escritorio (Tauri, origen propio) consulta la web de
   producción.
7. **Secretos**: `DATABASE_URL` (endpoint pooled) vive cifrada en Vercel y en `.env`
   local (gitignored). El seed corre desde el entorno del agente con el endpoint
   directo por TCP.
8. **Cliente**: `src/lib/sync.ts` valida la forma del diff (`esValidoDif`) antes de
   tocar nada y lo aplica en UNA transacción Dexie (bulkDelete hijos→padres, bulkPut
   padres→hijos, bump de `_meta.versionBase`). Disparadores: apertura con red (máx. 1
   verificación/hora), evento `online`, chequeo cada 24 h, y botón manual en Ajustes.
   Resultado: toast discreto + recarga suave.

## Consecuencias

- La primera verificación de cada dispositivo cuesta ~1 KB (`/api/meta`); un diff de
  tanda, unos cientos de KB; solo una base vacía pide el paquete completo (3,5 MB).
- Prisma queda fijado a 7.10.1 (el tag `latest` del CLI apunta a un RC; se fijó la
  estable).
- `GET /api/sync?desde=0` responde la base completa (3,55 MB medidos) — dentro del
  límite de 4,5 MB de las funciones de Vercel.

## Alternativas descartadas

- **Prisma clásico con motor Rust** en Vercel: binarios pesados y arranques fríos.
- **@neondatabase/serverless sin Prisma** (menos peso): ADR-004 exige Prisma para
  migraciones/seeds verificables; con driver adapters el costo runtime es mínimo.
- **Columna `cambios` JSON**: duplicaba los datos y complicaba el seed idempotente.
