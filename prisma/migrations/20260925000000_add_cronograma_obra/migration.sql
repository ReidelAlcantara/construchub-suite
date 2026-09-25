-- ===================================================================
-- MIGRATION: Cronograma de ejecución de obras (v1.19.0)
-- ===================================================================
-- Añade a la tabla Obra los campos del cronograma de ejecución:
--   - fechaInicio  : fecha de inicio planificada (nullable)
--   - fechaFin     : fecha de terminación planificada / plazo (nullable)
--   - terminada    : marcador de obra terminada (default false)
--   - fechaFinReal : fecha real de terminación, registrada al marcar
--
-- El estado del cronograma NO se almacena: se calcula en tiempo real
-- (en término con días restantes, atrasada por X días, terminada
-- cumpliendo el cronograma o terminada con X días de atraso).
--
-- Columnas aditivas y nullables: seguro en producción (el código
-- anterior las ignora). Aplicada automáticamente por el build de
-- Vercel (npx prisma db push); este SQL la documenta explícitamente.
-- ===================================================================

ALTER TABLE "Obra" ADD COLUMN IF NOT EXISTS "fechaInicio" TIMESTAMP(3);
ALTER TABLE "Obra" ADD COLUMN IF NOT EXISTS "fechaFin" TIMESTAMP(3);
ALTER TABLE "Obra" ADD COLUMN IF NOT EXISTS "terminada" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Obra" ADD COLUMN IF NOT EXISTS "fechaFinReal" TIMESTAMP(3);

-- Índices para consultas de seguimiento (obras atrasadas / por vencer)
CREATE INDEX IF NOT EXISTS "Obra_fechaFin_idx" ON "Obra"("fechaFin");
CREATE INDEX IF NOT EXISTS "Obra_terminada_idx" ON "Obra"("terminada");
