// ===================================================================
// DOMINIO: Cronograma de ejecución de obras (v1.19.0)
// ===================================================================
// Lógica pura de cálculo del estado del cronograma de una obra.
// Compartida por web y desktop (sin dependencias de React ni de BD).
//
// Reglas de negocio (según lo especificado por el dueño):
//   1. La obra registra fecha de INICIO y fecha de TERMINACIÓN (plazo).
//   2. Un MARCADOR "terminada": al marcarla se registra la fecha real
//      de terminación — el cronograma culmina en esa fecha.
//   3. Si la fecha real de terminación es ANTERIOR O IGUAL a la fecha
//      de terminación (plazo) → la obra CUMPLIÓ el cronograma
//      (con días de adelanto si terminó antes).
//   4. Si se registra LUEGO de la fecha de terminación → la obra se
//      terminó con X DÍAS DE ATRASO.
//   5. Si NO está marcada como terminada y el plazo VENCIÓ → la obra
//      está ATRASADA por X días.
//   6. Si NO está marcada como terminada y el plazo AÚN NO VENCE →
//      la obra está EN TÉRMINO con X días restantes.
//
// El conteo es en días de calendario (sin horas), comparando las
// fechas normalizadas a medianoche UTC. "Hoy" se evalúa en la zona
// horaria del negocio (America/Havana), igual que el resto de la app.
// ===================================================================

/** Variante visual del badge (misma gramática que GlowBadge). */
export type VarianteCronograma = 'success' | 'warning' | 'danger' | 'info' | 'default'

export type EstadoCronograma =
  | 'sin-cronograma' // no hay plazo registrado
  | 'terminada-en-plazo' // cumplió el cronograma (terminó justo en la fecha)
  | 'terminada-adelanto' // cumplió, terminó X días antes del plazo
  | 'terminada-atraso' // terminada con X días de atraso
  | 'atrasada' // plazo vencido y sin terminar: atrasada por X días
  | 'en-termino' // plazo vigente: X días restantes

export interface InfoCronograma {
  estado: EstadoCronograma
  /** Etiqueta corta para badges: "En término", "Atrasada", ... */
  etiqueta: string
  /** Magnitud en días: restantes, de atraso o de adelanto (null si no aplica). */
  dias: number | null
  /** Frase completa lista para mostrar bajo el badge. */
  descripcion: string
  /** Variante de color homologada (GlowBadge). */
  variante: VarianteCronograma
}

/**
 * Datos mínimos de una obra para calcular el estado del cronograma.
 * Acepta Date o string ISO (los JSON de la API llegan como string).
 */
export interface DatosCronogramaObra {
  fechaInicio: string | Date | null
  fechaFin: string | Date | null
  terminada: boolean
  fechaFinReal: string | Date | null
}

// -------------------------------------------------------------------
// Utilidades internas de fechas
// -------------------------------------------------------------------

/**
 * Normaliza una fecha (Date o ISO) a medianoche UTC tomando SOLO sus
 * componentes de calendario. Evita que las horas de las fechas
 * guardadas contaminen el conteo de días.
 */
function aMedianocheUTC(fecha: string | Date): Date {
  const d = typeof fecha === 'string' ? new Date(fecha) : fecha
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

/**
 * "Hoy" en la zona horaria del negocio (America/Havana), normalizado
 * a medianoche UTC. Espejo de fechaHoyLocal() de lib/format, aquí en
 * el dominio para no depender de la capa de presentación.
 */
export function hoyNegocio(): Date {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Havana',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  const [anio, mes, dia] = partes.split('-').map(Number)
  return new Date(Date.UTC(anio, mes - 1, dia))
}

/** Días de calendario entre dos fechas ya normalizadas (b - a). */
function diasEntre(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000)
}

/** true si la cadena/fecha es inválida o imposible de interpretar. */
function fechaInvalida(fecha: string | Date | null | undefined): boolean {
  if (fecha === null || fecha === undefined) return false
  const d = typeof fecha === 'string' ? new Date(fecha) : fecha
  return Number.isNaN(d.getTime())
}

// -------------------------------------------------------------------
// Cálculo del estado
// -------------------------------------------------------------------

/**
 * Calcula el estado del cronograma de una obra según las reglas del
 * dueño (ver cabecera del archivo). Función pura: misma entrada,
 * misma salida (salvo el paso del tiempo en `hoy`).
 */
export function calcularEstadoCronograma(
  obra: DatosCronogramaObra,
  hoy: Date = hoyNegocio(),
): InfoCronograma {
  // Fechas corruptas se tratan como ausentes (robustez ante datos viejos).
  const fechaFin = fechaInvalida(obra.fechaFin) ? null : obra.fechaFin
  const fechaFinReal = fechaInvalida(obra.fechaFinReal) ? null : obra.fechaFinReal

  // --- Caso 1: obra marcada como terminada ---
  if (obra.terminada && fechaFinReal) {
    const real = aMedianocheUTC(fechaFinReal)

    // Sin plazo registrado: terminada, pero nada contra lo que comparar.
    if (!fechaFin) {
      return {
        estado: 'terminada-en-plazo',
        etiqueta: 'Terminada',
        dias: null,
        descripcion: `La obra se marcó como terminada el ${formatoCorto(real)}. No tiene plazo registrado para comparar.`,
        variante: 'success',
      }
    }

    const fin = aMedianocheUTC(fechaFin)
    const desvio = diasEntre(fin, real) // >0 = atraso, <0 = adelanto

    if (desvio < 0) {
      // Terminó ANTES del plazo → cumplió, con adelanto.
      return {
        estado: 'terminada-adelanto',
        etiqueta: 'Cumplió el cronograma',
        dias: -desvio,
        descripcion: `La obra cumplió el cronograma: terminó ${-desvio} ${pluralDias(-desvio)} antes del plazo (terminada el ${formatoCorto(real)}).`,
        variante: 'success',
      }
    }
    if (desvio === 0) {
      // Terminó EXACTAMENTE en la fecha de terminación → cumplió.
      return {
        estado: 'terminada-en-plazo',
        etiqueta: 'Cumplió el cronograma',
        dias: 0,
        descripcion: `La obra cumplió el cronograma: se registró como terminada en su fecha de terminación (${formatoCorto(real)}).`,
        variante: 'success',
      }
    }
    // Terminó LUEGO de la fecha de terminación → atraso.
    return {
      estado: 'terminada-atraso',
      etiqueta: `Terminada con ${desvio} ${pluralDias(desvio)} de atraso`,
      dias: desvio,
      descripcion: `La obra se terminó con ${desvio} ${pluralDias(desvio)} de atraso: el plazo vencía el ${formatoCorto(fin)} y se registró como terminada el ${formatoCorto(real)}.`,
      variante: 'warning',
    }
  }

  // --- Caso 2: sin plazo registrado (no terminada) ---
  if (!fechaFin) {
    return {
      estado: 'sin-cronograma',
      etiqueta: 'Sin plazo',
      dias: null,
      descripcion:
        'Registre la fecha de inicio y la fecha de terminación para seguir el cronograma de ejecución de esta obra.',
      variante: 'default',
    }
  }

  // --- Caso 3: no terminada → vigencia del plazo ---
  const fin = aMedianocheUTC(fechaFin)
  const vencidos = diasEntre(fin, hoy) // >0 = el plazo ya venció

  if (vencidos > 0) {
    // Plazo vencido y sin marcar terminada → atrasada por X días.
    return {
      estado: 'atrasada',
      etiqueta: `Atrasada por ${vencidos} ${pluralDias(vencidos)}`,
      dias: vencidos,
      descripcion: `La obra está atrasada por ${vencidos} ${pluralDias(vencidos)}: el plazo vencía el ${formatoCorto(fin)} y aún no se ha marcado como terminada.`,
      variante: 'danger',
    }
  }

  // Plazo aún vigente → en término con X días restantes.
  const restantes = -vencidos // 0 si vence hoy
  return {
    estado: 'en-termino',
    etiqueta: restantes === 0 ? 'Vence hoy' : 'En término',
    dias: restantes,
    descripcion:
      restantes === 0
        ? `La obra se encuentra en término: el plazo de terminación vence hoy (${formatoCorto(fin)}).`
        : `La obra se encuentra en término: ${restantes} ${pluralDias(restantes)} restantes hasta el ${formatoCorto(fin)}.`,
    variante: 'info',
  }
}

// -------------------------------------------------------------------
// Progreso del cronograma (para la barra visual)
// -------------------------------------------------------------------

/**
 * Fracción del plazo transcurrido [0..1] para la barra del cronograma.
 * - Obra en curso: desde fechaInicio hasta hoy (acotado al plazo).
 * - Obra terminada: desde fechaInicio hasta fechaFinReal.
 * Requiere fechaInicio y fechaFin; si no, null (no hay barra).
 */
export function progresoCronograma(
  obra: DatosCronogramaObra,
  hoy: Date = hoyNegocio(),
): number | null {
  if (!obra.fechaInicio || !obra.fechaFin) return null
  if (fechaInvalida(obra.fechaInicio) || fechaInvalida(obra.fechaFin)) return null

  const inicio = aMedianocheUTC(obra.fechaInicio)
  const fin = aMedianocheUTC(obra.fechaFin)
  const total = diasEntre(inicio, fin)
  if (total <= 0) return 1

  const referencia =
    obra.terminada && obra.fechaFinReal && !fechaInvalida(obra.fechaFinReal)
      ? aMedianocheUTC(obra.fechaFinReal)
      : hoy

  const transcurridos = diasEntre(inicio, referencia)
  return Math.min(1, Math.max(0, transcurridos / total))
}

// -------------------------------------------------------------------
// Helpers de presentación (sin React)
// -------------------------------------------------------------------

/** "22 ago 2026" — mismo formato que formatFechaUTC de lib/format. */
export function formatoCorto(fecha: Date): string {
  return fecha.toLocaleDateString('es-CU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/** "día" / "días" */
export function pluralDias(n: number): string {
  return n === 1 ? 'día' : 'días'
}

/**
 * Etiqueta compacta para badges y columnas de tabla:
 * "En término · 45d", "Atrasada · 12d", "Terminada · 5d atraso"...
 */
export function etiquetaCompacta(info: InfoCronograma): string {
  const d = info.dias
  switch (info.estado) {
    case 'sin-cronograma':
      return 'Sin plazo'
    case 'terminada-adelanto':
      return d && d > 0 ? `Cumplió · ${d}d adelanto` : 'Cumplió'
    case 'terminada-en-plazo':
      return 'Cumplió el cronograma'
    case 'terminada-atraso':
      return `Terminada · ${d}d atraso`
    case 'atrasada':
      return `Atrasada · ${d}d`
    case 'en-termino':
      return d === 0 ? 'Vence hoy' : `En término · ${d}d`
  }
}

/** "2026-06-30" a partir de un ISO o Date (para inputs type="date"). */
export function isoSoloFecha(fecha: string | Date | null | undefined): string {
  if (!fecha) return ''
  const d = typeof fecha === 'string' ? new Date(fecha) : fecha
  if (Number.isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 10)
}

/** Fecha de hoy del negocio como "YYYY-MM-DD" (para inputs date). */
export function hoyISO(): string {
  const h = hoyNegocio()
  return h.toISOString().slice(0, 10)
}
