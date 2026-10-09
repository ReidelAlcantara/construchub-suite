-- ===================================================================
-- MIGRACIÓN v1.41.0: el sello "Última edición" llega a las Actividades
-- del cronograma, los Vales de salida y las Fotos de obra
-- ===================================================================
-- La misma pareja de campos de v1.39.0/v1.40.0, ahora en:
--   - ActividadCronograma: se estampa al MODIFICAR la actividad
--     (crear, editar, parte de avance en lote, importación masiva,
--     dependencias creadas o cortadas). La tabla del cronograma
--     muestra la columna «Últ. edición» con nombre + tiempo relativo.
--   - ValeSalida: se estampa al ABRIR (diálogo de edición o visor de
--     adjuntos/escáner) y al MODIFICAR (crear, editar, cambiar estado,
--     agregar/editar/eliminar materiales, adjuntar/eliminar escáner).
--     La lista de vales muestra la columna «Últ. edición».
--   - FotoObra: se estampa al ABRIR (lightbox) y al MODIFICAR (subir,
--     editar descripción/periodo). La galería y el lightbox muestran
--     la línea «Última edición».
--
-- En producción el schema se sincroniza con `prisma db push`
-- (vercel.json); esta migración queda como referencia del cambio
-- (misma convención que v1.28.0–v1.40.0). El backfill de filas
-- existentes vive en prisma/sql/backfill-ultima-edicion.sql y se
-- ejecuta en el build de Vercel.
-- ===================================================================

-- Columnas nuevas en "ActividadCronograma"
ALTER TABLE "ActividadCronograma" ADD COLUMN "ultimaEdicionUsuarioId" TEXT;
ALTER TABLE "ActividadCronograma" ADD COLUMN "ultimaEdicionEn" TIMESTAMP(3);

-- Columnas nuevas en "ValeSalida"
ALTER TABLE "ValeSalida" ADD COLUMN "ultimaEdicionUsuarioId" TEXT;
ALTER TABLE "ValeSalida" ADD COLUMN "ultimaEdicionEn" TIMESTAMP(3);

-- Columnas nuevas en "FotoObra"
ALTER TABLE "FotoObra" ADD COLUMN "ultimaEdicionUsuarioId" TEXT;
ALTER TABLE "FotoObra" ADD COLUMN "ultimaEdicionEn" TIMESTAMP(3);

-- FKs opcionales (SetNull: si el usuario se elimina, el sello queda
-- en null y la UI cae al fallback visual, no rompe).
ALTER TABLE "ActividadCronograma" ADD CONSTRAINT "ActividadCronograma_ultimaEdicionUsuarioId_fkey"
  FOREIGN KEY ("ultimaEdicionUsuarioId") REFERENCES "Usuario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ValeSalida" ADD CONSTRAINT "ValeSalida_ultimaEdicionUsuarioId_fkey"
  FOREIGN KEY ("ultimaEdicionUsuarioId") REFERENCES "Usuario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "FotoObra" ADD CONSTRAINT "FotoObra_ultimaEdicionUsuarioId_fkey"
  FOREIGN KEY ("ultimaEdicionUsuarioId") REFERENCES "Usuario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Índices para el include del nombre en los listados.
CREATE INDEX "ActividadCronograma_ultimaEdicionUsuarioId_idx"
  ON "ActividadCronograma"("ultimaEdicionUsuarioId");
CREATE INDEX "ValeSalida_ultimaEdicionUsuarioId_idx"
  ON "ValeSalida"("ultimaEdicionUsuarioId");
CREATE INDEX "FotoObra_ultimaEdicionUsuarioId_idx"
  ON "FotoObra"("ultimaEdicionUsuarioId");
