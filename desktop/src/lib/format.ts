// ===================================================================
// HELPERS DE FORMATO COMPARTIDOS
// ===================================================================
// Centraliza todas las funciones de formato (moneda, fechas, números,
// cantidades, bytes, etc.) para evitar duplicación a lo largo de la
// codebase. Antes había 22 copias de formatCUP y 17 de formatDate
// esparcidas en distintos componentes.
// ===================================================================

const CUP_FMT = new Intl.NumberFormat('es-CU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const CANTIDAD_FMT = new Intl.NumberFormat('es-CU', {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
})

const NUMERO_FMT = new Intl.NumberFormat('es-CU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/**
 * Formatea un número como moneda CUP con separadores de miles.
 * Ej: 1234.5 -> "1,234.50 CUP"
 * null/undefined -> "—"
 */
export function formatCUP(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—'
  return CUP_FMT.format(valor) + ' CUP'
}

/**
 * Formatea un número sin el sufijo CUP.
 * Ej: 1234.5 -> "1,234.50"
 * null/undefined -> "—"
 */
export function formatNumero(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—'
  return NUMERO_FMT.format(valor)
}

/**
 * Formatea una cantidad con 3 decimales (para cantidades de obra).
 * Ej: 12.5 -> "12.500"
 */
export function formatCantidad(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—'
  return CANTIDAD_FMT.format(valor)
}

/**
 * Formatea una fecha ISO o Date como string local.
 * Ej: "2026-08-22T10:00:00Z" -> "22 ago 2026"
 */
export function formatDate(
  iso: string | Date | null | undefined,
): string {
  if (!iso) return '—'
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return d.toLocaleDateString('es-CU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

/**
 * Formatea una fecha ISO como "DD/MM/YYYY".
 */
export function formatDateShort(
  iso: string | Date | null | undefined,
): string {
  if (!iso) return '—'
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return d.toLocaleDateString('es-CU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

// ===================================================================
// Fechas de NEGOCIO (UX-03)
// ===================================================================
// Las fechas de negocio (certificaciones, vales, facturas, fotos,
// documentos, etc.) las elige el usuario como "YYYY-MM-DD" y se
// guardan como medianoche UTC. Formatearlas en hora local cubana
// (UTC-5) las mostraba un día menos: el usuario elige "1 de junio"
// y ve "31 de mayo".
//
// Estas variantes formatean SIEMPRE en timeZone UTC — el día que se
// muestra es exactamente el día que se eligió. Reservadas para fechas
// de negocio; los instantes reales (createdAt, fechaPago, etc.)
// siguen mostrándose en hora local con formatDate.
// ===================================================================

/**
 * Formatea una fecha de negocio como "22 ago 2026" (UTC).
 * Ej: "2026-08-22T00:00:00Z" -> "22 ago 2026" también en Cuba.
 */
export function formatFechaUTC(
  iso: string | Date | null | undefined,
): string {
  if (!iso) return '—'
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return d.toLocaleDateString('es-CU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * Formatea una fecha de negocio con mes completo: "22 de agosto de 2026" (UTC).
 */
export function formatFechaLargaUTC(
  iso: string | Date | null | undefined,
): string {
  if (!iso) return '—'
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return d.toLocaleDateString('es-CU', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * Formatea bytes como KB/MB/GB legible.
 * Ej: 1048576 -> "1.0 MB"
 */
export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
}

/**
 * Formatea un número como porcentaje con N decimales.
 * Ej: formatPorcentaje(2.5, 1) -> "2.5%"
 */
export function formatPorcentaje(
  valor: number | null | undefined,
  decimales = 1,
): string {
  if (valor === null || valor === undefined) return '—'
  return `${valor.toFixed(decimales)}%`
}

// === Helpers de parseo para inputs de formularios ===

/**
 * Convierte un string formateado ("1,234.56") a número.
 * Retorna undefined si el string está vacío o no es un número válido.
 */
export function parseFormatted(str: string): number | undefined {
  if (!str || str.trim() === '') return undefined
  const limpio = str.replace(/[,\s]/g, '').replace(',', '.')
  const num = parseFloat(limpio)
  return Number.isNaN(num) ? undefined : num
}

/**
 * Aplica separadores de miles mientras el usuario escribe.
 * Ej: "1234567.89" -> "1,234,567.89"
 */
export function formatWithThousands(numStr: string): string {
  if (!numStr || numStr === '.') return ''
  const parts = numStr.split('.')
  let intPart = parts[0].replace(/^0+(?=\d)/, '')
  const decPart = parts.length > 1 ? '.' + parts[1] : ''
  intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return intPart + decPart
}

// === Constantes compartidas ===

export const MESES_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
] as const

/**
 * Calcula el string del mes a partir de una fecha.
 * Siempre devuelve "Mes Año" (ej: "Julio 2026"), independientemente
 * de la zona horaria del servidor.
 */
export function calcularMes(fecha: Date): string {
  return `${MESES_ES[fecha.getUTCMonth()]} ${fecha.getUTCFullYear()}`
}

/**
 * BUG-18: fecha de HOY en la zona horaria LOCAL del usuario.
 * `new Date().toISOString().slice(0, 10)` devuelve la fecha UTC: en
 * Cuba (UTC-5/-4), a partir de las ~19:00-20:00 el formulario arrancaba
 * en el día SIGUIENTE y los documentos se fechaban un día adelantados
 * sin que el usuario lo notara. 'en-CA' produce YYYY-MM-DD.
 */
export function fechaHoyLocal(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Havana',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

// ===================================================================
// TIEMPO RELATIVO (v1.39.0 — columna "Última edición")
// ===================================================================
// Para el sello de última edición de obras y objetos de obra:
// "ahora", "hace 5 min", "hace 2 h", "ayer", "hace 3 días" y,
// más allá de una semana, la fecha corta "12/09/2026" (que cualquier
// usuario ubica sin calcular). Fechas futuras (reloj desincronizado)
// se muestran como "ahora" para no confundir.
// ===================================================================

/**
 * Formatea un instante como tiempo transcurrido legible.
 * Ej: "ahora" | "hace 5 min" | "hace 2 h" | "ayer" | "hace 3 días" | "12/09/2026"
 */
export function formatTiempoRelativo(
  iso: string | Date | null | undefined,
): string {
  if (!iso) return '—'
  const d = typeof iso === 'string' ? new Date(iso) : iso
  if (Number.isNaN(d.getTime())) return '—'

  const diffMs = Date.now() - d.getTime()
  if (diffMs < 60_000) return 'ahora' // Incluye fechas futuras por error de reloj

  const minutos = Math.floor(diffMs / 60_000)
  if (minutos < 60) return `hace ${minutos} min`

  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `hace ${horas} h`

  const dias = Math.floor(horas / 24)
  if (dias === 1) return 'ayer'
  if (dias < 7) return `hace ${dias} días`

  // Más de una semana: la fecha corta es más útil que contar días.
  return formatDateShort(d)
}

/**
 * Tooltip completo para el tiempo relativo: fecha + hora exactas.
 * Ej: "09/10/2026, 10:24"
 */
export function formatFechaHoraLocal(
  iso: string | Date | null | undefined,
): string {
  if (!iso) return '—'
  const d = typeof iso === 'string' ? new Date(iso) : iso
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('es-CU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
