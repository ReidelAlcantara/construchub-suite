-- ===================================================================
-- MIGRACIÓN v1.39.0: columna "Última edición" en la pantalla de Obras
-- ===================================================================
-- Nueva pareja de campos en Obra y ObjetoObra para rastrear el último
-- usuario que ABRIÓ o MODIFICÓ el registro:
--   - ultimaEdicionUsuarioId: quién (FK opcional a Usuario, SetNull)
--   - ultimaEdicionEn:        cuándo (timestamp)
-- Se estampa al abrir el detalle (POST /apertura) y en cada mutación
-- (crear/editar obra, crear/editar/eliminar objeto, cronograma,
-- restaurar). La lista de obras reemplaza la columna "Responsable"
-- por "Última edición" (nombre + tiempo relativo), y las tarjetas de
-- objetos muestran la misma información.
--
-- En producción el schema se sincroniza con `prisma db push`
-- (vercel.json); esta migración queda como referencia del cambio
-- (misma convención que las migraciones v1.28.0–v1.38.0). El backfill
-- de filas existentes se documenta aquí y se ejecuta por separado.
-- ===================================================================

-- Columnas nuevas en "Obra"
ALTER TABLE "Obra" ADD COLUMN "ultimaEdicionUsuarioId" TEXT;
ALTER TABLE "Obra" ADD COLUMN "ultimaEdicionEn" TIMESTAMP(3);

-- Columnas nuevas en "ObjetoObra"
ALTER TABLE "ObjetoObra" ADD COLUMN "ultimaEdicionUsuarioId" TEXT;
ALTER TABLE "ObjetoObra" ADD COLUMN "ultimaEdicionEn" TIMESTAMP(3);

-- FKs opcionales (SetNull: si el usuario se elimina, el sello queda
-- en null y la UI cae al fallback visual, no rompe).
ALTER TABLE "Obra" ADD CONSTRAINT "Obra_ultimaEdicionUsuarioId_fkey"
  FOREIGN KEY ("ultimaEdicionUsuarioId") REFERENCES "Usuario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ObjetoObra" ADD CONSTRAINT "ObjetoObra_ultimaEdicionUsuarioId_fkey"
  FOREIGN KEY ("ultimaEdicionUsuarioId") REFERENCES "Usuario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- ===================================================================
-- BACKFILL (referencia): las obras/objetos existentes arrancan con su
-- creador como "última edición" y updatedAt como momento (aproximación
-- razonable hasta que alguien abra o modifique el registro). La UI
-- aplica este mismo fallback en runtime para filas sin sello.
-- ===================================================================
-- UPDATE "Obra"
--   SET "ultimaEdicionUsuarioId" = "usuarioId",
--       "ultimaEdicionEn" = "updatedAt"
--   WHERE "ultimaEdicionUsuarioId" IS NULL;
--
-- UPDATE "ObjetoObra"
--   SET "ultimaEdicionUsuarioId" = "usuarioId",
--       "ultimaEdicionEn" = "updatedAt"
--   WHERE "ultimaEdicionUsuarioId" IS NULL;
