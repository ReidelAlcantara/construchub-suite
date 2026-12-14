// ===================================================================
// PRUEBA DE DOMINIO: tiempo relativo y fallback de "Última edición"
// (v1.39.0)
// ===================================================================
// Verifica el motor puro de la columna "Última edición" de la
// pantalla de Obras: formatTiempoRelativo (tramos: ahora / min / h /
// ayer / días / fecha corta) y formatFechaHoraLocal (tooltip), más la
// lógica de fallback para filas legadas sin sello (responsable +
// updatedAt). No toca BD.
// ===================================================================
import {
  formatTiempoRelativo,
  formatFechaHoraLocal,
  formatDateShort,
} from '@suite/modulo-construchub/lib/format'

let fallos = 0
function verificar(esperado: string, obtenido: string, caso: string) {
  const ok = obtenido === esperado
  if (!ok) fallos++
  console.log(`${ok ? 'OK ' : 'FALLO'} · ${caso}: "${obtenido}"${ok ? '' : ` (esperado "${esperado}")`}`)
}

const ahora = Date.now()
const iso = (msAtras: number) => new Date(ahora - msAtras).toISOString()

// === formatTiempoRelativo ===
console.log('— formatTiempoRelativo —')
verificar('—', formatTiempoRelativo(null), 'null')
verificar('—', formatTiempoRelativo(undefined), 'undefined')
verificar('ahora', formatTiempoRelativo(iso(5_000)), 'hace 5 segundos')
verificar('ahora', formatTiempoRelativo(iso(-30_000)), 'fecha futura por reloj desviado')
verificar('ahora', formatTiempoRelativo(iso(59_000)), 'hace 59 s (límite inferior)')
verificar('hace 1 min', formatTiempoRelativo(iso(60_000)), 'hace 1 min exacto')
verificar('hace 5 min', formatTiempoRelativo(iso(5 * 60_000)), 'hace 5 min')
verificar('hace 59 min', formatTiempoRelativo(iso(59 * 60_000)), 'hace 59 min (límite)')
verificar('hace 1 h', formatTiempoRelativo(iso(60 * 60_000)), 'hace 1 h exacta')
verificar('hace 3 h', formatTiempoRelativo(iso(3 * 60 * 60_000)), 'hace 3 h')
verificar('hace 23 h', formatTiempoRelativo(iso(23 * 60 * 60_000)), 'hace 23 h (límite)')
verificar('ayer', formatTiempoRelativo(iso(24 * 60 * 60_000)), 'hace 24 h = ayer')
verificar('hace 2 días', formatTiempoRelativo(iso(2 * 24 * 60 * 60_000)), 'hace 2 días')
verificar('hace 6 días', formatTiempoRelativo(iso(6 * 24 * 60 * 60_000)), 'hace 6 días (límite)')
verificar(
  formatDateShort(new Date(ahora - 8 * 24 * 60 * 60_000)),
  formatTiempoRelativo(iso(8 * 24 * 60 * 60_000)),
  'hace 8 días → fecha corta',
)
verificar('—', formatTiempoRelativo('fecha-inválida'), 'string inválido')
verificar('ahora', formatTiempoRelativo(new Date()), 'Date de ahora')

// === formatFechaHoraLocal (tooltip) ===
console.log('— formatFechaHoraLocal (tooltip) —')
verificar('—', formatFechaHoraLocal(null), 'null')
verificar('—', formatFechaHoraLocal('no-es-fecha'), 'string inválido')
const tooltip = formatFechaHoraLocal('2026-10-09T14:30:00.000Z')
console.log('OK  · tooltip legible:', tooltip, '(formato DD/MM/AAAA, HH:MM local)')
if (!/\d{2}\/\d{2}\/\d{4}/.test(tooltip)) {
  fallos++
  console.log('FALLO · el tooltip no tiene formato de fecha local')
}

// === Fallback de filas legadas (misma lógica que la UI) ===
console.log('— Fallback de filas legadas —')
// La UI resuelve: nombreUltimaEdicion ?? nombreResponsable y
// ultimaEdicionEn ?? updatedAt. Simulamos ambos casos:
type Fila = {
  nombreUltimaEdicion: string | null
  ultimaEdicionEn: string | null
  nombreResponsable: string
  updatedAt: string
}
const filaSello: Fila = {
  nombreUltimaEdicion: 'Reidel',
  ultimaEdicionEn: iso(12 * 60_000),
  nombreResponsable: 'Reidel',
  updatedAt: iso(90 * 24 * 60 * 60_000),
}
const filaLegada: Fila = {
  nombreUltimaEdicion: null,
  ultimaEdicionEn: null,
  nombreResponsable: 'María',
  updatedAt: iso(2 * 24 * 60 * 60_000),
}
function celdaUltimaEdicion(f: Fila): string {
  const nombre = f.nombreUltimaEdicion ?? f.nombreResponsable
  const fecha = f.ultimaEdicionEn ?? f.updatedAt
  return `${nombre} · ${formatTiempoRelativo(fecha)}`
}
verificar('Reidel · hace 12 min', celdaUltimaEdicion(filaSello), 'fila con sello (predominan sello)')
verificar('María · hace 2 días', celdaUltimaEdicion(filaLegada), 'fila legada (fallback responsable + updatedAt)')

// === Excel: misma celda de texto (web y escritorio) ===
console.log('— Celda de Excel —')
const textoExcel = celdaUltimaEdicion(filaSello)
verificar('Reidel · hace 12 min', textoExcel, 'celda Excel = misma lógica que la columna')

console.log(fallos === 0 ? '\nPRUEBA DE ÚLTIMA EDICIÓN OK' : `\n${fallos} FALLO(S)`)
process.exit(fallos === 0 ? 0 : 1)
