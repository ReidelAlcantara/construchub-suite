-- ============================================================================
-- F-B.6 · Baseline de migraciones de Control de Obra
-- ============================================================================
-- Esquema EXACTO que ya tiene la BD de producción de Neon "control-obra-cuba"
-- (construido con api/schema.sql, hoy retirado: este archivo pasa a ser el SQL
-- canónico). Estado final de todas las versiones del schema.sql histórico:
--   - v1: tablas base; v2 (2026-12-04): monto_renglones_cup y codigo_suministro
--     plegados inline; v3 (2026-12-04, v1.2.1): los UNIQUE(obra_id, numero)
--     completos DROPPED y sustituidos por índices únicos PARCIALES sobre filas
--     vivas (WHERE deleted = 0) para que el soft-delete LWW nunca choque con
--     filas muertas al re-crear números.
-- La BD de producción no tiene tabla _prisma_migrations (se construyó con SQL
-- crudo): el bootstrap de `migrate deploy` (F-D.6, consolidación de base) la
-- marca como aplicada con `prisma migrate resolve --applied 0_init` — mismo
-- patrón del bootstrap de ConstrucHub (F-B.5). Este build NO toca la BD: las
-- funciones /api conectan en runtime; las migraciones versionadas corren en
-- local (db:migrate) y en la plataforma consolidada.
--
-- Los TRES índices que Prisma no expresa en el DSL viven SOLO aquí:
--   uq_supl_obra_numero_vivo, uq_cert_obra_numero_vivo, idx_partidas_origen.
-- `prisma migrate diff --to-schema-datamodel` los reporta como drift conocido
-- (DROP INDEX) y NO se tocan nunca.
-- ============================================================================

-- Obras
CREATE TABLE "obras" (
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
CREATE INDEX "idx_obras_constructor" ON "obras" ("constructor");
CREATE INDEX "idx_obras_deleted" ON "obras" ("deleted");

-- Suplementos (v2: monto_renglones_cup inline; v3: UNIQUE completo → parcial)
CREATE TABLE "suplementos" (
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
  CONSTRAINT "suplementos_obra_id_fkey" FOREIGN KEY ("obra_id") REFERENCES "obras"("id") ON DELETE CASCADE
);
CREATE INDEX "idx_supl_obra" ON "suplementos" ("obra_id");
CREATE UNIQUE INDEX "uq_supl_obra_numero_vivo" ON "suplementos" ("obra_id", "numero") WHERE "deleted" = 0;

-- Partidas presupuestadas
CREATE TABLE "partidas" (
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
  CONSTRAINT "partidas_obra_id_fkey" FOREIGN KEY ("obra_id") REFERENCES "obras"("id") ON DELETE CASCADE
);
CREATE INDEX "idx_partidas_obra_codigo" ON "partidas" ("obra_id", "codigo");
CREATE INDEX "idx_partidas_origen" ON "partidas" ("obra_id", ("origen"->>'tipo'));
CREATE INDEX "idx_partidas_updated" ON "partidas" ("updated_at");

-- Certificaciones (v2: monto_renglones_cup inline; v3: UNIQUE completo → parcial)
CREATE TABLE "certificaciones" (
  "id"                  UUID NOT NULL,
  "obra_id"             UUID NOT NULL,
  "numero"              INTEGER NOT NULL,
  "periodo"             TEXT NOT NULL,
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
  CONSTRAINT "certificaciones_obra_id_fkey" FOREIGN KEY ("obra_id") REFERENCES "obras"("id") ON DELETE CASCADE
);
CREATE INDEX "idx_cert_obra" ON "certificaciones" ("obra_id", "fecha_registro");
CREATE UNIQUE INDEX "uq_cert_obra_numero_vivo" ON "certificaciones" ("obra_id", "numero") WHERE "deleted" = 0;

-- Líneas de certificación (sin rev/deleted: apéndice de la certificación)
CREATE TABLE "lineas_cert" (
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
  CONSTRAINT "lineas_cert_certificacion_id_fkey" FOREIGN KEY ("certificacion_id") REFERENCES "certificaciones"("id") ON DELETE CASCADE
);
CREATE INDEX "idx_lineas_cert_cert" ON "lineas_cert" ("certificacion_id");
CREATE INDEX "idx_lineas_obra_codigo" ON "lineas_cert" ("obra_id", "codigo");
CREATE INDEX "idx_lineas_partida" ON "lineas_cert" ("partida_id");

-- Conceptos normativos (hoja resumen 1-23)
CREATE TABLE "conceptos_normativa" (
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
  CONSTRAINT "conceptos_normativa_obra_id_fkey" FOREIGN KEY ("obra_id") REFERENCES "obras"("id") ON DELETE CASCADE
);
CREATE INDEX "idx_normativa_obra" ON "conceptos_normativa" ("obra_id", "numero");

-- Catálogo de configuración global (v4, v1.3.0): sin FK y sin UNIQUE — el sync
-- LWW nunca debe fallar por duplicados entre dispositivos (la lectura deduplica)
CREATE TABLE "config_items" (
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
CREATE INDEX "idx_config_tipo" ON "config_items" ("tipo", "valor");

-- Ledger de sincronización: auditoría de quién empujó qué y cuándo
CREATE TABLE "sync_log" (
  "op_id"     TEXT NOT NULL,
  "entity"    TEXT NOT NULL,
  "entity_id" UUID NOT NULL,
  "action"    TEXT NOT NULL,
  "device_id" TEXT,
  "pushed_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "sync_log_pkey" PRIMARY KEY ("op_id")
);
