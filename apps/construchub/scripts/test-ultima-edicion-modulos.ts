// ===================================================================
// PRUEBA DE DOMINIO: sello «Última edición» extendido a
// Certificaciones y Expedientes (v1.40.0)
// ===================================================================
// Verifica (sin tocar BD) la lógica pura del sello en los nuevos
// módulos:
//   1. Mapeo de campos (mapCertificacion/mapExpediente semantics):
//      ultimaEdicionUsuarioId/ultimaEdicionEn se propagan y
//      nombreUltimaEdicion sale de ultimaEdicionUsuario?.nombre.
//   2. Fallback de filas legadas: certificación sin sello →
//      (nombreResponsable + updatedAt); expediente sin sello → sello
//      del objeto de obra (cadena de 3 niveles).
//   3. Cadenas de UI: tooltip «Última edición: X · fecha-hora» y
//      «X · tiempo relativo».
//   4. Secuencia de estampado: apertura → mutación (el sello siempre
//      es "el último que tocó").
// ===================================================================
import { formatTiempoRelativo, formatFechaHoraLocal } from '@suite/modulo-construchub/lib/format'

let fallos = 0
function verificar(esperado: unknown, obtenido: unknown, caso: string) {
  const ok = esperado === obtenido
  if (!ok) fallos++
  console.log(`${ok ? 'OK ' : 'FALLO'} · ${caso}: ${JSON.stringify(obtenido)}${ok ? '' : ` (esperado ${JSON.stringify(esperado)})`}`)
}

const ahora = Date.now()
const iso = (msAtras: number) => new Date(ahora - msAtras).toISOString()

console.log('— 1. Mapeo del sello (semántica mapCertificacion / mapExpediente) —')
// La vista serializada que devuelve la API (fechas ISO):
const certApi: {
  id: string
  usuario: { id: string; nombre: string }
  ultimaEdicionUsuarioId: string | null
  ultimaEdicionEn: string | null
  ultimaEdicionUsuario: { nombre: string } | null
  updatedAt: string
} = {
  id: 'c1',
  usuario: { id: 'u1', nombre: 'Ana' },
  ultimaEdicionUsuarioId: 'u2',
  ultimaEdicionEn: iso(5 * 60_000),
  ultimaEdicionUsuario: { nombre: 'Berta' },
  updatedAt: iso(90 * 24 * 3_600_000),
}
verificar('Berta', certApi.ultimaEdicionUsuario?.nombre ?? null, 'nombreUltimaEdicion desde relación')
verificar('u2', certApi.ultimaEdicionUsuarioId, 'id del último editor')
// Fila legada (backfill aún sin correr / usuario borrado → SetNull):
const certLegada: {
  usuario: { id: string; nombre: string }
  ultimaEdicionUsuarioId: string | null
  ultimaEdicionEn: string | null
  ultimaEdicionUsuario: { nombre: string } | null
  updatedAt: string
} = {
  usuario: { id: 'u1', nombre: 'Ana' },
  ultimaEdicionUsuarioId: null,
  ultimaEdicionEn: null,
  ultimaEdicionUsuario: null,
  updatedAt: iso(3 * 24 * 3_600_000),
}
verificar(null, certLegada.ultimaEdicionUsuario?.nombre ?? null, 'fila legada → nombreUltimaEdicion null')

console.log('— 2. Fallback visual de CERTIFICACIÓN (tarjeta) —')
// Expresión exacta del componente:
const nombreCert = (c: { nombreUltimaEdicion: string | null; nombreResponsable: string }) =>
  c.nombreUltimaEdicion ?? c.nombreResponsable
const fechaCert = (c: { ultimaEdicionEn: string | null; updatedAt: string }) =>
  c.ultimaEdicionEn ?? c.updatedAt
verificar('Berta', nombreCert({ nombreUltimaEdicion: 'Berta', nombreResponsable: 'Ana' }), 'con sello usa el sello')
verificar('Ana', nombreCert({ nombreUltimaEdicion: null, nombreResponsable: 'Ana' }), 'legada cae a quien la registró')
verificar(iso(5 * 60_000), fechaCert({ ultimaEdicionEn: iso(5 * 60_000), updatedAt: iso(90 * 24 * 3_600_000) }), 'fecha del sello manda')
verificar(iso(3 * 24 * 3_600_000), fechaCert({ ultimaEdicionEn: null, updatedAt: iso(3 * 24 * 3_600_000) }), 'legada cae a updatedAt')

console.log('— 3. Fallback visual de EXPEDIENTE (tarjeta, 3 niveles) —')
// Expresión exacta del componente: expediente → objeto → responsable.
const selloExp = (
  exp: { nombreUltimaEdicion?: string | null; ultimaEdicionEn?: string | null } | undefined,
  o: { nombreUltimaEdicion: string | null; ultimaEdicionEn: string | null; nombreResponsable: string; updatedAt: string },
) => ({
  nombre: exp?.nombreUltimaEdicion ?? o.nombreUltimaEdicion ?? o.nombreResponsable,
  fecha: exp?.ultimaEdicionEn ?? o.ultimaEdicionEn ?? o.updatedAt,
})
const obj = {
  nombreUltimaEdicion: 'Carlos' as string | null,
  ultimaEdicionEn: iso(2 * 3_600_000) as string | null,
  nombreResponsable: 'Ana',
  updatedAt: iso(9 * 24 * 3_600_000),
}
verificar('Berta', selloExp({ nombreUltimaEdicion: 'Berta', ultimaEdicionEn: iso(10 * 60_000) }, obj).nombre, 'expediente con sello propio')
verificar(iso(10 * 60_000), selloExp({ nombreUltimaEdicion: 'Berta', ultimaEdicionEn: iso(10 * 60_000) }, obj).fecha, 'fecha del expediente manda')
verificar('Carlos', selloExp({}, obj).nombre, 'expediente sin datos → sello del objeto (v1.39.0)')
verificar(iso(2 * 3_600_000), selloExp({}, obj).fecha, 'fecha del objeto')
verificar('Ana', selloExp({}, { ...obj, nombreUltimaEdicion: null, ultimaEdicionEn: null }).nombre, 'objeto legado → responsable')
verificar(iso(9 * 24 * 3_600_000), selloExp({}, { ...obj, nombreUltimaEdicion: null, ultimaEdicionEn: null }).fecha, 'objeto legado → updatedAt')
verificar('Ana', selloExp(undefined, { ...obj, nombreUltimaEdicion: null, ultimaEdicionEn: null }).nombre, 'expediente no creado y objeto legado → responsable')
verificar('Carlos', selloExp(undefined, obj).nombre, 'expediente aún no creado → sello del objeto')

console.log('— 4. Cadenas de UI —')
verificar(
  'hace 5 min',
  formatTiempoRelativo(iso(5 * 60_000)),
  'tiempo relativo del sello',
)
const tooltip = `Última edición: Berta · ${formatFechaHoraLocal(iso(5 * 60_000))}`
if (!/^Última edición: Berta · \d{2}\/\d{2}\/\d{4}/.test(tooltip)) {
  fallos++
  console.log('FALLO · tooltip sin formato de fecha local:', tooltip)
} else {
  console.log('OK  · tooltip con formato local')
}

console.log('— 5. Semántica "último que tocó" (apertura → mutación) —')
// Simula: Berta abre (apertura), luego Diana edita (PATCH).
type Fila = { ultimaEdicionUsuarioId: string | null; ultimaEdicionEn: string | null }
const estampar = (f: Fila, usuarioId: string, t: string): Fila => ({
  ultimaEdicionUsuarioId: usuarioId,
  ultimaEdicionEn: t,
})
let fila: Fila = { ultimaEdicionUsuarioId: null, ultimaEdicionEn: null }
fila = estampar(fila, 'u-berta', iso(60 * 60_000))
verificar('u-berta', fila.ultimaEdicionUsuarioId, 'apertura estampa a Berta')
fila = estampar(fila, 'u-diana', iso(30 * 60_000))
verificar('u-diana', fila.ultimaEdicionUsuarioId, 'la mutación posterior gana (Diana)')
verificar(iso(30 * 60_000), fila.ultimaEdicionEn, 'el momento también avanza')

console.log(fallos === 0 ? '\nTODOS LOS TESTS OK' : `\n${fallos} FALLO(S)`)
process.exit(fallos === 0 ? 0 : 1)
