// ===================================================================
// POSTBUILD: registra la versión de la app en la BD
// ===================================================================
// Se ejecuta después de `next build` para registrar la nueva versión
// en la tabla AppVersion. Esto permite que la app detecte cuando
// hay una nueva versión disponible y muestre el diálogo de actualización.
//
// La versión se toma de package.json (semver: MAJOR.MINOR.PATCH).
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
    await db.appVersion.create({
      data: {
        version,
        commit,
      },
    })
    console.log(`✅ Versión ${version} registrada correctamente`)
  } catch (error) {
    // Si la versión ya existe (unique constraint), no es error crítico
    console.log(`ℹ️  Versión ${version} ya registrada o error:`, error)
  }

  await db.$disconnect()
}

main()
