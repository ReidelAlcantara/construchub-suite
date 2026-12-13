-- ===================================================================
-- F-D.5(a) — ESQUEMAS CONSOLIDADOS (@@schema en el cliente Prisma)
-- ===================================================================
-- El dominio pasa a las TABLAS FÍSICAS del esquema "construchub" y la
-- identidad de plataforma (Better Auth) al esquema "auth" — la forma
-- definitiva que dejó la consolidación de F-D.6.
--
-- Esta migración es el puente para bases NUEVAS (E2E de la CI,
-- desarrollo local): el replay del histórico crea todo SIN calificar
-- (esquema public) y aquí cada objeto se reubica a su esquema
-- definitivo. Contra la base CONSOLIDADA de producción es UN NO-OP
-- verificable: los objetos ya viven en sus esquemas y en public solo
-- quedan las VISTAS puente de F-D.6 (una vista NO está en pg_tables,
-- así que el guard salta cada movimiento).
--
-- El ledger _prisma_migrations NO se toca: no es un modelo y su casa
-- es public (migrate deploy lo resuelve por search_path en cualquier
-- base). Ensayado en clúster PG 18 local (patrón F-D.6) antes de
-- salir: consolidada → no-op; fresca → replay + reubicación + seed.
-- ===================================================================

-- Esquemas destino (idempotente en ambos escenarios).
CREATE SCHEMA IF NOT EXISTS "construchub";
CREATE SCHEMA IF NOT EXISTS "auth";

-- -------------------------------------------------------------------
-- 1) Tablas de negocio: public → construchub
--    (solo si existen como TABLA en public — en la consolidada son
--    vistas puente y el guard las salta)
-- -------------------------------------------------------------------
DO $$
DECLARE
  t text;
  negocio text[] := ARRAY[
    'ActividadCronograma', 'AdjuntoDocumento', 'AnotacionLibroObra',
    'AppVersion', 'AreaCantidad', 'AreaEjecucion', 'BloqueoObra',
    'CartaLimite', 'CartaLimiteItem', 'CertificacionObra',
    'ConfiguracionItem', 'DependenciaActividad', 'DocumentoExpediente',
    'EjercicioContable', 'ExpedienteObra', 'FacturaComercial',
    'FacturaServicio', 'FotoObra', 'HabitacionFueraOrden',
    'ImportacionCronograma', 'InformeEjecucionInversion', 'IntentoLogin',
    'InventarioItem', 'LineaBaseCronograma', 'MaterialVale',
    'ModeloPrecons3', 'Movimiento', 'Notificacion', 'NotificacionLeida',
    'ObjetoObra', 'Obra', 'OfertaComercial', 'PresupuestoObra',
    'RepresentanteDesignado', 'Sesion', 'SolicitudOferta', 'Usuario',
    'ValeSalida'
  ];
BEGIN
  FOREACH t IN ARRAY negocio LOOP
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = t) THEN
      EXECUTE format('ALTER TABLE public.%I SET SCHEMA construchub', t);
    END IF;
  END LOOP;
END
$$;

-- -------------------------------------------------------------------
-- 2) Identidad de plataforma: public → auth
-- -------------------------------------------------------------------
DO $$
DECLARE
  t text;
  identidad text[] := ARRAY[
    'plataforma_user', 'plataforma_account', 'plataforma_session',
    'plataforma_verification', 'plataforma_two_factor'
  ];
BEGIN
  FOREACH t IN ARRAY identidad LOOP
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = t) THEN
      EXECUTE format('ALTER TABLE public.%I SET SCHEMA auth', t);
    END IF;
  END LOOP;
END
$$;

-- -------------------------------------------------------------------
-- 3) Tipos enum del dominio: public → construchub
--    (el cliente califica los casts de enum con su esquema; en la
--    consolidada ya viven en construchub — el guard los salta)
-- -------------------------------------------------------------------
DO $$
DECLARE
  e text;
  dominio text[] := ARRAY[
    'RolUsuario', 'PeriodoFoto', 'ResponsabilidadHabitacion',
    'TipoRelacionActividad', 'OrigenImportacionCronograma',
    'EspecialidadCartaLimite', 'TipoMovimiento', 'TipoConfiguracion',
    'EstadoDocumento', 'TipoAdjunto', 'RefAdjunto',
    'TipoModeloPrecons3', 'CategoriaFacturaServicio',
    'EstadoExpediente', 'ResultadoDocumento', 'TipoDocumentoExpediente',
    'EstadoOferta', 'RolRepresentante', 'TipoNotificacion'
  ];
BEGIN
  FOREACH e IN ARRAY dominio LOOP
    IF EXISTS (
      SELECT 1
      FROM pg_type t
      JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = 'public' AND t.typname = e AND t.typtype = 'e'
    ) THEN
      EXECUTE format('ALTER TYPE public.%I SET SCHEMA construchub', e);
    END IF;
  END LOOP;
END
$$;

-- -------------------------------------------------------------------
-- 4) Deriva preexistente de F-D.1 (hallada por el chequeo de deriva
--    del ensayo): la migración histórica creó además un índice NO
--    único sobre usuario_legado_id que el schema nunca declaró —
--    redundante, la columna ya es @unique (su índice único sirve toda
--    búsqueda). Se retira para que migraciones == schema EXACTO.
--    Idempotente: en bases donde no existe, no hace nada.
-- -------------------------------------------------------------------
DROP INDEX IF EXISTS "auth"."plataforma_user_usuario_legado_id_idx";
