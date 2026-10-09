-- ===================================================================
-- MIGRACIÓN v1.40.0: el sello "Última edición" llega a Certificaciones
-- y Expedientes de obra
-- ===================================================================
-- La misma pareja de campos de v1.39.0 (Obra/ObjetoObra), ahora en:
--   - CertificacionObra: se estampa al ABRIR (editar/adjuntos) y al
--     MODIFICAR (crear, editar, marcar pagada, adjuntar/eliminar
--     escáner). Las tarjetas del módulo Certificaciones muestran
--     «Última edición: {usuario} · {tiempo}».
--   - ExpedienteObra: se estampa al ABRIR la pantalla detallada y al
--     MODIFICAR cualquier sección (estado/observaciones, contrato,
--     documentos/actas, ofertas, representantes, libro de obra). Se
--     muestra en las tarjetas del selector de objetos y en el header
--     del expediente detallado.
--
-- En producción el schema se sincroniza con `prisma db push`
-- (vercel.json); esta migración queda como referencia del cambio
-- (misma convención que v1.28.0–v1.39.0). El backfill de filas
-- existentes vive en prisma/sql/backfill-ultima-edicion.sql y se
-- ejecuta en el build de Vercel.
-- ===================================================================

-- Columnas nuevas en "CertificacionObra"
ALTER TABLE "CertificacionObra" ADD COLUMN "ultimaEdicionUsuarioId" TEXT;
ALTER TABLE "CertificacionObra" ADD COLUMN "ultimaEdicionEn" TIMESTAMP(3);

-- Columnas nuevas en "ExpedienteObra"
ALTER TABLE "ExpedienteObra" ADD COLUMN "ultimaEdicionUsuarioId" TEXT;
ALTER TABLE "ExpedienteObra" ADD COLUMN "ultimaEdicionEn" TIMESTAMP(3);

-- FKs opcionales (SetNull: si el usuario se elimina, el sello queda
-- en null y la UI cae al fallback visual, no rompe).
ALTER TABLE "CertificacionObra" ADD CONSTRAINT "CertificacionObra_ultimaEdicionUsuarioId_fkey"
  FOREIGN KEY ("ultimaEdicionUsuarioId") REFERENCES "Usuario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ExpedienteObra" ADD CONSTRAINT "ExpedienteObra_ultimaEdicionUsuarioId_fkey"
  FOREIGN KEY ("ultimaEdicionUsuarioId") REFERENCES "Usuario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Índice para la consulta de listado (apertura desc implícita vía
-- updatedAt en la práctica; este índice acelera el include del nombre).
CREATE INDEX "CertificacionObra_ultimaEdicionUsuarioId_idx"
  ON "CertificacionObra"("ultimaEdicionUsuarioId");
CREATE INDEX "ExpedienteObra_ultimaEdicionUsuarioId_idx"
  ON "ExpedienteObra"("ultimaEdicionUsuarioId");
