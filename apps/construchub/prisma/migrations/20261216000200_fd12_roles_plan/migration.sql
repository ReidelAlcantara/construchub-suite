-- ===================================================================
-- F-E.6 — FD-12: roles por módulo y plan de suscripción (prueba 30
-- días) en la identidad de plataforma
-- ===================================================================
-- roles_por_modulo (JSONB): rol de CADA módulo ('gestion'/'obra'/
-- 'precons' → ADMIN/EDITOR/LECTOR) independiente del rol global
-- legacy; NULL = hereda del rol global. plan + plan_prueba_desde:
-- 'PRUEBA_30' al registrarse (la pasarela futura escribirá 'ACTIVO'
-- por webhook; el dominio expira la prueba POR CÁLCULO en runtime,
-- sin cron). F-D.6: la tabla física vive en el esquema auth y public
-- la puentea con una vista — el DO bloque altera la TABLA física
-- donde esté. Idempotente para migrate deploy.
-- ===================================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'auth' AND table_name = 'plataforma_user' AND table_type = 'BASE TABLE'
  ) THEN
    ALTER TABLE auth.plataforma_user
      ADD COLUMN IF NOT EXISTS roles_por_modulo JSONB,
      ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'PRUEBA_30',
      ADD COLUMN IF NOT EXISTS plan_prueba_desde TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
  ELSE
    ALTER TABLE plataforma_user
      ADD COLUMN IF NOT EXISTS roles_por_modulo JSONB,
      ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'PRUEBA_30',
      ADD COLUMN IF NOT EXISTS plan_prueba_desde TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
  END IF;
END $$;
