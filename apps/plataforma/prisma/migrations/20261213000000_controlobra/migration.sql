-- ============================================================================
-- F-B.6 · Baseline de Control de Obra — HALLAZGO 3: dueño único (sesión 35)
-- ============================================================================
-- Esquema EXACTO de las tablas del inversionista que ya tiene la base
-- consolidada de producción (Neon «construchub suite db», esquema
-- controlobra — verificado columna a columna contra producción en la
-- sesión 35). Estado final de todas las versiones del schema.sql
-- histórico:
--   - v1: tablas base; v2 (2026-12-04): monto_renglones_cup y
--     codigo_suministro plegados inline; v3 (2026-12-04, v1.2.1): los
--     UNIQUE(obra_id, numero) completos DROPPED y sustituidos por
--     índices únicos PARCIALES sobre filas vivas (WHERE deleted = 0)
--     para que el soft-delete LWW nunca choque con filas muertas al
--     re-crear números.
--
-- SESIÓN 35 (hallazgo 3 del informe de integraciones): esta carpeta de
-- migraciones (apps/plataforma/prisma/migrations) pasa a ser el DUEÑO
-- ÚNICO del esquema consolidado — el build del shell corre
-- `prisma migrate deploy` en los despliegues de PRODUCCIÓN (guardado
-- por VERCEL_ENV en vercel.json; el legacy dejó de migrar). Consecuencias
-- para ESTE baseline:
--   1. TODO es idempotente (CREATE SCHEMA/TABLE/INDEX IF NOT EXISTS):
--      contra producción cada objeto ya existe en controlobra y el
--      archivo es un NO-OP verificable (el ledger de producción no lo
--      registra: llegó a producción por F-D.6 con `migrate resolve` y
--      SQL crudo, antes de este dueño).
--   2. Las tablas nacen CALIFICADAS en el esquema controlobra (la
--      topología física de producción). El cliente Prisma del shell
--      lee SIN calificar (search_path public): la migración
--      20261219000000_vistas_puente_topologia crea las vistas puente
--      de public sobre estas tablas — la MISMA forma que producción.
--   3. Los TRES índices que Prisma no expresa en el DSL viven SOLO
--      aquí: uq_supl_obra_numero_vivo, uq_cert_obra_numero_vivo,
--      idx_partidas_origen (`prisma migrate diff` los reporta como
--      drift conocido y NO se tocan nunca).
--   4. Las FK van INLINE en el CREATE TABLE (idempotencia total: si la
--      tabla existe — producción — nada se re-agrega con ALTER).
-- ============================================================================
-- El bootstrap de las bases NUEVAS (E2E de la CI, desarrollo local) es
-- ahora el MISMO replay: 0_init → … → este baseline → esquemas
-- consolidados → FD-4/FD-9/FD-12/vista → vistas puente — la CI pasa
-- a reproducir la topología de producción (esquemas físicos + vistas),
-- que era justo lo que el incidente del 16-12 demostró que faltaba.
-- ============================================================================

-- Esquema del inversionista (idempotente: en producción ya existe).
CREATE SCHEMA IF NOT EXISTS "controlobra";

-- Obras
CREATE TABLE IF NOT EXISTS "controlobra"."obras" (
  "id"                   UUID NOT NULL,
  "nombre"               TEXT NOT NULL,
  "codigo_obra"          TEXT,
  "constructor"          TEXT NOT NULL,
  "numero_contrato"      TEXT NOT NULL,
  "objeto_obra"          TEXT,
  "ubicacion"            TEXT,
  "inversionista"        TEXT,
  "fecha_contrato"       TIMESTAMPTZ,
  "monto_contrato_cup"   NUMERIC(16,2) NOT NULL DEFAULT 0,
  "monto_suplementos_cup" NUMERIC(16,2) NOT NULL DEFAULT 0,
  "created_at"           TIMESTAMPTZ NOT NULL,
  "updated_at"           TIMESTAMPTZ NOT NULL,
  "rev"                  BIGINT NOT NULL DEFAULT 1,
  "deleted"              SMALLINT NOT NULL DEFAULT 0,
  CONSTRAINT "obras_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "idx_obras_constructor" ON "controlobra"."obras" ("constructor");
CREATE INDEX IF NOT EXISTS "idx_obras_deleted" ON "controlobra"."obras" ("deleted");

-- Suplementos (v2: monto_renglones_cup inline; v3: UNIQUE completo → parcial)
CREATE TABLE IF NOT EXISTS "controlobra"."suplementos" (
  "id"                   UUID NOT NULL,
  "obra_id"              UUID NOT NULL,
  "numero"               INTEGER NOT NULL,
  "descripcion"          TEXT NOT NULL,
  "fecha"                TIMESTAMPTZ,
  "monto_cup"            NUMERIC(16,2) NOT NULL DEFAULT 0,
  "monto_renglones_cup"  NUMERIC(16,2) NOT NULL DEFAULT 0,
  "n_listados"           INTEGER NOT NULL DEFAULT 1,
  "created_at"           TIMESTAMPTZ NOT NULL,
  "updated_at"           TIMESTAMPTZ NOT NULL,
  "rev"                  BIGINT NOT NULL DEFAULT 1,
  "deleted"              SMALLINT NOT NULL DEFAULT 0,
  CONSTRAINT "suplementos_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "suplementos_obra_id_fkey" FOREIGN KEY ("obra_id") REFERENCES "controlobra"."obras"("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_supl_obra" ON "controlobra"."suplementos" ("obra_id");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_supl_obra_numero_vivo" ON "controlobra"."suplementos" ("obra_id", "numero") WHERE "deleted" = 0;

-- Partidas presupuestadas
CREATE TABLE IF NOT EXISTS "controlobra"."partidas" (
  "id"                UUID NOT NULL,
  "obra_id"           UUID NOT NULL,
  "codigo"            TEXT NOT NULL,
  "codigo_suministro" TEXT,
  "descripcion"       TEXT NOT NULL,
  "um"                TEXT NOT NULL,
  "cantidad"          NUMERIC(18,4) NOT NULL,
  "precio_unitario"   NUMERIC(16,4) NOT NULL,
  "importe"           NUMERIC(16,2) NOT NULL,
  "etapa"             TEXT,
  "brigada"           TEXT,
  "listado"           TEXT,
  "origen"            JSONB NOT NULL,
  "created_at"        TIMESTAMPTZ NOT NULL,
  "updated_at"        TIMESTAMPTZ NOT NULL,
  "rev"               BIGINT NOT NULL DEFAULT 1,
  "deleted"           SMALLINT NOT NULL DEFAULT 0,
  CONSTRAINT "partidas_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "partidas_obra_id_fkey" FOREIGN KEY ("obra_id") REFERENCES "controlobra"."obras"("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_partidas_obra_codigo" ON "controlobra"."partidas" ("obra_id", "codigo");
CREATE INDEX IF NOT EXISTS "idx_partidas_origen" ON "controlobra"."partidas" ("obra_id", ("origen"->>'tipo'));
CREATE INDEX IF NOT EXISTS "idx_partidas_updated" ON "controlobra"."partidas" ("updated_at");

-- Certificaciones (v2: monto_renglones_cup inline; v3: UNIQUE completo → parcial)
CREATE TABLE IF NOT EXISTS "controlobra"."certificaciones" (
  "id"                  UUID NOT NULL,
  "obra_id"             UUID NOT NULL,
  "numero"              INTEGER NOT NULL,
  "periodo"            TEXT NOT NULL,
  "fecha"               TIMESTAMPTZ,
  "fecha_registro"      TIMESTAMPTZ NOT NULL,
  "monto_cup"           NUMERIC(16,2) NOT NULL,
  "monto_renglones_cup" NUMERIC(16,2) NOT NULL DEFAULT 0,
  "analisis"            JSONB NOT NULL,
  "created_at"          TIMESTAMPTZ NOT NULL,
  "updated_at"          TIMESTAMPTZ NOT NULL,
  "rev"                 BIGINT NOT NULL DEFAULT 1,
  "deleted"             SMALLINT NOT NULL DEFAULT 0,
  CONSTRAINT "certificaciones_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "certificaciones_obra_id_fkey" FOREIGN KEY ("obra_id") REFERENCES "controlobra"."obras"("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_cert_obra" ON "controlobra"."certificaciones" ("obra_id", "fecha_registro");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_cert_obra_numero_vivo" ON "controlobra"."certificaciones" ("obra_id", "numero") WHERE "deleted" = 0;

-- Líneas de certificación (sin rev/deleted: apéndice de la certificación)
CREATE TABLE IF NOT EXISTS "controlobra"."lineas_cert" (
  "id"                UUID NOT NULL,
  "certificacion_id"  UUID NOT NULL,
  "obra_id"           UUID NOT NULL,
  "partida_id"        UUID,
  "codigo"            TEXT NOT NULL,
  "codigo_suministro" TEXT,
  "descripcion"       TEXT NOT NULL,
  "um"                TEXT,
  "cantidad"          NUMERIC(18,4) NOT NULL,
  "precio_unitario"   NUMERIC(16,4) NOT NULL DEFAULT 0,
  "importe"           NUMERIC(16,2) NOT NULL DEFAULT 0,
  "etapa"             TEXT,
  "created_at"        TIMESTAMPTZ NOT NULL,
  CONSTRAINT "lineas_cert_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lineas_cert_certificacion_id_fkey" FOREIGN KEY ("certificacion_id") REFERENCES "controlobra"."certificaciones"("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_lineas_cert_cert" ON "controlobra"."lineas_cert" ("certificacion_id");
CREATE INDEX IF NOT EXISTS "idx_lineas_obra_codigo" ON "controlobra"."lineas_cert" ("obra_id", "codigo");
CREATE INDEX IF NOT EXISTS "idx_lineas_partida" ON "controlobra"."lineas_cert" ("partida_id");

-- Conceptos normativos (hoja resumen 1-23)
CREATE TABLE IF NOT EXISTS "controlobra"."conceptos_normativa" (
  "id"               UUID NOT NULL,
  "obra_id"          UUID NOT NULL,
  "origen_documento" TEXT NOT NULL,
  "numero"           TEXT NOT NULL,
  "descripcion"      TEXT NOT NULL,
  "importe_cup"      NUMERIC(16,2) NOT NULL DEFAULT 0,
  "created_at"       TIMESTAMPTZ NOT NULL,
  "updated_at"       TIMESTAMPTZ NOT NULL,
  "rev"              BIGINT NOT NULL DEFAULT 1,
  "deleted"          SMALLINT NOT NULL DEFAULT 0,
  CONSTRAINT "conceptos_normativa_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "conceptos_normativa_obra_id_fkey" FOREIGN KEY ("obra_id") REFERENCES "controlobra"."obras"("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_normativa_obra" ON "controlobra"."conceptos_normativa" ("obra_id", "numero");

-- Catálogo de configuración global (v4, v1.3.0): sin FK y sin UNIQUE — el sync
-- LWW nunca debe fallar por duplicados entre dispositivos (la lectura deduplica)
CREATE TABLE IF NOT EXISTS "controlobra"."config_items" (
  "id"          UUID NOT NULL,
  "tipo"        TEXT NOT NULL,
  "valor"       TEXT NOT NULL,
  "descripcion" TEXT,
  "created_at"  TIMESTAMPTZ NOT NULL,
  "updated_at"  TIMESTAMPTZ NOT NULL,
  "rev"         BIGINT NOT NULL DEFAULT 1,
  "deleted"     SMALLINT NOT NULL DEFAULT 0,
  CONSTRAINT "config_items_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "idx_config_tipo" ON "controlobra"."config_items" ("tipo", "valor");

-- Ledger de sincronización: auditoría de quién empujó qué y cuándo
CREATE TABLE IF NOT EXISTS "controlobra"."sync_log" (
  "op_id"     TEXT NOT NULL,
  "entity"    TEXT NOT NULL,
  "entity_id" UUID NOT NULL,
  "action"    TEXT NOT NULL,
  "device_id" TEXT,
  "pushed_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "sync_log_pkey" PRIMARY KEY ("op_id")
);
