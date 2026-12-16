-- ===================================================================
-- F-E.6 — FD-12: roles por módulo y plan de suscripción (prueba 30
-- días) — BASELINE de identidad del shell (plataforma)
-- ===================================================================
-- Espejo de la 20261216000200_fd12_roles_plan de apps/construchub
-- para bases NUEVAS (E2E/local): 0_init_auth crea plataforma_user
-- SIN calificar (public) y este baseline le añade las columnas de
-- FD-12 que el cliente Prisma del shell (regenerado con el schema
-- actualizado) ya escribe al sembrar. En producción el resolve es el
-- de siempre: el build de construchub corre migrate deploy sobre la
-- base consolidada y su DO-block altera la TABLA física
-- (auth.plataforma_user) donde esté — este DO-block reproduce la
-- MISMA decisión (auth física → alterar esa; si no → la local) y es
-- idempotente, así que correrlo en cualquier estado no-opera lo ya
-- aplicado. Mismo nombre de migración que la de construchub: sobre
-- una misma base ambas viajan como UN solo registro aplicado.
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
