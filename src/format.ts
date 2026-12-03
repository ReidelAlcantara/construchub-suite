/** Formateadores es-CU para montos, cantidades y fechas */

const fmtCUP = new Intl.NumberFormat('es-CU', { maximumFractionDigits: 2, minimumFractionDigits: 2 })
const fmtCant = new Intl.NumberFormat('es-CU', { maximumFractionDigits: 3 })
const fmtCompact = new Intl.NumberFormat('es-CU', { notation: 'compact', maximumFractionDigits: 1 })

export function money(n: number | undefined | null): string {
  if (n == null || isNaN(n)) return '—'
  return fmtCUP.format(n)
}

export function moneyCompact(n: number | undefined | null): string {
  if (n == null || isNaN(n)) return '—'
  return fmtCompact.format(n)
}

export function qty(n: number | undefined | null): string {
  if (n == null || isNaN(n)) return '—'
  return fmtCant.format(n)
}

export function pct(n: number | undefined | null): string {
  if (n == null || isNaN(n) || !isFinite(n)) return '—'
  return `${n.toFixed(1)}%`
}

export function fecha(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('es-CU', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function fechaHora(ts?: number | null): string {
  if (!ts) return 'nunca'
  const d = new Date(ts)
  return d.toLocaleString('es-CU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}
