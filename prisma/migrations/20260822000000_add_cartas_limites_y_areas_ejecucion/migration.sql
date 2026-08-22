-- ===================================================================
-- MIGRATION: Cartas Límites + Áreas de Ejecución
-- ===================================================================
-- Crea las tablas para:
--   1. Cartas Límites por Especialidad (NC 1134:2012)
--   2. Ítems de Cartas Límites (partidas)
--   3. Áreas de Ejecución (jerarquía árbol)
--   4. Cantidades por tipo de trabajo en cada área
-- ===================================================================

-- CreateEnum
CREATE TYPE "EspecialidadCartaLimite" AS ENUM ('ARQUITECTURA', 'ESTRUCTURAL', 'ELECTRICA', 'HIDROSANITARIA', 'CLIMATIZACION', 'VENTILACION', 'COMUNICACIONES', 'GAS', 'URBANISMO', 'ESPECIAL');

-- CreateTable
CREATE TABLE "CartaLimite" (
    "id" TEXT NOT NULL,
    "objetoObraId" TEXT NOT NULL,
    "especialidad" "EspecialidadCartaLimite" NOT NULL,
    "codigo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "normaReferencia" TEXT NOT NULL DEFAULT 'NC 1134:2012',
    "valorTotal" DECIMAL(14,2),
    "moneda" TEXT NOT NULL DEFAULT 'CUP',
    "fechaEmision" TIMESTAMP(3),
    "elaboradoPor" TEXT,
    "aprobadoPor" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'BORRADOR',
    "observaciones" TEXT,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CartaLimite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CartaLimiteItem" (
    "id" TEXT NOT NULL,
    "cartaLimiteId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "unidad" TEXT NOT NULL,
    "cantidad" DECIMAL(14,3) NOT NULL,
    "precioUnit" DECIMAL(14,2) NOT NULL,
    "valorTotal" DECIMAL(14,2) NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CartaLimiteItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AreaEjecucion" (
    "id" TEXT NOT NULL,
    "objetoObraId" TEXT NOT NULL,
    "padreId" TEXT,
    "nombre" TEXT NOT NULL,
    "tipo" TEXT NOT NULL DEFAULT 'AREA',
    "nivel" INTEGER NOT NULL DEFAULT 0,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "descripcion" TEXT,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AreaEjecucion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AreaCantidad" (
    "id" TEXT NOT NULL,
    "areaId" TEXT NOT NULL,
    "tipoTrabajo" TEXT NOT NULL,
    "unidad" TEXT NOT NULL,
    "cantidad" DECIMAL(14,3) NOT NULL,
    "especialidad" TEXT,
    "partidaCodigo" TEXT,
    "precioUnit" DECIMAL(14,2),
    "valorTotal" DECIMAL(14,2),
    "observaciones" TEXT,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AreaCantidad_pkey" PRIMARY KEY ("id")
);

-- CreateIndex (CartaLimite)
CREATE UNIQUE INDEX "CartaLimite_objetoObraId_especialidad_key" ON "CartaLimite"("objetoObraId", "especialidad");
CREATE INDEX "CartaLimite_objetoObraId_idx" ON "CartaLimite"("objetoObraId");
CREATE INDEX "CartaLimite_ejercicioId_idx" ON "CartaLimite"("ejercicioId");
CREATE INDEX "CartaLimite_especialidad_idx" ON "CartaLimite"("especialidad");

-- CreateIndex (CartaLimiteItem)
CREATE INDEX "CartaLimiteItem_cartaLimiteId_idx" ON "CartaLimiteItem"("cartaLimiteId");
CREATE INDEX "CartaLimiteItem_codigo_idx" ON "CartaLimiteItem"("codigo");

-- CreateIndex (AreaEjecucion)
CREATE INDEX "AreaEjecucion_objetoObraId_idx" ON "AreaEjecucion"("objetoObraId");
CREATE INDEX "AreaEjecucion_padreId_idx" ON "AreaEjecucion"("padreId");
CREATE INDEX "AreaEjecucion_ejercicioId_idx" ON "AreaEjecucion"("ejercicioId");

-- CreateIndex (AreaCantidad)
CREATE INDEX "AreaCantidad_areaId_idx" ON "AreaCantidad"("areaId");
CREATE INDEX "AreaCantidad_tipoTrabajo_idx" ON "AreaCantidad"("tipoTrabajo");
CREATE INDEX "AreaCantidad_especialidad_idx" ON "AreaCantidad"("especialidad");

-- AddForeignKey (CartaLimite)
ALTER TABLE "CartaLimite" ADD CONSTRAINT "CartaLimite_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CartaLimite" ADD CONSTRAINT "CartaLimite_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CartaLimite" ADD CONSTRAINT "CartaLimite_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey (CartaLimiteItem)
ALTER TABLE "CartaLimiteItem" ADD CONSTRAINT "CartaLimiteItem_cartaLimiteId_fkey" FOREIGN KEY ("cartaLimiteId") REFERENCES "CartaLimite"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey (AreaEjecucion)
ALTER TABLE "AreaEjecucion" ADD CONSTRAINT "AreaEjecucion_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AreaEjecucion" ADD CONSTRAINT "AreaEjecucion_padreId_fkey" FOREIGN KEY ("padreId") REFERENCES "AreaEjecucion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AreaEjecucion" ADD CONSTRAINT "AreaEjecucion_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AreaEjecucion" ADD CONSTRAINT "AreaEjecucion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey (AreaCantidad)
ALTER TABLE "AreaCantidad" ADD CONSTRAINT "AreaCantidad_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "AreaEjecucion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
