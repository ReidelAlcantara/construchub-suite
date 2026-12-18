-- ===================================================================
-- SESIÓN 35 · HALLAZGO 3 — VISTAS PUENTE DE LA TOPOLOGÍA CONSOLIDADA
-- ===================================================================
-- El dueño único de migraciones es ahora el shell (vercel.json con
-- `prisma migrate deploy` guardado por VERCEL_ENV=production): el
-- replay de ESTA carpeta debe producir la MISMA topología que
-- producción — esquemas físicos (auth, construchub, controlobra) y
-- las vistas puente de public que el cliente del shell lee SIN
-- calificar (search_path). El incidente del 16-12 (login del dueño
-- roto, P2022) enseñó que la CI reproducía los esquemas físicos pero
-- NO las vistas: las bases nuevas quedaban ciegas al riesgo.
--
-- Esta migración crea las 13 vistas puente que el replay puede
-- garantizar (las tablas físicas de auth y controlobra nacen en el
-- propio replay). Las vistas sobre el esquema precons (Renglon,
-- Grupo, ...) solo existen en producción — llegaron con F-D.6 sobre
-- tablas sincronizadas por db push de preconsnav, fuera de este
-- histórico — y quedan fuera, igual que hoy.
--
-- Definiciones: LAS MISMAS de producción (extraídas de pg_views de la
-- base consolidada, sesión 35, listas de columnas explícitas — el
-- hotfix 0.29.1 y el contrato de refrescar_vistas_puente() de la
-- sesión 34 las mantienen). CREATE OR REPLACE las hace idempotentes:
-- contra producción son un no-op de definición (misma lista, mismo
-- FROM) y contra bases nuevas las crean.
--
-- El contrato de la sesión 34 aplica: toda migración futura que
-- añada columnas a una tabla física puenteada termina llamando
-- SELECT public.refrescar_vistas_puente();
-- ===================================================================

-- ── Identidad de plataforma (auth) ────────────────────────────────
CREATE OR REPLACE VIEW public."plataforma_user" AS
  SELECT id, name, email, email_verified, image, created_at,
         updated_at, rol, activo, usuario_legado_id, "pinHash",
         two_factor_enabled, roles_por_modulo, plan, plan_prueba_desde
  FROM auth.plataforma_user;

CREATE OR REPLACE VIEW public."plataforma_account" AS
  SELECT id, user_id, account_id, provider_id, access_token,
         refresh_token, id_token, access_token_expires_at,
         refresh_token_expires_at, scope, password, created_at,
         updated_at
  FROM auth.plataforma_account;

CREATE OR REPLACE VIEW public."plataforma_session" AS
  SELECT id, user_id, expires_at, token, ip_address, user_agent,
         created_at, updated_at
  FROM auth.plataforma_session;

CREATE OR REPLACE VIEW public."plataforma_verification" AS
  SELECT id, identifier, value, expires_at, created_at, updated_at
  FROM auth.plataforma_verification;

CREATE OR REPLACE VIEW public."plataforma_two_factor" AS
  SELECT id, user_id, secret, backup_codes, verified, created_at,
         failed_verification_count, locked_until
  FROM auth.plataforma_two_factor;

-- ── Módulo del inversionista (controlobra) ────────────────────────
CREATE OR REPLACE VIEW public."obras" AS
  SELECT id, nombre, codigo_obra, constructor, numero_contrato,
         objeto_obra, ubicacion, inversionista, fecha_contrato,
         monto_contrato_cup, monto_suplementos_cup, created_at,
         updated_at, rev, deleted
  FROM controlobra.obras;

CREATE OR REPLACE VIEW public."suplementos" AS
  SELECT id, obra_id, numero, descripcion, fecha, monto_cup,
         n_listados, created_at, updated_at, rev, deleted,
         monto_renglones_cup
  FROM controlobra.suplementos;

CREATE OR REPLACE VIEW public."partidas" AS
  SELECT id, obra_id, codigo, codigo_suministro, descripcion, um,
         cantidad, precio_unitario, importe, etapa, brigada, listado,
         origen, created_at, updated_at, rev, deleted
  FROM controlobra.partidas;

CREATE OR REPLACE VIEW public."certificaciones" AS
  SELECT id, obra_id, numero, periodo, fecha, fecha_registro,
         monto_cup, analisis, created_at, updated_at, rev, deleted,
         monto_renglones_cup
  FROM controlobra.certificaciones;

CREATE OR REPLACE VIEW public."lineas_cert" AS
  SELECT id, certificacion_id, obra_id, partida_id, codigo,
         descripcion, um, cantidad, precio_unitario, importe, etapa,
         created_at, codigo_suministro
  FROM controlobra.lineas_cert;

CREATE OR REPLACE VIEW public."conceptos_normativa" AS
  SELECT id, obra_id, origen_documento, numero, descripcion,
         importe_cup, created_at, updated_at, rev, deleted
  FROM controlobra.conceptos_normativa;

CREATE OR REPLACE VIEW public."config_items" AS
  SELECT id, tipo, valor, descripcion, created_at, updated_at, rev,
         deleted
  FROM controlobra.config_items;

CREATE OR REPLACE VIEW public."sync_log" AS
  SELECT op_id, entity, entity_id, action, device_id, pushed_at
  FROM controlobra.sync_log;
