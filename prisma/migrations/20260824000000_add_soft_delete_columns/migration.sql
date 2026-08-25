-- ===================================================================
-- MIGRATION: Añadir columnas deletedAt para soft-delete
-- ===================================================================
-- Añade el campo deletedAt (nullable DateTime) a las tablas Obra y
-- ObjetoObra. Permite el soft-delete: las obras se marcan con deletedAt
-- en vez de borrarse físicamente, conservándolas para auditoría y
-- posible restauración.
--
-- Las queries del repositorio filtran WHERE deletedAt IS NULL para
-- excluir automáticamente las obras marcadas como eliminadas.
-- ===================================================================

-- Añadir columna deletedAt a Obra
ALTER TABLE "Obra" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);

-- Añadir columna deletedAt a ObjetoObra
ALTER TABLE "ObjetoObra" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);

-- Índices para acelerar queries con filtro deletedAt IS NULL
CREATE INDEX IF NOT EXISTS "Obra_deletedAt_idx" ON "Obra"("deletedAt");
CREATE INDEX IF NOT EXISTS "ObjetoObra_deletedAt_idx" ON "ObjetoObra"("deletedAt");
