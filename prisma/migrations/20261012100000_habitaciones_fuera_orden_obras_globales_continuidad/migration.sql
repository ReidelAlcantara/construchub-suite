-- ===================================================================
-- MIGRACIÓN v1.42.0: habitaciones fuera de orden, obras globales y
-- continuidad de objetos de obra
-- ===================================================================
-- Tres cambios complementarios:
--
-- 1) HABITACIONES FUERA DE ORDEN (nivel de obra):
--    Nueva tabla "HabitacionFueraOrden" + enum "ResponsabilidadHabitacion".
--    Cada registro: habitación (o grupo), cantidad, motivo, responsable
--    (cadena hotelera vs. entidad inversionista dueña del inmueble),
--    fecha desde la que está fuera de orden y fecha de recuperación
--    (null = sigue fuera de orden). Se gestiona desde el detalle de la
--    obra, junto al total de habitaciones del formulario de creación.
--
-- 2) OBRAS GLOBALES:
--    "Obra"."ejercicioId" pasa a ser NULLABLE y su FK a ON DELETE SET
--    NULL. La obra se registra UNA vez (desde Configuración o desde el
--    módulo Obras, mismos endpoints y mismos registros) y es visible
--    en TODOS los ejercicios; los OBJETOS de obra siguen aislados por
--    ejercicio. Las obras legadas conservan su ejercicio de origen
--    como referencia (badge «De 2026»); las nuevas se crean con NULL.
--
-- 3) CONTINUIDAD DE OBJETOS (pase de ejercicio):
--    Columnas nuevas en "ObjetoObra":
--      - continuidad: el original quedó marcado «de continuidad».
--      - pasoAEjercicioAnio: año del ejercicio al que se pasó.
--      - pasadoEn: momento del pase.
--      - continuidadDeId: en la COPIA, apunta al objeto original
--        (self-FK "ObjetoContinuidad", ON DELETE SET NULL).
--    La copia se crea «tal como está» el original (constructor,
--    contrato, valores, cronograma planificado) con las ESTADÍSTICAS
--    EN CERO: certificaciones, vales, movimientos y avance NO se
--    copian — quedan en el periodo que terminó.
--
-- En producción el schema se sincroniza con `prisma db push`
-- (vercel.json); esta migración queda como referencia del cambio
-- (misma convención que v1.28.0–v1.41.0).
-- ===================================================================

-- === 1) Habitaciones fuera de orden ===

CREATE TYPE "ResponsabilidadHabitacion" AS ENUM ('CADENA_HOTELERA', 'ENTIDAD_INVERSIONISTA');

CREATE TABLE "HabitacionFueraOrden" (
    "id" TEXT NOT NULL,
    "obraId" TEXT NOT NULL,
    "habitacion" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL DEFAULT 1,
    "motivo" TEXT NOT NULL,
    "responsable" "ResponsabilidadHabitacion" NOT NULL,
    "fechaFueraOrden" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recuperadaEn" TIMESTAMP(3),
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "HabitacionFueraOrden_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "HabitacionFueraOrden_obraId_idx" ON "HabitacionFueraOrden"("obraId");
CREATE INDEX "HabitacionFueraOrden_obraId_recuperadaEn_idx" ON "HabitacionFueraOrden"("obraId", "recuperadaEn");
CREATE INDEX "HabitacionFueraOrden_responsable_recuperadaEn_idx" ON "HabitacionFueraOrden"("responsable", "recuperadaEn");

ALTER TABLE "HabitacionFueraOrden"
    ADD CONSTRAINT "HabitacionFueraOrden_obraId_fkey"
    FOREIGN KEY ("obraId") REFERENCES "Obra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "HabitacionFueraOrden"
    ADD CONSTRAINT "HabitacionFueraOrden_usuarioId_fkey"
    FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- === 2) Obras globales ===

ALTER TABLE "Obra" ALTER COLUMN "ejercicioId" DROP NOT NULL;

ALTER TABLE "Obra" DROP CONSTRAINT "Obra_ejercicioId_fkey";
ALTER TABLE "Obra"
    ADD CONSTRAINT "Obra_ejercicioId_fkey"
    FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- === 3) Continuidad de objetos ===

ALTER TABLE "ObjetoObra" ADD COLUMN "continuidad" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ObjetoObra" ADD COLUMN "pasoAEjercicioAnio" INTEGER;
ALTER TABLE "ObjetoObra" ADD COLUMN "pasadoEn" TIMESTAMP(3);
ALTER TABLE "ObjetoObra" ADD COLUMN "continuidadDeId" TEXT;

CREATE INDEX "ObjetoObra_continuidadDeId_idx" ON "ObjetoObra"("continuidadDeId");
CREATE INDEX "ObjetoObra_ejercicioId_continuidad_idx" ON "ObjetoObra"("ejercicioId", "continuidad");

ALTER TABLE "ObjetoObra"
    ADD CONSTRAINT "ObjetoObra_continuidadDeId_fkey"
    FOREIGN KEY ("continuidadDeId") REFERENCES "ObjetoObra"("id") ON DELETE SET NULL ON UPDATE CASCADE;
