-- ===================================================================
-- F-E.2 — FD-4: renglones oficiales del PRECONS en los presupuestos
-- ===================================================================
-- «Los renglones oficiales rellenan PresupuestoObra/ModeloPrecons3 sin
-- digitar precios» (FD-4). Nueva tabla hija de PresupuestoObra: cada
-- fila es un renglón oficial capturado (codigo + precioOficial de la
-- base PRECONS vigente + versionBase con que se capturó — insumo del
-- what-if de FD-11). La cantidad sí se ajusta; el precio jamás se
-- digita (llega del catálogo PRECONS por el shell).
--
-- DDL calificado al esquema construchub: tras el puente
-- 20261213120000 (F-D.5(a)) las tablas físicas viven ahí tanto en el
-- replay de bases nuevas (E2E/CI) como en la consolidada de
-- producción — el mismo `migrate deploy` sirve a ambas formas.
-- ===================================================================

CREATE TABLE "construchub"."PresupuestoRenglon" (
    "id" TEXT NOT NULL,
    "presupuestoId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "unidad" TEXT,
    "cantidad" DECIMAL(18,4) NOT NULL,
    "precio_oficial" DECIMAL(16,4) NOT NULL,
    "version_base" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PresupuestoRenglon_pkey" PRIMARY KEY ("id")
);

-- Un renglón oficial por presupuesto (@@unique([presupuestoId, codigo]))
CREATE UNIQUE INDEX "PresupuestoRenglon_presupuestoId_codigo_key"
    ON "construchub"."PresupuestoRenglon"("presupuestoId", "codigo");

CREATE INDEX "PresupuestoRenglon_presupuestoId_idx"
    ON "construchub"."PresupuestoRenglon"("presupuestoId");

-- Borrado en cascada con su presupuesto (onDelete: Cascade del modelo)
ALTER TABLE "construchub"."PresupuestoRenglon"
    ADD CONSTRAINT "PresupuestoRenglon_presupuestoId_fkey"
    FOREIGN KEY ("presupuestoId") REFERENCES "construchub"."PresupuestoObra"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
