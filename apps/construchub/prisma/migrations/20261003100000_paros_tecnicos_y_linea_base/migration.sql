-- ===================================================================
-- MIGRACIÓN v1.31.0: paros técnicos del objeto + línea base
-- ===================================================================
-- 1) ObjetoObra.parosTecnicos: JSON [{inicio, fin, motivo}] con los
--    días de paro técnico que NO consumen plazo (atraso honesto).
-- 2) LineaBaseCronograma: snapshot congelado del plan aprobado para
--    comparar replanificaciones contra la base (fechas corridas).
-- En producción el schema se sincroniza con `prisma db push` (vercel.json);
-- esta migración queda como referencia del cambio (misma convención
-- que las migraciones del cronograma v1.28.0–v1.30.0).
-- ===================================================================

-- 1) Paros técnicos por objeto (columna JSON opcional)
ALTER TABLE "ObjetoObra" ADD COLUMN "parosTecnicos" TEXT;

-- 2) Líneas base del cronograma de actividades del objeto
CREATE TABLE "LineaBaseCronograma" (
    "id" TEXT NOT NULL,
    "objetoObraId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL DEFAULT 'Línea base',
    "snapshot" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL DEFAULT 0,
    "plazoInicio" TIMESTAMP(3),
    "plazoFin" TIMESTAMP(3),
    "comentario" TEXT,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LineaBaseCronograma_pkey" PRIMARY KEY ("id")
);

-- Índices: listar por objeto (la vigente es la más reciente)
CREATE INDEX "LineaBaseCronograma_objetoObraId_idx" ON "LineaBaseCronograma"("objetoObraId");
CREATE INDEX "LineaBaseCronograma_objetoObraId_createdAt_idx" ON "LineaBaseCronograma"("objetoObraId", "createdAt");

-- Claves foráneas (misma política que ActividadCronograma)
ALTER TABLE "LineaBaseCronograma" ADD CONSTRAINT "LineaBaseCronograma_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LineaBaseCronograma" ADD CONSTRAINT "LineaBaseCronograma_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LineaBaseCronograma" ADD CONSTRAINT "LineaBaseCronograma_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
