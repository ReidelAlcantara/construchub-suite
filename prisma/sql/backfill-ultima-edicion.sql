-- ===================================================================
-- BACKFILL v1.39.0 — «Última edición» (idempotente)
-- ===================================================================
-- Las obras/objetos creados antes de la columna "Última edición"
-- arrancan con su creador como última edición y su updatedAt como
-- momento. WHERE ... IS NULL: los redeploys posteriores no tocan
-- nada (el sello real que dejan los usuarios nunca se sobreescribe).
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
