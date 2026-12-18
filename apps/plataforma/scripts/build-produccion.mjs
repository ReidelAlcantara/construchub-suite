// ===================================================================
// BUILD DE PRODUCCIÓN DEL SHELL — el dueño único migra (sesión 35)
// ===================================================================
// vercel.json no admite buildCommand de más de 256 caracteres, así
// que TODO el pipeline vive aquí y la configuración solo llama a este
// script (mismo patrón que el resto de scripts/ del shell).
//
// Pasos (idénticos al buildCommand que viajó hasta la sesión 34, más
// el paso nuevo del hallazgo 3):
//   1. Paquetes compartidos (@suite/*) — turbo construye las tres
//      familias que consume el shell (PreconsNav, Control de Obra y
//      ConstrucHub) con las dependencias de cada una.
//   2. Cliente Prisma de identidad (schema.prisma) y de gestión
//      (gestion.prisma) — dos salidas, un mismo generador.
//   3. NUEVO (hallazgo 3): `prisma migrate deploy` SOLO en builds de
//      PRODUCCIÓN (VERCEL_ENV) — apps/plataforma/prisma/migrations es
//      el dueño único del esquema consolidado y el despliegue del
//      shell es quien lo aplica. Los previews JAMÁS migran: comparten
//      DATABASE_URL con producción y un deploy de preview aplicó la
//      fd12 a producción en el PR #15 (el accidente que dejó checksum
//      divergente en el ledger); el guard es la corrección de raíz.
//   4. next build (el propio vercel.json orquesta; aquí termina el
//      pre-build: Vercel toma .next/ ya listo).
// ===================================================================
import { execSync } from 'node:child_process'

const env = process.env.VERCEL_ENV
const run = (cmd) => execSync(cmd, { stdio: 'inherit' })

run(
  'turbo run build --filter=@suite/precons-datos --filter=@suite/sync --filter=@suite/ui --filter=@suite/auth --filter=@suite/modulo-preconsnav --filter=@suite/modulo-controlobra --filter=@suite/modulo-construchub',
)
run('npx prisma generate')
run('PRISMA_SCHEMA_FILE=prisma/gestion.prisma npx prisma generate')

if (env === 'production') {
  run('npx prisma migrate deploy')
} else {
  console.log(`[build-produccion.mjs] migrate deploy omitido (VERCEL_ENV=${env ?? 'undefined'}: no es producción)`)
}

run('next build')
run('node scripts/verificar-build-dinamico.mjs')
