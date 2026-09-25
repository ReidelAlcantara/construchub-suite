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
//      → CUMPLIÓ el cronograma (con días hábiles de adelanto si
//      terminó antes).
//   4. Si se registra LUEGO del plazo → terminado con X DÍAS
//      HÁBILES DE ATRASO.
//   5. Sin marcar y plazo VENCIÓ → ATRASADO por X días hábiles.
//   6. Sin marcar y plazo VIGENTE → EN TÉRMINO con X días hábiles
//      restantes.
//
// TODOS los conteos de plazos son en DÍAS HÁBILES (v1.20.0):
//   - día hábil = lunes a viernes que no sea feriado oficial de
//     Cuba (ver FERIADOS_FIJOS_CUBA y VIERNES_SANTO_CUBA);
//   - sábados, domingos y feriados NO consumen plazo;
//   - si la fecha de terminación cae en día no hábil, el plazo se
//     corre al día hábil siguiente (convención estándar).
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
// Las fechas se comparan normalizadas a medianoche UTC (sin horas).
// "Hoy" se evalúa en la zona horaria del negocio (America/Havana),
// igual que el resto de la app.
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
  /** Magnitud en DÍAS HÁBILES: restantes, de atraso o de adelanto (null si no aplica). */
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

// -------------------------------------------------------------------
// DÍAS HÁBILES (v1.20.0)
// -------------------------------------------------------------------

/**
 * Feriados oficiales de Cuba de fecha fija (formato "MM-DD").
 * Fuente: calendario oficial de feriados del país.
 */
const FERIADOS_FIJOS_CUBA: readonly string[] = [
  '01-01', // Triunfo de la Revolución / Año Nuevo
  '01-02', // Día de la Victoria
  '05-01', // Día Internacional de los Trabajadores
  '07-25', // Jornada del 26 de julio
  '07-26', // Día de la Rebeldía Nacional
  '07-27', // Jornada del 26 de julio
  '10-10', // Grito de Yara (inicio de las guerras de independencia)
  '12-25', // Navidad
]

/**
 * Viernes Santo (feriado movible) por año. Ampliar la tabla al
 * acercarse el horizonte: la fecha depende del calendario lunar.
 */
const VIERNES_SANTO_CUBA: Readonly<Record<number, string>> = {
  2025: '04-18',
  2026: '04-03',
  2027: '03-26',
  2028: '04-14',
  2029: '03-30',
  2030: '04-19',
}

/** "MM-DD" de una fecha ya normalizada a medianoche UTC. */
function claveMesDia(fecha: Date): string {
  return fecha.toISOString().slice(5, 10)
}

/** true si la fecha es un feriado oficial de Cuba. */
export function esFeriadoCuba(fecha: Date): boolean {
  const clave = claveMesDia(fecha)
  if (FERIADOS_FIJOS_CUBA.includes(clave)) return true
  return VIERNES_SANTO_CUBA[fecha.getUTCFullYear()] === clave
}

/** true si la fecha cae de lunes a viernes y no es feriado. */
export function esDiaHabil(fecha: Date): boolean {
  const diaSemana = fecha.getUTCDay() // 0 = domingo, 6 = sábado
  return diaSemana !== 0 && diaSemana !== 6 && !esFeriadoCuba(fecha)
}

/**
 * La propia fecha si es hábil; si no, el PRÓXIMO día hábil (salta
 * fines de semana y feriados). Un plazo que vence en día no hábil
 * se corre al día hábil siguiente.
 */
export function siguienteDiaHabil(fecha: Date): Date {
  const d = new Date(fecha.getTime())
  while (!esDiaHabil(d)) {
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return d
}

/**
 * Días hábiles del intervalo (desde, hasta]: cuenta los días
 * hábiles ESTRICTAMENTE posteriores a "desde", hasta "hasta"
 * inclusive ("hasta" solo cuenta si es hábil). Devuelve 0 si
 * "hasta" <= "desde". Los fines de semana y feriados no suman.
 */
export function contarDiasHabiles(desde: Date, hasta: Date): number {
  if (hasta.getTime() <= desde.getTime()) return 0
  let dias = 0
  const cursor = new Date(desde.getTime())
  while (cursor.getTime() < hasta.getTime()) {
    cursor.setUTCDate(cursor.getUTCDate() + 1)
    if (esDiaHabil(cursor)) dias++
  }
  return dias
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

    // Plazo EFECTIVO: si la fecha de terminación cae en día no
    // hábil (sábado, domingo o feriado), el plazo se corre al día
    // hábil siguiente — los días no hábiles no consumen plazo.
    const fin = aMedianocheUTC(fechaFin)
    const finEfectivo = siguienteDiaHabil(fin)

    if (real.getTime() < finEfectivo.getTime()) {
      // Terminó ANTES del plazo efectivo → cumplió, con adelanto.
      const adelanto = contarDiasHabiles(real, finEfectivo)
      return {
        estado: 'terminada-adelanto',
        sujeto,
        etiqueta: 'Cumplió el cronograma',
        dias: adelanto,
        descripcion: `${t.S} cumplió el cronograma: terminó ${adelanto} ${pluralDiasHabiles(adelanto)} antes del plazo (${t.participio} el ${formatoCorto(real)}).`,
        variante: 'success',
      }
    }
    if (real.getTime() === finEfectivo.getTime()) {
      // Terminó EXACTAMENTE en el plazo efectivo → cumplió.
      return {
        estado: 'terminada-en-plazo',
        sujeto,
        etiqueta: 'Cumplió el cronograma',
        dias: 0,
        descripcion: `${t.S} cumplió el cronograma: se registró como ${t.participio} en su fecha de terminación (${formatoCorto(real)}).`,
        variante: 'success',
      }
    }
    // Terminó LUEGO del plazo efectivo → atraso en días hábiles.
    const atraso = contarDiasHabiles(finEfectivo, real)
    if (atraso === 0) {
      // Terminó en un día no hábil inmediatamente posterior al
      // plazo sin consumir ningún día hábil → se considera en plazo.
      return {
        estado: 'terminada-en-plazo',
        sujeto,
        etiqueta: 'Cumplió el cronograma',
        dias: 0,
        descripcion: `${t.S} cumplió el cronograma: se registró como ${t.participio} el ${formatoCorto(real)}, dentro del plazo hábil.`,
        variante: 'success',
      }
    }
    return {
      estado: 'terminada-atraso',
      sujeto,
      etiqueta: `${t.participio[0].toUpperCase() + t.participio.slice(1)} con ${atraso} ${pluralDiasHabiles(atraso)} de atraso`,
      dias: atraso,
      descripcion: `${t.S} se terminó con ${atraso} ${pluralDiasHabiles(atraso)} de atraso: el plazo vencía el ${formatoCorto(fin)} y se registró como ${t.participio} el ${formatoCorto(real)}.`,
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
  const finEfectivo = siguienteDiaHabil(fin)
  // Días hábiles ya consumidos DESPUÉS del plazo (el atraso).
  const vencidos = contarDiasHabiles(finEfectivo, hoy)

  if (vencidos > 0) {
    // Plazo vencido y sin marcar terminado → atrasado por X días hábiles.
    return {
      estado: 'atrasada',
      sujeto,
      etiqueta: `Atrasad${t.genero} por ${vencidos} ${pluralDiasHabiles(vencidos)}`,
      dias: vencidos,
      descripcion: `${t.S} está atrasad${t.genero} por ${vencidos} ${pluralDiasHabiles(vencidos)}: el plazo vencía el ${formatoCorto(fin)} y aún no se ha marcado como ${t.participio}.`,
      variante: 'danger',
    }
  }

  // Plazo aún vigente → en término con X días hábiles restantes.
  const restantes = contarDiasHabiles(hoy, finEfectivo)
  if (restantes === 0) {
    // O vence hoy (finEfectivo == hoy), o estamos en un día no
    // hábil inmediatamente posterior al plazo sin atraso consumido.
    const venceHoy = finEfectivo.getTime() === hoy.getTime()
    return {
      estado: 'en-termino',
      sujeto,
      etiqueta: venceHoy ? 'Vence hoy' : 'En término',
      dias: 0,
      descripcion: venceHoy
        ? `${t.S} se encuentra en término: el plazo de terminación vence hoy (${formatoCorto(fin)}).`
        : `${t.S} se encuentra en término: el plazo vencía el ${formatoCorto(fin)}, día no hábil; el atraso comenzará a contarse en el próximo día hábil.`,
      variante: 'info',
    }
  }
  return {
    estado: 'en-termino',
    sujeto,
    etiqueta: 'En término',
    dias: restantes,
    descripcion: `${t.S} se encuentra en término: ${restantes} ${pluralDiasHabiles(restantes)} restantes hasta el ${formatoCorto(finEfectivo)}.`,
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
 * El avance se mide en DÍAS HÁBILES: la barra no avanza en fines de
 * semana ni feriados. Requiere fechaInicio y fechaFin; si no, null.
 */
export function progresoCronograma(
  datos: DatosCronograma,
  hoy: Date = hoyNegocio(),
): number | null {
  if (!fechaValida(datos.fechaInicio) || !fechaValida(datos.fechaFin)) return null

  const inicio = aMedianocheUTC(datos.fechaInicio)
  const finEfectivo = siguienteDiaHabil(aMedianocheUTC(datos.fechaFin))
  const total = contarDiasHabiles(inicio, finEfectivo)
  if (total <= 0) return 1

  const referencia =
    datos.terminada && fechaValida(datos.fechaFinReal)
      ? aMedianocheUTC(datos.fechaFinReal)
      : hoy

  const transcurridos = contarDiasHabiles(inicio, referencia)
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

/** "día hábil" / "días hábiles" */
export function pluralDiasHabiles(n: number): string {
  return n === 1 ? 'día hábil' : 'días hábiles'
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
      return d && d > 0 ? `Cumplió · ${d}d háb. adelanto` : 'Cumplió'
    case 'terminada-en-plazo':
      return 'Cumplió el cronograma'
    case 'terminada-atraso':
      return `${t.participio[0].toUpperCase() + t.participio.slice(1)} · ${d ?? 0}d háb. atraso`
    case 'atrasada':
      return `Atrasad${t.genero} · ${d ?? 0}d háb.`
    case 'en-termino':
      return d === 0 ? 'Vence hoy' : `En término · ${d}d háb.`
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
