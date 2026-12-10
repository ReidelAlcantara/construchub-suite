-- ===================================================================
-- BACKFILL v1.39.0/v1.40.0/v1.41.0 — «Última edición» (idempotente)
-- ===================================================================
-- Las obras/objetos (v1.39.0), certificaciones/expedientes (v1.40.0)
-- y actividades/vales/fotos (v1.41.0) creados antes de la columna
-- "Última edición" arrancan con su creador como última edición y su
-- updatedAt como momento.
--   - CertificacionObra: creador = usuarioId de la propia fila.
--   - ExpedienteObra: no tiene usuarioId; el expediente hereda el
--     sello del registro del OBJETO DE OBRA (usuarioId + updatedAt del
--     objeto), que es quien lo creó, y como momento su updatedAt (más
--     reciente que fechaApertura: refleja actividad sobre el objeto).
-- WHERE ... IS NULL: los redeploys posteriores no tocan nada (el
-- sello real que dejan los usuarios nunca se sobreescribe).
--
-- Se ejecuta en el build de Vercel entre `prisma db push` (crea las
-- columnas) y `next build` (ver buildCommand en vercel.json).
-- ===================================================================

UPDATE "Obra"
SET "ultimaEdicionUsuarioId" = "usuarioId",
    "ultimaEdicionEn" = "updatedAt"
WHERE "ultimaEdicionUsuarioId" IS NULL;

UPDATE "ObjetoObra"
SET "ultimaEdicionUsuarioId" = "usuarioId",
    "ultimaEdicionEn" = "updatedAt"
WHERE "ultimaEdicionUsuarioId" IS NULL;

-- v1.40.0: certificaciones legadas → creador + updatedAt.
UPDATE "CertificacionObra"
SET "ultimaEdicionUsuarioId" = "usuarioId",
    "ultimaEdicionEn" = "updatedAt"
WHERE "ultimaEdicionUsuarioId" IS NULL;

-- v1.40.0: expedientes legados → sello del objeto de obra que lo
-- origina (creador del objeto + updatedAt del objeto).
UPDATE "ExpedienteObra" AS "e"
SET "ultimaEdicionUsuarioId" = "o"."usuarioId",
    "ultimaEdicionEn" = "o"."updatedAt"
FROM "ObjetoObra" AS "o"
WHERE "e"."objetoObraId" = "o"."id"
  AND "e"."ultimaEdicionUsuarioId" IS NULL;

-- v1.41.0: actividades legadas → creador + updatedAt (incluye las
-- archivadas con soft-delete: el sello es de auditoría).
UPDATE "ActividadCronograma"
SET "ultimaEdicionUsuarioId" = "usuarioId",
    "ultimaEdicionEn" = "updatedAt"
WHERE "ultimaEdicionUsuarioId" IS NULL;

-- v1.41.0: vales legados → creador + updatedAt.
UPDATE "ValeSalida"
SET "ultimaEdicionUsuarioId" = "usuarioId",
    "ultimaEdicionEn" = "updatedAt"
WHERE "ultimaEdicionUsuarioId" IS NULL;

-- v1.41.0: fotos legadas → subidor + momento de subida (createdAt;
-- la foto no tiene updatedAt, y su "fecha" puede ser retroactiva).
UPDATE "FotoObra"
SET "ultimaEdicionUsuarioId" = "usuarioId",
    "ultimaEdicionEn" = "createdAt"
WHERE "ultimaEdicionUsuarioId" IS NULL;


