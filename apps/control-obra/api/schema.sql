-- ============================================================================
-- CONTROL DE OBRA CUBA — Esquema PostgreSQL (Neon)
-- Réplica servidor del modelo local. Sincronización LWW por (id, rev).
-- Ejecutar contra: DATABASE_URL del proyecto Neon "control-obra-cuba"
-- ============================================================================

CREATE TABLE IF NOT EXISTS obras (
  id                UUID PRIMARY KEY,
  nombre            TEXT NOT NULL,
  codigo_obra       TEXT,
  constructor       TEXT NOT NULL,
  numero_contrato   TEXT NOT NULL,
  objeto_obra       TEXT,
  ubicacion         TEXT,
  inversionista     TEXT,
  fecha_contrato    TIMESTAMPTZ,
  monto_contrato_cup   NUMERIC(16,2) NOT NULL DEFAULT 0,
  monto_suplementos_cup NUMERIC(16,2) NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL,
  updated_at        TIMESTAMPTZ NOT NULL,
  rev               BIGINT NOT NULL DEFAULT 1,
  deleted           SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_obras_constructor ON obras (constructor);
CREATE INDEX IF NOT EXISTS idx_obras_deleted ON obras (deleted);

CREATE TABLE IF NOT EXISTS suplementos (
  id           UUID PRIMARY KEY,
  obra_id      UUID NOT NULL REFERENCES obras(id) ON DELETE CASCADE,
  numero       INTEGER NOT NULL,
  descripcion  TEXT NOT NULL,
  fecha        TIMESTAMPTZ,
  monto_cup    NUMERIC(16,2) NOT NULL DEFAULT 0,
  n_listados   INTEGER NOT NULL DEFAULT 1,
  created_at   TIMESTAMPTZ NOT NULL,
  updated_at   TIMESTAMPTZ NOT NULL,
  rev          BIGINT NOT NULL DEFAULT 1,
  deleted      SMALLINT NOT NULL DEFAULT 0,
  UNIQUE (obra_id, numero)
);
CREATE INDEX IF NOT EXISTS idx_supl_obra ON suplementos (obra_id);

CREATE TABLE IF NOT EXISTS partidas (
  id                UUID PRIMARY KEY,
  obra_id           UUID NOT NULL REFERENCES obras(id) ON DELETE CASCADE,
  codigo            TEXT NOT NULL,               -- código RC/UO PRECONS III
  codigo_suministro TEXT,                        -- si la fila es suministro
  descripcion       TEXT NOT NULL,
  um                TEXT NOT NULL,
  cantidad          NUMERIC(18,4) NOT NULL,
  precio_unitario   NUMERIC(16,4) NOT NULL,
  importe           NUMERIC(16,2) NOT NULL,
  etapa             TEXT,
  brigada           TEXT,
  listado           TEXT,
  origen            JSONB NOT NULL,              -- {tipo, suplementoId?, numeroSuplemento?}
  created_at        TIMESTAMPTZ NOT NULL,
  updated_at        TIMESTAMPTZ NOT NULL,
  rev               BIGINT NOT NULL DEFAULT 1,
  deleted           SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_partidas_obra_codigo ON partidas (obra_id, codigo);
CREATE INDEX IF NOT EXISTS idx_partidas_origen ON partidas (obra_id, (origen->>'tipo'));
CREATE INDEX IF NOT EXISTS idx_partidas_updated ON partidas (updated_at);

CREATE TABLE IF NOT EXISTS certificaciones (
  id              UUID PRIMARY KEY,
  obra_id         UUID NOT NULL REFERENCES obras(id) ON DELETE CASCADE,
  numero          INTEGER NOT NULL,
  periodo         TEXT NOT NULL,
  fecha           TIMESTAMPTZ,
  fecha_registro  TIMESTAMPTZ NOT NULL,
  monto_cup       NUMERIC(16,2) NOT NULL,
  analisis        JSONB NOT NULL,                -- snapshot AnalisisCertificacion
  created_at      TIMESTAMPTZ NOT NULL,
  updated_at      TIMESTAMPTZ NOT NULL,
  rev             BIGINT NOT NULL DEFAULT 1,
  deleted         SMALLINT NOT NULL DEFAULT 0,
  UNIQUE (obra_id, numero)
);
CREATE INDEX IF NOT EXISTS idx_cert_obra ON certificaciones (obra_id, fecha_registro);

CREATE TABLE IF NOT EXISTS lineas_cert (
  id               UUID PRIMARY KEY,
  certificacion_id UUID NOT NULL REFERENCES certificaciones(id) ON DELETE CASCADE,
  obra_id          UUID NOT NULL,
  partida_id       UUID,
  codigo           TEXT NOT NULL,
  descripcion      TEXT NOT NULL,
  um               TEXT,
  cantidad         NUMERIC(18,4) NOT NULL,
  precio_unitario  NUMERIC(16,4) NOT NULL DEFAULT 0,
  importe          NUMERIC(16,2) NOT NULL DEFAULT 0,
  etapa            TEXT,
  created_at       TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lineas_cert_cert ON lineas_cert (certificacion_id);
CREATE INDEX IF NOT EXISTS idx_lineas_obra_codigo ON lineas_cert (obra_id, codigo);
CREATE INDEX IF NOT EXISTS idx_lineas_partida ON lineas_cert (partida_id);

-- Tabla resumen normativa (conceptos 1-23 de la hoja resumen del constructor)
CREATE TABLE IF NOT EXISTS conceptos_normativa (
  id               UUID PRIMARY KEY,
  obra_id          UUID NOT NULL REFERENCES obras(id) ON DELETE CASCADE,
  origen_documento TEXT NOT NULL,                   -- 'contrato' | 'suplemento:N'
  numero           TEXT NOT NULL,                   -- "17", "10.4"…
  descripcion      TEXT NOT NULL,
  importe_cup      NUMERIC(16,2) NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL,
  updated_at       TIMESTAMPTZ NOT NULL,
  rev              BIGINT NOT NULL DEFAULT 1,
  deleted          SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_normativa_obra ON conceptos_normativa (obra_id, numero);

-- Añadidos v2 (2026-12-04): desglose renglones/suministros + código suministro en líneas
ALTER TABLE suplementos     ADD COLUMN IF NOT EXISTS monto_renglones_cup NUMERIC(16,2) NOT NULL DEFAULT 0;
ALTER TABLE certificaciones ADD COLUMN IF NOT EXISTS monto_renglones_cup NUMERIC(16,2) NOT NULL DEFAULT 0;
ALTER TABLE lineas_cert     ADD COLUMN IF NOT EXISTS codigo_suministro TEXT;

-- Ledger de sincronización: auditoría de quién empujó qué y cuándo
CREATE TABLE IF NOT EXISTS sync_log (
  op_id      TEXT PRIMARY KEY,   -- idempotencia
  entity     TEXT NOT NULL,
  entity_id  UUID NOT NULL,
  action     TEXT NOT NULL,
  device_id  TEXT,
  pushed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Añadidos v3 (2026-12-04, v1.2.1 — fix cola interminable al eliminar obras):
-- el sync ahora es soft-delete. Los UNIQUE(obra_id, numero) impedirían borrar
-- una obra y re-crear otra con el mismo nº de suplemento/certificación, así
-- que se convierten en índices parciales que solo aplican a filas vivas.
ALTER TABLE suplementos DROP CONSTRAINT IF EXISTS suplementos_obra_id_numero_key;
ALTER TABLE certificaciones DROP CONSTRAINT IF EXISTS certificaciones_obra_id_numero_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_supl_obra_numero_vivo ON suplementos (obra_id, numero) WHERE deleted = 0;
CREATE UNIQUE INDEX IF NOT EXISTS uq_cert_obra_numero_vivo ON certificaciones (obra_id, numero) WHERE deleted = 0;

-- Resurrección imposible: una fila borrada con rev alta ya no puede ser
-- sobrevivida por upserts rezagados de rev menor (protección LWW del push).

-- v4 (2026-12-08, v1.3.0): catálogo de configuración global (listas
-- desplegables). Sin FK (entidad global) y sin UNIQUE para que el sync LWW
-- nunca falle por duplicados entre dispositivos (la lectura deduplica).
CREATE TABLE IF NOT EXISTS config_items (
  id          UUID PRIMARY KEY,
  tipo        TEXT NOT NULL,          -- 'constructor' | 'objetoObra' | 'ubicacion' | 'inversionista'
  valor       TEXT NOT NULL,
  descripcion TEXT,
  created_at  TIMESTAMPTZ NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL,
  rev         BIGINT NOT NULL DEFAULT 1,
  deleted     SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_config_tipo ON config_items (tipo, valor);
