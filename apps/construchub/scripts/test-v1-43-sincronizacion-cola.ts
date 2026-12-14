// ===================================================================
// PRUEBA DE DOMINIO: v1.43.0 — alta de obras y cola de sincronización
// ===================================================================
// Verifica las dos correcciones de esta versión:
//   1. VALIDACIÓN DE HABITACIONES: el formulario de obra envía 0
//      cuando «Habitaciones totales» queda vacío (campo opcional) —
//      el servidor debe ACEPTARLO (antes .positive() lo rechazaba
//      con 400 y el alta fallaba en silencio).
//   2. CLASIFICACIÓN DE FALLOS DE SINCRONIZACIÓN: los 4xx son
//      permanentes (la operación se estaciona con su error en la
//      cola para decisión del usuario) y los 5xx/red son
//      transitorios (se reintentan). No toca BD ni React.
// ===================================================================
import { crearObraSchema, actualizarObraSchema } from '../src/lib/validation-schemas'
import { clasificarFalloSync } from '@suite/modulo-construchub/lib/offline-store'

let fallos = 0
let casos = 0
function verificar(ok: boolean, caso: string, detalle = '') {
  casos++
  if (!ok) fallos++
  console.log(`${ok ? 'OK ' : 'FALLO'} · ${caso}${detalle ? `: ${detalle}` : ''}`)
}

const obraValida = {
  nombre: 'Remodelación Hotel Varadero',
  instalacionHotelera: 'Hotel Varadero Internacional',
  cadenaHotelera: 'Cubanacan',
  habitacionesTotales: 0,
}

// === 1. crearObraSchema: habitaciones 0 (formulario vacío) ===
console.log('— crearObraSchema (alta de obra) —')

const casoClave = crearObraSchema.safeParse(obraValida)
verificar(
  casoClave.success,
  'habitacionesTotales: 0 se ACEPTA (formulario vacío → 0, campo opcional)',
  casoClave.success ? '' : JSON.stringify(casoClave.error.issues[0]?.message),
)

const caso350 = crearObraSchema.safeParse({ ...obraValida, habitacionesTotales: 350 })
verificar(caso350.success, 'habitacionesTotales: 350 se acepta')

const casoNegativo = crearObraSchema.safeParse({ ...obraValida, habitacionesTotales: -1 })
verificar(
  !casoNegativo.success,
  'habitacionesTotales: -1 se RECHAZA (no puede ser negativo)',
)

const casoDecimal = crearObraSchema.safeParse({ ...obraValida, habitacionesTotales: 12.5 })
verificar(
  !casoDecimal.success,
  'habitacionesTotales: 12.5 se rechaza (debe ser entero)',
)

const casoTexto = crearObraSchema.safeParse({ ...obraValida, habitacionesTotales: '0' as unknown as number })
verificar(!casoTexto.success, 'habitacionesTotales: "0" (string) se rechaza')

const casoSinCampos = crearObraSchema.safeParse({})
verificar(
  !casoSinCampos.success,
  'los campos obligatorios (nombre, instalación, cadena) siguen exigiéndose',
)

// Nombre corto sigue siendo inválido (coherencia con el formulario).
const casoNombreCorto = crearObraSchema.safeParse({ ...obraValida, nombre: 'Ob' })
verificar(!casoNombreCorto.success, 'nombre de 2 caracteres se rechaza (mínimo 3)')

// === 2. actualizarObraSchema: 0 en la edición ===
console.log('— actualizarObraSchema (edición de obra) —')

const edicion0 = actualizarObraSchema.safeParse({ habitacionesTotales: 0 })
verificar(
  edicion0.success,
  'habitacionesTotales: 0 se acepta en edición (obra «sin dato»)',
)

const edicionVacia = actualizarObraSchema.safeParse({})
verificar(edicionVacia.success, 'PATCH sin campos es válido (no tocar habitaciones)')

const edicionNegativa = actualizarObraSchema.safeParse({ habitacionesTotales: -3 })
verificar(!edicionNegativa.success, 'habitacionesTotales: -3 se rechaza en edición')

// === 3. Clasificación de fallos de sincronización ===
console.log('— clasificarFalloSync (4xx permanente vs 5xx transitorio) —')

verificar(clasificarFalloSync(400) === 'permanente', '400 (validación) → permanente')
verificar(clasificarFalloSync(401) === 'permanente', '401 (sesión) → permanente')
verificar(clasificarFalloSync(403) === 'permanente', '403 (ejercicio cerrado) → permanente')
verificar(clasificarFalloSync(404) === 'permanente', '404 (entidad eliminada) → permanente')
verificar(clasificarFalloSync(409) === 'permanente', '409 (conflicto) → permanente')
verificar(clasificarFalloSync(422) === 'permanente', '422 → permanente')
verificar(clasificarFalloSync(500) === 'transitorio', '500 (servidor caído) → transitorio')
verificar(clasificarFalloSync(502) === 'transitorio', '502 (gateway) → transitorio')
verificar(clasificarFalloSync(503) === 'transitorio', '503 (mantenimiento) → transitorio')

// === Resumen ===
console.log(`\n${fallos === 0 ? '✔ TODOS' : `✘ ${fallos} FALLOS de` } ${casos} casos verificados`)
if (fallos > 0) process.exit(1)
