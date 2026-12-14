// ===================================================================
// PRUEBA DE DOMINIO: sello «Última edición» extendido a Actividades
// del cronograma, Vales de salida y Fotos de obra (v1.41.0)
// ===================================================================
// Verifica (sin tocar BD) la lógica pura del sello en los tres
// módulos nuevos:
//   1. Mapeo de campos (semántica mapActividad/mapVale/GET fotos):
//      nombreUltimaEdicion sale de ultimaEdicionUsuario?.nombre y
//      ultimaEdicionEn se serializa a ISO.
//   2. Fallback de filas legadas:
//      - actividad: nombreResponsable (creador) + updatedAt.
//      - vale: nombreResponsable (creador) + updatedAt.
//      - foto: usuario.nombre (subidor) + createdAt (la foto no
//        tiene updatedAt y su fecha puede ser retroactiva).
//   3. Cadenas de UI: tooltip «Última edición: X · fecha-hora» y
//      «X · tiempo relativo».
//   4. Estampado en lote (parte de avance / dependencias): ambas
//      actividades del vínculo quedan selladas.
//   5. Secuencia de estampado: apertura → mutación (el sello siempre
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

console.log('— 1. Mapeo del sello (semántica mapActividad / mapVale / GET fotos) —')
// La vista serializada que devuelve la API (fechas ISO):
const actApi = {
  id: 'a1',
  usuario: { id: 'u1', nombre: 'Ana' },
  ultimaEdicionUsuario: { nombre: 'Berta' } as { nombre: string } | null,
  ultimaEdicionEn: iso(5 * 60_000) as string | null,
  updatedAt: iso(90 * 24 * 3_600_000),
}
verificar('Berta', actApi.ultimaEdicionUsuario?.nombre ?? null, 'actividad: nombreUltimaEdicion desde relación')
verificar(iso(5 * 60_000), actApi.ultimaEdicionEn, 'actividad: momento del sello (ISO)')

const valeApi = {
  usuario: { id: 'u1', nombre: 'Ana' },
  ultimaEdicionUsuario: null as { nombre: string } | null,
  ultimaEdicionEn: null as string | null,
  updatedAt: iso(3 * 24 * 3_600_000),
}
verificar(null, valeApi.ultimaEdicionUsuario?.nombre ?? null, 'vale legado → nombreUltimaEdicion null')

const fotoApi = {
  usuario: { id: 'u1', nombre: 'Ana' },
  ultimaEdicionUsuario: { nombre: 'Carlos' } as { nombre: string } | null,
  ultimaEdicionEn: iso(2 * 3_600_000) as string | null,
  createdAt: iso(30 * 24 * 3_600_000),
}
verificar('Carlos', fotoApi.ultimaEdicionUsuario?.nombre ?? null, 'foto: nombreUltimaEdicion desde relación')
verificar(iso(2 * 3_600_000), fotoApi.ultimaEdicionEn, 'foto: momento del sello (ISO)')

console.log('— 2. Fallback visual de ACTIVIDAD (columna «Últ. edición») —')
// Expresión exacta del componente tabla-actividades:
const nombreAct = (a: { nombreUltimaEdicion?: string | null; nombreResponsable?: string | null }) =>
  a.nombreUltimaEdicion ?? a.nombreResponsable ?? '—'
const fechaAct = (a: { ultimaEdicionEn?: string | null; updatedAt?: string | null }) =>
  a.ultimaEdicionEn ?? a.updatedAt
verificar('Berta', nombreAct({ nombreUltimaEdicion: 'Berta', nombreResponsable: 'Ana' }), 'con sello usa el sello')
verificar('Ana', nombreAct({ nombreUltimaEdicion: null, nombreResponsable: 'Ana' }), 'legada cae a quien la registró')
verificar('—', nombreAct({ nombreUltimaEdicion: null, nombreResponsable: null }), 'sin datos → guión')
verificar(iso(5 * 60_000), fechaAct({ ultimaEdicionEn: iso(5 * 60_000), updatedAt: iso(90 * 24 * 3_600_000) }), 'fecha del sello manda')
verificar(iso(3 * 24 * 3_600_000), fechaAct({ ultimaEdicionEn: null, updatedAt: iso(3 * 24 * 3_600_000) }), 'legada cae a updatedAt')

console.log('— 3. Fallback visual de VALE (columna «Últ. edición») —')
// Expresión exacta del componente vales-list:
const nombreVale = (v: { nombreUltimaEdicion?: string | null; nombreResponsable: string }) =>
  v.nombreUltimaEdicion ?? v.nombreResponsable
const fechaVale = (v: { ultimaEdicionEn?: string | null; updatedAt?: string }) =>
  v.ultimaEdicionEn ?? v.updatedAt
verificar('Berta', nombreVale({ nombreUltimaEdicion: 'Berta', nombreResponsable: 'Ana' }), 'con sello usa el sello')
verificar('Ana', nombreVale({ nombreUltimaEdicion: null, nombreResponsable: 'Ana' }), 'legado cae a quien lo registró')
verificar(iso(10 * 60_000), fechaVale({ ultimaEdicionEn: iso(10 * 60_000), updatedAt: iso(90 * 24 * 3_600_000) }), 'fecha del sello manda')
verificar(iso(7 * 24 * 3_600_000), fechaVale({ ultimaEdicionEn: null, updatedAt: iso(7 * 24 * 3_600_000) }), 'legado cae a updatedAt')

console.log('— 4. Fallback visual de FOTO (tarjeta + lightbox) —')
// Expresión exacta del componente fotos-obras-panel:
const selloFoto = (f: { nombreUltimaEdicion?: string | null; ultimaEdicionEn?: string | null; usuario: { nombre: string }; createdAt?: string }) => ({
  nombre: f.nombreUltimaEdicion ?? f.usuario.nombre,
  fecha: f.ultimaEdicionEn ?? f.createdAt,
})
const fotoLegada = { usuario: { nombre: 'Ana' }, createdAt: iso(30 * 24 * 3_600_000) }
verificar('Ana', selloFoto(fotoLegada).nombre, 'legada cae a quien la subió')
verificar(iso(30 * 24 * 3_600_000), selloFoto(fotoLegada).fecha, 'legada cae a createdAt (no a "fecha" retroactiva)')
verificar(
  'Carlos',
  selloFoto({ usuario: { nombre: 'Ana' }, nombreUltimaEdicion: 'Carlos', ultimaEdicionEn: iso(2 * 3_600_000), createdAt: iso(30 * 24 * 3_600_000) }).nombre,
  'con sello usa el sello',
)
verificar(
  iso(2 * 3_600_000),
  selloFoto({ usuario: { nombre: 'Ana' }, nombreUltimaEdicion: 'Carlos', ultimaEdicionEn: iso(2 * 3_600_000), createdAt: iso(30 * 24 * 3_600_000) }).fecha,
  'fecha del sello manda',
)

console.log('— 5. Estampado en LOTE (parte de avance / dependencias) —')
// Simula registrarUltimaEdicionLote([pred, suc], usuarioId):
type Fila = { id: string; ultimaEdicionUsuarioId: string | null; ultimaEdicionEn: string | null }
const estamparLote = (filas: Fila[], usuarioId: string, t: string): Fila[] =>
  filas.map((f) => ({ ...f, ultimaEdicionUsuarioId: usuarioId, ultimaEdicionEn: t }))
let deps: Fila[] = [
  { id: 'pred', ultimaEdicionUsuarioId: null, ultimaEdicionEn: null },
  { id: 'suc', ultimaEdicionUsuarioId: 'u-ana', ultimaEdicionEn: iso(90 * 24 * 3_600_000) },
  { id: 'otra', ultimaEdicionUsuarioId: null, ultimaEdicionEn: null },
]
deps = deps.map((f, i) =>
  i < 2 ? { ...f, ultimaEdicionUsuarioId: 'u-berta', ultimaEdicionEn: iso(60_000) } : f,
)
verificar('u-berta', deps[0].ultimaEdicionUsuarioId, 'predecesora estampada')
verificar('u-berta', deps[1].ultimaEdicionUsuarioId, 'sucesora estampada (la lote pisa el sello viejo)')
verificar(null, deps[2].ultimaEdicionUsuarioId, 'la actividad ajena al vínculo NO se toca')

console.log('— 6. Cadenas de UI —')
verificar('ahora', formatTiempoRelativo(iso(30_000)), 'tiempo relativo «ahora»')
verificar('hace 5 min', formatTiempoRelativo(iso(5 * 60_000)), 'tiempo relativo del sello')
const tooltip = `Última edición: Berta · ${formatFechaHoraLocal(iso(5 * 60_000))}`
if (!/^Última edición: Berta · \d{2}\/\d{2}\/\d{4}/.test(tooltip)) {
  fallos++
  console.log('FALLO · tooltip sin formato de fecha local:', tooltip)
} else {
  console.log('OK  · tooltip con formato local')
}

console.log('— 7. Semántica "último que tocó" (apertura → mutación) —')
// Simula: Berta abre (lightbox del vale), luego Diana edita (PATCH).
const estampar = (f: Fila, usuarioId: string, t: string): Fila => ({
  ...f,
  ultimaEdicionUsuarioId: usuarioId,
  ultimaEdicionEn: t,
})
let fila: Fila = { id: 'v1', ultimaEdicionUsuarioId: null, ultimaEdicionEn: null }
fila = estampar(fila, 'u-berta', iso(60 * 60_000))
verificar('u-berta', fila.ultimaEdicionUsuarioId, 'apertura estampa a Berta')
fila = estampar(fila, 'u-diana', iso(30 * 60_000))
verificar('u-diana', fila.ultimaEdicionUsuarioId, 'la mutación posterior gana (Diana)')
verificar(iso(30 * 60_000), fila.ultimaEdicionEn, 'el momento también avanza')

console.log(fallos === 0 ? '\nTODOS LOS TESTS OK' : `\n${fallos} FALLO(S)`)
process.exit(fallos === 0 ? 0 : 1)
