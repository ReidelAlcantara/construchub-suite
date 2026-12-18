-- ===================================================================
-- HOTFIX (sesión 29): la vista puente public.plataforma_user queda
-- congelada sin las columnas FD-12 → 500 en todo el sign-in del shell
-- ===================================================================
-- F-D.6 dejó 56 vistas actualizables en public (SELECT * expandido a
-- las columnas del 12-12) sobre las tablas físicas de auth; el shell
-- consulta plataforma_user SIN calificar (sin @@schema) y resuelve
-- por la VISTA. FD-12 (20261216000200) alteró solo la TABLA física
-- auth.plataforma_user: la vista siguió sin roles_por_modulo/plan/
-- plan_prueba_desde y el cliente Prisma del shell — regenerado con
-- los campos nuevos por el deploy de fa25322 — revienta con P2022 en
-- cada SELECT de user: 500 en /api/auth/sign-in/email (incluso con
-- correo inexistente) y sesiones válidas muertas (el guard de
-- sesionActual() lee el usuario igual). El dueño no puede entrar.
--
-- Fix: recrear la VISTA con la lista EXPLÍCITA de columnas (id, name,
-- email, email_verified, image, created_at, updated_at, rol, activo,
-- usuario_legado_id, "pinHash", two_factor_enabled + las 3 de FD-12)
-- para que el SELECT * del cliente del shell vuelva a resolver.
--
-- Alcanza con la de user: account/session/verification/two_factor NO
-- cambiaron en F-E (la vista de account es la que firma el sign-in —
-- se recrea aquí POR PRECAUCIÓN también, mismo DDL del 12-12, para
-- que la vista referencie la tabla física explícitamente y ninguna
-- recreación futura de la familia quede huérfana).
--
-- No-op en bases NUEVAS (E2E de la CI, desarrollo local): allí la
-- migración 20261213120000 ya reubicó la tabla física (no hay vista
-- en public) y el guard de pg_views salta todo — el replay sigue
-- siendo 1:1 con el schema.
-- ===================================================================

-- -------------------------------------------------------------------
-- 1) public.plataforma_user: la vista congelada → lista explícita
--    con las columnas FD-12. Solo si EXISTE una vista (producción);
--    en bases nuevas no hay vista y no se toca nada.
-- -------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_views
    WHERE schemaname = 'public' AND viewname = 'plataforma_user'
  ) THEN
    EXECUTE 'CREATE OR REPLACE VIEW public.plataforma_user AS
      SELECT id, name, email, email_verified, image, created_at,
             updated_at, rol, activo, usuario_legado_id, "pinHash",
             two_factor_enabled,
             roles_por_modulo, plan, plan_prueba_desde
      FROM auth.plataforma_user';
  END IF;
END $$;

-- -------------------------------------------------------------------
-- 2) public.plataforma_account: misma forma explícita del 12-12
--    (sin columnas nuevas — F-E no la tocó), por precaución: la vista
--    original era SELECT * expandido; se fija explícita para que la
--    familia quede homogénea y auto-documentada.
-- -------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_views
    WHERE schemaname = 'public' AND viewname = 'plataforma_account'
  ) THEN
    EXECUTE 'CREATE OR REPLACE VIEW public.plataforma_account AS
      SELECT id, user_id, account_id, provider_id, access_token,
             refresh_token, id_token, access_token_expires_at,
             refresh_token_expires_at, scope, password, created_at,
             updated_at
      FROM auth.plataforma_account';
  END IF;
END $$;
