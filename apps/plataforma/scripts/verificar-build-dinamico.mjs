// ===================================================================
// VERIFICACIÓN DE BUILD — las rutas con guard JAMÁS estáticas
// ===================================================================
// Regresión del bug destapado al sembrar al dueño (sesión 23): si el
// entorno del build llega SIN BETTER_AUTH_SECRET (turbo lo retira del
// task si no está declarado en turbo.json), sesionActual() hacía
// return null ANTES de tocar headers() → ningún acceso dinámico →
// `next build` horneaba el redirect del guard como página estática y
// producción servía /panel → /ingresar para siempre (x-nextjs-prerender:
// 1, x-vercel-cache: HIT), aunque la sesión fuera válida.
//
// El fix: headers() SIEMPRE antes del return temprano. Esta verificación
// clava el contrato: un build SIN secreto no puede dejar prerenderizada
// ninguna ruta con guard. Se corre tras `next build` con
// BETTER_AUTH_SECRET vacío (ver package.json → verificar:build-dinamico).
// ===================================================================
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

/** Rutas del shell protegidas por sesionActual() (la de /obra cubre
 * todo el subárbol del módulo montado — el guard vive en su layout). */
const RUTAS_GUARD = ['panel', 'ingresar', 'obra']

/** Busca ficheros .html prerenderizados bajo un directorio de ruta. */
function htmlEstaticos(dir) {
  if (!existsSync(dir)) return []
  const hallados = []
  const recorrer = (d) => {
    for (const entrada of readdirSync(d, { withFileTypes: true })) {
      const ruta = join(d, entrada.name)
      if (entrada.isDirectory()) recorrer(ruta)
      else if (entrada.name.endsWith('.html')) hallados.push(ruta)
    }
  }
  recorrer(dir)
  return hallados
}

if (process.env.BETTER_AUTH_SECRET && process.env.BETTER_AUTH_SECRET.length > 0) {
  console.error(
    'Esta verificación debe correr con BETTER_AUTH_SECRET VACÍO ' +
      '(es exactamente el escenario que horneaba el redirect).',
  )
  process.exit(1)
}

const base = join(process.cwd(), '.next', 'server', 'app')
let fallo = false
for (const ruta of RUTAS_GUARD) {
  const estaticos = htmlEstaticos(join(base, ruta))
  if (estaticos.length > 0) {
    fallo = true
    console.error(`✗ /${ruta} quedó prerenderizada (${estaticos.length} .html):`)
    for (const f of estaticos) console.error(`    ${f}`)
  } else {
    console.log(`✓ /${ruta} dinámica — sin prerender`)
  }
}

if (fallo) {
  console.error(
    '\nFALLO: hay rutas con guard prerenderizadas. sesionActual() debe ' +
      'llamar headers() ANTES de cualquier return temprano para que el ' +
      'build las marque dinámicas aunque falte el secreto.',
  )
  process.exit(1)
}
console.log('\nOK: ninguna ruta con guard quedó estática en un build sin secreto.')
