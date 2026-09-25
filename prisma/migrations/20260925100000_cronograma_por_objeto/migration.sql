-- ===================================================================
-- MIGRATION: Cronograma de ejecución por OBJETO de obra (v1.19.0)
-- ===================================================================
-- Corrige el diseño de la migración anterior (20260925000000):
-- el cronograma de ejecución (plazo + marcador de terminado) se
-- registra en cada OBJETO de obra, no en la obra.
--
-- La OBRA no guarda cronograma propio: lo CONSOLIDA en runtime a
-- partir de sus objetos hijos:
--   - fecha de inicio de la obra  = la fecha más antigua registrada
--                                   en sus objetos
--   - fecha de terminación        = la fecha de terminación (plazo)
--                                   más lejana de sus objetos
--   - obra "terminada"            = todos sus objetos terminados
--   - fecha real de terminación   = la última fecha real registrada
--
-- El estado (en término / atrasado / cumplió / terminado con atraso)
-- se calcula en runtime con domain/cronograma.ts, no se almacena.
--
-- IMPORTANTE: elimina las columnas añadidas a "Obra" por la
-- migración anterior (solo existían en el preview, nunca en
-- producción) y las añade a "ObjetoObra". Aplicación destructiva
-- documentada; el esquema real lo aplica `npx prisma db push`.
-- ===================================================================

-- 1) Quitar el cronograma de la tabla Obra (diseño anterior).
--    Los índices dependientes se eliminan en cascada con las columnas.
ALTER TABLE "Obra" DROP COLUMN IF EXISTS "fechaInicio";
ALTER TABLE "Obra" DROP COLUMN IF EXISTS "fechaFin";
ALTER TABLE "Obra" DROP COLUMN IF EXISTS "terminada";
ALTER TABLE "Obra" DROP COLUMN IF EXISTS "fechaFinReal";

-- 2) Añadir el cronograma a la tabla ObjetoObra.
ALTER TABLE "ObjetoObra" ADD COLUMN IF NOT EXISTS "fechaInicio" TIMESTAMP(3);
ALTER TABLE "ObjetoObra" ADD COLUMN IF NOT EXISTS "fechaFin" TIMESTAMP(3);
ALTER TABLE "ObjetoObra" ADD COLUMN IF NOT EXISTS "terminada" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ObjetoObra" ADD COLUMN IF NOT EXISTS "fechaFinReal" TIMESTAMP(3);

-- Índices para consultas de seguimiento (objetos atrasados / por vencer).
CREATE INDEX IF NOT EXISTS "ObjetoObra_fechaFin_idx" ON "ObjetoObra"("fechaFin");
CREATE INDEX IF NOT EXISTS "ObjetoObra_terminada_idx" ON "ObjetoObra"("terminada");
