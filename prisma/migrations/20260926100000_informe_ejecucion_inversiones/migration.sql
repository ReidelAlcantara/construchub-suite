-- ===================================================================
-- MIGRATION: Informe de Ejecución de Inversiones (v1.23.0)
-- ===================================================================
-- Nueva tabla "InformeEjecucionInversion": registro periódico del
-- estado de la inversión de cada OBJETO de obra (avance por
-- constructor, afectaciones, estado de los suministros, etc.).
--
-- Diseño SNAPSHOT: al elaborar el informe se desnormalizan los
-- actores (inversionista, operador = cadena hotelera de la obra,
-- nombre del objeto, ejecutor = constructor contratado) y las
-- estadísticas del cronograma de ejecución vigentes en ese momento
-- (fechas, modalidad de conteo, plan 100% días totales, real %
-- días transcurridos y la situación de atraso/pendientes). El
-- informe es un registro histórico: no cambia si después se editan
-- el objeto o su obra.
--
-- El último informe elaborado de cada objeto se incorpora a la
-- Ficha de Objetos del módulo Informes.
--
-- El esquema real lo aplica `npx prisma db push` durante el build
-- de Vercel (ver vercel.json); esta migración documenta el cambio.
-- ===================================================================

-- 1) Tabla del informe de ejecución de inversiones.
CREATE TABLE IF NOT EXISTS "InformeEjecucionInversion" (
    "id" TEXT NOT NULL,
    "objetoObraId" TEXT NOT NULL,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- Snapshot de actores
    "inversionista" TEXT,
    "operador" TEXT,
    "nombreObjeto" TEXT NOT NULL,
    "ejecutor" TEXT,

    -- Snapshot del cronograma de ejecución
    "cronogramaInicio" TIMESTAMP(3),
    "cronogramaFin" TIMESTAMP(3),
    "cronogramaModalidad" TEXT NOT NULL DEFAULT 'sabados-habiles',
    "cronogramaDiasTotales" INTEGER,
    "cronogramaDiasTranscurridos" INTEGER,
    "cronogramaPorcientoReal" DOUBLE PRECISION,
    "cronogramaSituacion" TEXT,

    -- Redacción del informe
    "estadoInversion" TEXT NOT NULL,
    "estadoSuministros" TEXT NOT NULL,
    "afectaciones" TEXT NOT NULL,

    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "InformeEjecucionInversion_pkey" PRIMARY KEY ("id")
);

-- 2) Claves foráneas.
ALTER TABLE "InformeEjecucionInversion"
    ADD CONSTRAINT "InformeEjecucionInversion_objetoObraId_fkey"
    FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InformeEjecucionInversion"
    ADD CONSTRAINT "InformeEjecucionInversion_ejercicioId_fkey"
    FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InformeEjecucionInversion"
    ADD CONSTRAINT "InformeEjecucionInversion_usuarioId_fkey"
    FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 3) Índices de consulta (informes por objeto, por ejercicio).
CREATE INDEX IF NOT EXISTS "InformeEjecucionInversion_objetoObraId_idx" ON "InformeEjecucionInversion"("objetoObraId");
CREATE INDEX IF NOT EXISTS "InformeEjecucionInversion_ejercicioId_idx" ON "InformeEjecucionInversion"("ejercicioId");
CREATE INDEX IF NOT EXISTS "InformeEjecucionInversion_usuarioId_idx" ON "InformeEjecucionInversion"("usuarioId");
CREATE INDEX IF NOT EXISTS "InformeEjecucionInversion_objetoObraId_fecha_idx" ON "InformeEjecucionInversion"("objetoObraId", "fecha");
CREATE INDEX IF NOT EXISTS "InformeEjecucionInversion_ejercicioId_usuarioId_idx" ON "InformeEjecucionInversion"("ejercicioId", "usuarioId");
