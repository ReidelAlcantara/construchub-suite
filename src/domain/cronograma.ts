// ===================================================================
// DOMINIO: Cronograma de ejecución (v1.19.0)
// ===================================================================
// Lógica pura del cronograma de ejecución. Compartida por web y
// desktop (sin dependencias de React ni de BD).
//
// El cronograma se registra en cada OBJETO de obra:
//   1. El objeto registra fecha de INICIO y fecha de TERMINACIÓN
//      (plazo).
//   2. Un MARCADOR "terminada": al marcarlo se registra la fecha
//      real de terminación — el cronograma del objeto culmina en
//      esa fecha.
//   3. Si la fecha real de terminación es ANTERIOR O IGUAL al plazo
//      → CUMPLIÓ el cronograma (con días de adelanto si terminó
//      antes).
//   4. Si se registra LUEGO del plazo → terminado con X DÍAS DE
//      ATRASO.
//   5. Sin marcar y plazo VENCIÓ → ATRASADO por X días.
//   6. Sin marcar y plazo VIGENTE → EN TÉRMINO con X días restantes.
//
// La OBRA no registra su propio cronograma: lo CONSOLIDA en runtime
// a partir de las fechas registradas en sus objetos hijos:
//   - fecha de INICIO de la obra  = la primera (más antigua) de las
//     fechas registradas en sus objetos;
//   - fecha de TERMINACIÓN de la obra = la última (más lejana) de
//     las fechas de terminación (plazo) registradas en sus objetos;
//   - la obra se considera "terminada" cuando TODOS sus objetos
//     están terminados, y su fecha real es la última registrada.
//
// El conteo es en días de calendario (sin horas), comparando las
// fechas normalizadas a medianoche UTC. "Hoy" se evalúa en la zona
// horaria del negocio (America/Havana), igual que el resto de la app.
// ===================================================================

/** Variante visual del badge (misma gramática que GlowBadge). */
export type VarianteCronograma = 'success' | 'warning' | 'danger' | 'info' | 'default'

/** Sujeto del cronograma: un objeto de obra o la obra (consolidado). */
export type SujetoCronograma = 'obra' | 'objeto'

export type EstadoCronograma =
  | 'sin-cronograma' // no hay plazo registrado
  | 'terminada-en-plazo' // cumplió el cronograma (terminó justo en la fecha)
  | 'terminada-adelanto' // cumplió, terminó X días antes del plazo
  | 'terminada-atraso' // terminado con X días de atraso
  | 'atrasada' // plazo vencido y sin terminar: atrasado por X días
  | 'en-termino' // plazo vigente: X días restantes

export interface InfoCronograma {
  estado: EstadoCronograma
  /** Sujeto evaluado (obra u objeto) — decide el género de los textos. */
  sujeto: SujetoCronograma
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
 * Datos mínimos de un elemento con cronograma (objeto de obra, o el
 * consolidado de una obra). Acepta Date o string ISO (los JSON de la
 * API llegan como string).
 */
export interface DatosCronograma {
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

/** true si hay fecha y es interpretable. */
function fechaValida(fecha: string | Date | null | undefined): fecha is string | Date {
  return fecha !== null && fecha !== undefined && !fechaInvalida(fecha)
}

/** Textos dependientes del sujeto (obra = femenino, objeto = masculino). */
function textosSujeto(sujeto: SujetoCronograma) {
  if (sujeto === 'objeto') {
    return {
      S: 'El objeto de obra', // sujeto mayúscula inicial
      participio: 'terminado', // "marcado como terminado"
      genero: 'o', // atrasado / atrasada
      alcance: 'este objeto de obra', // "el cronograma de ... "
    }
  }
  return {
    S: 'La obra',
    participio: 'terminada',
    genero: 'a',
    alcance: 'esta obra',
  }
}

// -------------------------------------------------------------------
// Cálculo del estado
// -------------------------------------------------------------------

/**
 * Calcula el estado del cronograma de un objeto de obra (sujeto
 * 'objeto') o del consolidado de una obra (sujeto 'obra') según las
 * reglas del dueño (ver cabecera del archivo). Función pura: misma
 * entrada, misma salida (salvo el paso del tiempo en `hoy`).
 */
export function calcularEstadoCronograma(
  datos: DatosCronograma,
  hoy: Date = hoyNegocio(),
  sujeto: SujetoCronograma = 'obra',
): InfoCronograma {
  const t = textosSujeto(sujeto)

  // Fechas corruptas se tratan como ausentes (robustez ante datos viejos).
  const fechaFin = fechaValida(datos.fechaFin) ? datos.fechaFin : null
  const fechaFinReal = fechaValida(datos.fechaFinReal) ? datos.fechaFinReal : null

  // --- Caso 1: marcado como terminado ---
  if (datos.terminada && fechaFinReal) {
    const real = aMedianocheUTC(fechaFinReal)

    // Sin plazo registrado: terminado, pero nada contra lo que comparar.
    if (!fechaFin) {
      return {
        estado: 'terminada-en-plazo',
        sujeto,
        etiqueta: t.participio[0].toUpperCase() + t.participio.slice(1), // "Terminada"/"Terminado"
        dias: null,
        descripcion: `${t.S} se marcó como ${t.participio} el ${formatoCorto(real)}. No tiene plazo registrado para comparar.`,
        variante: 'success',
      }
    }

    const fin = aMedianocheUTC(fechaFin)
    const desvio = diasEntre(fin, real) // >0 = atraso, <0 = adelanto

    if (desvio < 0) {
      // Terminó ANTES del plazo → cumplió, con adelanto.
      return {
        estado: 'terminada-adelanto',
        sujeto,
        etiqueta: 'Cumplió el cronograma',
        dias: -desvio,
        descripcion: `${t.S} cumplió el cronograma: terminó ${-desvio} ${pluralDias(-desvio)} antes del plazo (${t.participio} el ${formatoCorto(real)}).`,
        variante: 'success',
      }
    }
    if (desvio === 0) {
      // Terminó EXACTAMENTE en la fecha de terminación → cumplió.
      return {
        estado: 'terminada-en-plazo',
        sujeto,
        etiqueta: 'Cumplió el cronograma',
        dias: 0,
        descripcion: `${t.S} cumplió el cronograma: se registró como ${t.participio} en su fecha de terminación (${formatoCorto(real)}).`,
        variante: 'success',
      }
    }
    // Terminó LUEGO de la fecha de terminación → atraso.
    return {
      estado: 'terminada-atraso',
      sujeto,
      etiqueta: `${t.participio[0].toUpperCase() + t.participio.slice(1)} con ${desvio} ${pluralDias(desvio)} de atraso`,
      dias: desvio,
      descripcion: `${t.S} se terminó con ${desvio} ${pluralDias(desvio)} de atraso: el plazo vencía el ${formatoCorto(fin)} y se registró como ${t.participio} el ${formatoCorto(real)}.`,
      variante: 'warning',
    }
  }

  // --- Caso 2: sin plazo registrado (no terminado) ---
  if (!fechaFin) {
    return {
      estado: 'sin-cronograma',
      sujeto,
      etiqueta: 'Sin plazo',
      dias: null,
      descripcion: `Registre la fecha de inicio y la fecha de terminación para seguir el cronograma de ejecución de ${t.alcance}.`,
      variante: 'default',
    }
  }

  // --- Caso 3: no terminado → vigencia del plazo ---
  const fin = aMedianocheUTC(fechaFin)
  const vencidos = diasEntre(fin, hoy) // >0 = el plazo ya venció

  if (vencidos > 0) {
    // Plazo vencido y sin marcar terminado → atrasado por X días.
    return {
      estado: 'atrasada',
      sujeto,
      etiqueta: `Atrasad${t.genero} por ${vencidos} ${pluralDias(vencidos)}`,
      dias: vencidos,
      descripcion: `${t.S} está atrasad${t.genero} por ${vencidos} ${pluralDias(vencidos)}: el plazo vencía el ${formatoCorto(fin)} y aún no se ha marcado como ${t.participio}.`,
      variante: 'danger',
    }
  }

  // Plazo aún vigente → en término con X días restantes.
  const restantes = -vencidos // 0 si vence hoy
  return {
    estado: 'en-termino',
    sujeto,
    etiqueta: restantes === 0 ? 'Vence hoy' : 'En término',
    dias: restantes,
    descripcion:
      restantes === 0
        ? `${t.S} se encuentra en término: el plazo de terminación vence hoy (${formatoCorto(fin)}).`
        : `${t.S} se encuentra en término: ${restantes} ${pluralDias(restantes)} restantes hasta el ${formatoCorto(fin)}.`,
    variante: 'info',
  }
}

// -------------------------------------------------------------------
// Consolidación del cronograma de la OBRA (desde sus objetos)
// -------------------------------------------------------------------

/**
 * Aporte de cada objeto de obra al cronograma consolidado de su obra.
 * Acepta Date o string ISO.
 */
export type AporteCronogramaObjeto = DatosCronograma

/** Cronograma consolidado de una obra a partir de sus objetos. */
export interface CronogramaConsolidado {
  /** Fecha de inicio de la obra: la MÁS ANTIGUA registrada en sus objetos. */
  fechaInicio: Date | null
  /** Plazo de la obra: la fecha de terminación MÁS LEJANA de sus objetos. */
  fechaFin: Date | null
  /** La obra está terminada cuando TODOS sus objetos lo están. */
  terminada: boolean
  /** Última fecha real de terminación registrada (solo si todos terminados). */
  fechaFinReal: Date | null
  /** Total de objetos considerados (sin soft-delete) en el ejercicio. */
  totalObjetos: number
  /** Objetos marcados como terminados. */
  objetosTerminados: number
  /** Objetos con fecha de terminación (plazo) registrada. */
  objetosConPlazo: number
}

/**
 * Consolida el cronograma de una OBRA a partir de las fechas
 * registradas en sus objetos hijos:
 *
 *   - fechaInicio  = la primera fecha en antigüedad de las fechas
 *                    registradas en los objetos (la más antigua);
 *   - fechaFin     = la última fecha de terminación (plazo)
 *                    registrada en los objetos (la más lejana);
 *   - terminada    = todos los objetos terminados (y hay ≥ 1);
 *   - fechaFinReal = la última fecha real registrada al terminar.
 *
 * El resultado alimenta calcularEstadoCronograma() con sujeto 'obra'.
 */
export function consolidarCronograma(
  objetos: readonly AporteCronogramaObjeto[],
): CronogramaConsolidado {
  let inicioMin: Date | null = null
  let plazoMax: Date | null = null
  let realMax: Date | null = null
  let terminados = 0
  let conPlazo = 0

  for (const o of objetos) {
    const inicio = fechaValida(o.fechaInicio) ? aMedianocheUTC(o.fechaInicio) : null
    const plazo = fechaValida(o.fechaFin) ? aMedianocheUTC(o.fechaFin) : null
    const real = fechaValida(o.fechaFinReal) ? aMedianocheUTC(o.fechaFinReal) : null

    // Inicio de la obra: la fecha más antigua entre las registradas
    // (fechas de inicio y plazos de los objetos).
    for (const candidata of [inicio, plazo]) {
      if (candidata && (!inicioMin || candidata.getTime() < inicioMin.getTime())) {
        inicioMin = candidata
      }
    }

    // Plazo de la obra: la fecha de terminación más lejana.
    if (plazo) {
      conPlazo++
      if (!plazoMax || plazo.getTime() > plazoMax.getTime()) plazoMax = plazo
    }

    // Conteo de terminados y última fecha real.
    if (o.terminada) {
      terminados++
      if (real && (!realMax || real.getTime() > realMax.getTime())) realMax = real
    }
  }

  const total = objetos.length
  const terminada = total > 0 && terminados === total

  return {
    fechaInicio: inicioMin,
    fechaFin: plazoMax,
    terminada,
    // La fecha real consolidada solo tiene sentido si TODO está terminado.
    fechaFinReal: terminada ? realMax : null,
    totalObjetos: total,
    objetosTerminados: terminados,
    objetosConPlazo: conPlazo,
  }
}

// -------------------------------------------------------------------
// Progreso del cronograma (para la barra visual)
// -------------------------------------------------------------------

/**
 * Fracción del plazo transcurrido [0..1] para la barra del cronograma.
 * - En curso: desde fechaInicio hasta hoy (acotado al plazo).
 * - Terminado: desde fechaInicio hasta fechaFinReal.
 * Requiere fechaInicio y fechaFin; si no, null (no hay barra).
 */
export function progresoCronograma(
  datos: DatosCronograma,
  hoy: Date = hoyNegocio(),
): number | null {
  if (!fechaValida(datos.fechaInicio) || !fechaValida(datos.fechaFin)) return null

  const inicio = aMedianocheUTC(datos.fechaInicio)
  const fin = aMedianocheUTC(datos.fechaFin)
  const total = diasEntre(inicio, fin)
  if (total <= 0) return 1

  const referencia =
    datos.terminada && fechaValida(datos.fechaFinReal)
      ? aMedianocheUTC(datos.fechaFinReal)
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
 * El género de "Atrasada/Terminada" lo decide el sujeto del info.
 */
export function etiquetaCompacta(info: InfoCronograma): string {
  const t = textosSujeto(info.sujeto)
  const d = info.dias
  switch (info.estado) {
    case 'sin-cronograma':
      return 'Sin plazo'
    case 'terminada-adelanto':
      return d && d > 0 ? `Cumplió · ${d}d adelanto` : 'Cumplió'
    case 'terminada-en-plazo':
      return 'Cumplió el cronograma'
    case 'terminada-atraso':
      return `${t.participio[0].toUpperCase() + t.participio.slice(1)} · ${d ?? 0}d atraso`
    case 'atrasada':
      return `Atrasad${t.genero} · ${d ?? 0}d`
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
