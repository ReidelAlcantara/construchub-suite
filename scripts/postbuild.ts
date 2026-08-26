// ===================================================================
// POSTBUILD: registra la versión de la app en la BD
// ===================================================================
// Se ejecuta después de `next build` para registrar la nueva versión
// en la tabla AppVersion. Esto permite que la app detecte cuando
// hay una nueva versión disponible y muestre el diálogo de actualización.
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

  await db.$disconnect()
}

main()
