// ===================================================================
// POSTBUILD: registra la versión de la app en la BD + backfill de
// "Última edición" (v1.39.0)
// ===================================================================
// Se ejecuta después de `next build` para:
// 1. Registrar la nueva versión en la tabla AppVersion (diálogo de
//    actualización).
// 2. BACKFILL v1.39.0: las obras/objetos creados antes de la columna
//    "Última edición" arrancan con su creador como última edición y
//    updatedAt como momento (idempotente: WHERE ... IS NULL, así que
//    redeploys posteriores no tocan nada).
//
// La versión se toma de package.json (semver: MAJOR.MINOR.PATCH).
// Usa upsert para no fallar si la versión ya existe (redeploys).
// ===================================================================

import { config } from 'dotenv'
config({ path: '.env.local', override: true })
config({ path: '.env', override: true })

import { readFileSync } from 'fs'
import { resolve } from 'path'
import { db } from '../src/lib/db'

async function main() {
  // Leer versión de package.json
  const pkgPath = resolve(process.cwd(), 'package.json')
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8')) as { version: string }
  const version = pkg.version

  const commit = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null

  console.log(`📦 Registrando versión ${version} (commit: ${commit ?? 'N/A'})...`)

  try {
    // upsert: si la versión ya existe, actualiza el commit y deployAt.
    // Si no existe, la crea. Evita el error P2002 (unique constraint).
    await db.appVersion.upsert({
      where: { version },
      update: {
        commit,
        deployAt: new Date(),
      },
      create: {
        version,
        commit,
      },
    })
    console.log(`✅ Versión ${version} registrada correctamente`)
  } catch (error) {
    // Si aún así falla (ej: BD no accesible), no rompe el build
    console.log(`⚠️  No se pudo registrar versión ${version}:`, error instanceof Error ? error.message : error)
  }

  // === BACKFILL v1.39.0 — "Última edición" ===
  // Obras y objetos legados (sin sello) heredan el creador + su
  // última actualización de datos. Idempotente y tolerante a fallos:
  // si la BD no está accesible, no rompe el build.
  try {
    const obras = await db.$executeRaw`
      UPDATE "Obra"
      SET "ultimaEdicionUsuarioId" = "usuarioId",
          "ultimaEdicionEn" = "updatedAt"
      WHERE "ultimaEdicionUsuarioId" IS NULL
    `
    const objetos = await db.$executeRaw`
      UPDATE "ObjetoObra"
      SET "ultimaEdicionUsuarioId" = "usuarioId",
          "ultimaEdicionEn" = "updatedAt"
      WHERE "ultimaEdicionUsuarioId" IS NULL
    `
    console.log(`✅ Backfill «Última edición»: ${obras} obra(s) y ${objetos} objeto(s) sellados`)
  } catch (error) {
    // Solo afecta a filas legadas (la UI tiene fallback): no rompe build.
    console.log('⚠️  Backfill de última edición omitido:', error instanceof Error ? error.message : error)
  }

  await db.$disconnect()
}

main()
