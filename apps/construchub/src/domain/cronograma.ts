// ===================================================================
// DOMINIO: Cronograma de ejecución (v1.19.0 · v1.20.0 · v1.21.0 · v1.31.0)
// ===================================================================
// Lógica pura del cronograma de ejecución. Compartida por web y
// desktop (sin dependencias de React ni de BD).
//
// v1.31.0 — PAROS TÉCNICOS: además de feriados oficiales, cada objeto
// puede registrar días de «paro técnico» (ciclones, falta de
// materiales, apagones prolongados, roturas de equipo) que JAMÁS
// consumen plazo, en cualquier modalidad — incluida la de días
// calendario. El atraso queda «honesto»: un mes detenido por falta
// de cemento no cuenta como atraso del ejecutor.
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
//   6. Sin marcar y plazo VIGENTE → EN TÉRMINO con X días
//      restantes.
//
// MODALIDAD DE CONTEO (v1.21.0): el plazo se cuenta según la
// modalidad elegida por el negocio (ver MODALIDADES_DIAS_PLAZO):
//   - 'sabados-habiles' (POR DEFECTO): solo domingos y feriados
//     oficiales de Cuba no consumen plazo — los SÁBADOS SON
//     HÁBILES;
//   - 'lunes-a-viernes': sábados, domingos y feriados no consumen
//     plazo;
//   - 'calendario': todos los días consumen plazo.
// En las modalidades que excluyen días, si la fecha de terminación
// cae en día no contable, el plazo se corre al día contable
// siguiente (convención estándar).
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

// -------------------------------------------------------------------
// MODALIDAD DE CONTEO DE DÍAS (v1.21.0)
// -------------------------------------------------------------------

/**
 * Cómo se cuentan los días de plazo:
 *   - 'sabados-habiles' — domingos y feriados no consumen plazo;
 *     los sábados SÍ (práctica habitual del sector construcción).
 *   - 'lunes-a-viernes' — sábados, domingos y feriados no consumen.
 *   - 'calendario'      — todos los días consumen plazo.
 */
export type ModalidadDiasPlazo = 'calendario' | 'sabados-habiles' | 'lunes-a-viernes'

/** Catálogo de una modalidad: etiquetas y textos para la UI. */
export interface ModalidadInfo {
  valor: ModalidadDiasPlazo
  /** Nombre corto para el selector: "Sábados hábiles". */
  etiqueta: string
  /** Una línea que explica qué días descansan. */
  descripcion: string
  /** Unidad de conteo en plural: "días hábiles" / "días calendario". */
  unidadPlural: string
  /** Sufijo compacto para badges: "d háb." / "d". */
  sufijoCompacto: string
}

/**
 * Modalidades disponibles, en el orden en que se ofrecen en la UI.
 * La primera es la preferencia por defecto del negocio.
 */
export const MODALIDADES_DIAS_PLAZO: readonly ModalidadInfo[] = [
  {
    valor: 'sabados-habiles',
    etiqueta: 'Sábados hábiles',
    descripcion: 'Los sábados consumen plazo; solo descansan domingos y feriados.',
    unidadPlural: 'días hábiles',
    sufijoCompacto: 'd háb.',
  },
  {
    valor: 'lunes-a-viernes',
    etiqueta: 'Lunes a viernes',
    descripcion: 'Sábados, domingos y feriados no consumen plazo.',
    unidadPlural: 'días hábiles',
    sufijoCompacto: 'd háb.',
  },
  {
    valor: 'calendario',
    etiqueta: 'Días calendario',
    descripcion: 'Todos los días del calendario consumen plazo, incluidos fines de semana.',
    unidadPlural: 'días calendario',
    sufijoCompacto: 'd',
  },
]

/** Modalidad por defecto del negocio (Sprint del dueño: sábados hábiles). */
export const MODALIDAD_DIAS_POR_DEFECTO: ModalidadDiasPlazo = 'sabados-habiles'

/** true si el valor es una modalidad válida (para validar query params). */
export function esModalidadDiasPlazo(valor: unknown): valor is ModalidadDiasPlazo {
  return (
    valor === 'calendario' ||
    valor === 'sabados-habiles' ||
    valor === 'lunes-a-viernes'
  )
}

/** Info del catálogo de una modalidad (fallback: la por defecto). */
export function modalidadDiasInfo(modalidad: ModalidadDiasPlazo): ModalidadInfo {
  return (
    MODALIDADES_DIAS_PLAZO.find((m) => m.valor === modalidad) ??
    MODALIDADES_DIAS_PLAZO.find((m) => m.valor === MODALIDAD_DIAS_POR_DEFECTO)! // eslint-disable-line @typescript-eslint/no-non-null-assertion
  )
}

/** Normaliza un valor desconocido a una modalidad válida. */
export function normalizarModalidad(valor: unknown): ModalidadDiasPlazo {
  return esModalidadDiasPlazo(valor) ? valor : MODALIDAD_DIAS_POR_DEFECTO
}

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
  /** Magnitud en días de la modalidad: restantes, de atraso o de adelanto (null si no aplica). */
  dias: number | null
  /** Frase completa lista para mostrar bajo el badge. */
  descripcion: string
  /** Variante de color homologada (GlowBadge). */
  variante: VarianteCronograma
  /** Modalidad con la que se calculó (v1.21.0) — la informan los informes. */
  modalidad: ModalidadDiasPlazo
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
// DÍAS CONTABLES POR MODALIDAD (v1.20.0 → v1.21.0)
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

// -------------------------------------------------------------------
// PAROS TÉCNICOS DEL OBJETO (v1.31.0)
// -------------------------------------------------------------------

/**
 * Un día (o rango de días) de PARO TÉCNICO del objeto: el día en que
 * la obra estuvo detenida por causas ajenas al ritmo del ejecutor
 * (ciclón, lluvias intensas, falta de materiales o transporte,
 * apagones prolongados, rotura de equipo, paralización contractual).
 * Los días de paro NO CONSUMEN PLAZO en ninguna modalidad — igual
 * que un feriado oficial: el atraso se cuenta sin ellos.
 */
export interface ParoTecnico {
  /** Primer día de paro, ISO "YYYY-MM-DD". */
  inicio: string
  /** Último día de paro (inclusive). Null/un vacío = solo `inicio`. */
  fin: string | null
  /** Motivo legible ("Ciclón Ian", "Falta de cemento"…). */
  motivo: string | null
}

/** "YYYY-MM-DD" de una fecha normalizada a medianoche UTC. */
export function claveDiaISO(fecha: Date): string {
  return fecha.toISOString().slice(0, 10)
}

/** Máximo de días que expande UN paro (techo de seguridad: 4 años). */
const MAX_DIAS_POR_PARO = 1461

/** Máximo de paros por objeto (techo de sanidad de la UI/API). */
export const MAX_PAROS_POR_OBJETO = 200

/**
 * Expande la lista de paros a un conjunto de días ISO "YYYY-MM-DD".
 * Cada paro aporta [inicio, fin] (o el día suelto si no trae fin).
 * Es la forma en que el motor consume los paros: un Set para
 * preguntar "¿este día es paro?" en O(1). Los rangos absurdos se
 * recortan por seguridad (MAX_DIAS_POR_PARO).
 */
export function expandirParos(paros: readonly ParoTecnico[]): ReadonlySet<string> {
  const dias = new Set<string>()
  for (const p of paros) {
    const desde = aDiaUTC(p.inicio)
    if (!desde) continue
    const hasta = p.fin ? aDiaUTC(p.fin) : desde
    if (!hasta) {
      dias.add(claveDiaISO(desde))
      continue
    }
    let cursor = new Date(Math.min(desde.getTime(), hasta.getTime()))
    const limite = new Date(Math.max(desde.getTime(), hasta.getTime()))
    let guard = 0
    while (cursor.getTime() <= limite.getTime() && guard < MAX_DIAS_POR_PARO) {
      dias.add(claveDiaISO(cursor))
      cursor = new Date(cursor.getTime() + 86400000)
      guard++
    }
  }
  return dias
}

/** ISO o Date a medianoche UTC (null si es basura). */
function aDiaUTC(fecha: string | Date | null | undefined): Date | null {
  if (fecha === null || fecha === undefined) return null
  const d = typeof fecha === 'string' ? new Date(fecha.length === 10 ? `${fecha}T00:00:00Z` : fecha) : fecha
  if (Number.isNaN(d.getTime())) return null
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

/**
 * Cuántos días de paro técnico caen dentro de [desde, hasta]
 * (ambos inclusive) — para informar "N días exentos" en la UI y los
 * informes. `paros` puede ser la lista cruda o el Set expandido.
 */
export function diasParoEnRango(
  paros: readonly ParoTecnico[] | ReadonlySet<string>,
  desde: Date,
  hasta: Date,
): number {
  const set = Array.isArray(paros) ? expandirParos(paros) : (paros as ReadonlySet<string>)
  let n = 0
  const cursor = new Date(desde.getTime())
  while (cursor.getTime() <= hasta.getTime()) {
    if (set.has(claveDiaISO(cursor))) n++
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return n
}

/** Resultado de normalizar la entrada de paros (API/UI). */
export interface ParosNormalizados {
  paros: ParoTecnico[]
  errores: string[]
}

/**
 * Valida y normaliza una lista de paros tal como llega de la UI o
 * del body de la API: fechas ISO válidas, inicio ≤ fin, motivo
 * recortado a 120 caracteres, máximo MAX_PAROS_POR_OBJETO entradas.
 * Devuelve la lista limpia (ordenada por inicio) y los errores que
 * hicieron descartar entradas — el llamador decide si los muestra.
 */
export function normalizarParosTecnicos(entrada: unknown): ParosNormalizados {
  const errores: string[] = []
  if (!Array.isArray(entrada)) return { paros: [], errores: ['La lista de paros no es un arreglo'] }
  if (entrada.length > MAX_PAROS_POR_OBJETO) {
    return { paros: [], errores: [`Máximo ${MAX_PAROS_POR_OBJETO} paros por objeto`] }
  }
  const paros: ParoTecnico[] = []
  entrada.forEach((p, i) => {
    const e = p as { inicio?: unknown; fin?: unknown; motivo?: unknown }
    const inicio = typeof e.inicio === 'string' ? aDiaUTC(e.inicio.slice(0, 10)) : null
    const fin = e.fin == null || e.fin === '' ? null : typeof e.fin === 'string' ? aDiaUTC(e.fin.slice(0, 10)) : null
    if (!inicio) {
      errores.push(`Paro ${i + 1}: falta la fecha de inicio o no es válida`)
      return
    }
    if (fin && fin.getTime() < inicio.getTime()) {
      errores.push(`Paro ${i + 1}: el fin es anterior al inicio`)
      return
    }
    paros.push({
      inicio: claveDiaISO(inicio),
      fin: fin ? claveDiaISO(fin) : null,
      motivo: typeof e.motivo === 'string' && e.motivo.trim() ? e.motivo.trim().slice(0, 120) : null,
    })
  })
  paros.sort((a, b) => (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0))
  return { paros, errores }
}

/**
 * true si la fecha consume plazo bajo la modalidad indicada:
 *   - calendario: siempre — SALVO que sea un día de paro técnico;
 *   - sabados-habiles: lunes a sábado que no sea feriado;
 *   - lunes-a-viernes: lunes a viernes que no sea feriado.
 * v1.31.0: un día registrado como PARO TÉCNICO nunca es contable,
 * en ninguna modalidad — la obra estaba parada, no ejecutando.
 */
export function esDiaHabil(
  fecha: Date,
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  paros?: ReadonlySet<string>,
): boolean {
  if (paros && paros.size > 0 && paros.has(claveDiaISO(fecha))) return false
  if (modalidad === 'calendario') return true
  const diaSemana = fecha.getUTCDay() // 0 = domingo, 6 = sábado
  if (diaSemana === 0) return false // domingo nunca es contable (salvo calendario)
  if (modalidad === 'lunes-a-viernes' && diaSemana === 6) return false
  return !esFeriadoCuba(fecha)
}

/**
 * La propia fecha si es contable; si no, el PRÓXIMO día contable
 * (salta los días que no consumen plazo según la modalidad, y los
 * días de paro técnico v1.31.0). Un plazo que vence en día no
 * contable se corre al día siguiente que sí lo sea.
 */
export function siguienteDiaHabil(
  fecha: Date,
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  paros?: ReadonlySet<string>,
): Date {
  const d = new Date(fecha.getTime())
  while (!esDiaHabil(d, modalidad, paros)) {
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return d
}

/**
 * Días contables del intervalo (desde, hasta] bajo la modalidad:
 * cuenta los días ESTRICTAMENTE posteriores a "desde", hasta
 * "hasta" inclusive ("hasta" solo cuenta si es contable).
 * Devuelve 0 si "hasta" <= "desde". Los días no contables no suman.
 * v1.31.0: los días de PARO TÉCNICO no suman en ninguna modalidad;
 * con paros registrados el conteo usa el recorrido día a día
 * también en la modalidad calendario.
 */
export function contarDiasHabiles(
  desde: Date,
  hasta: Date,
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  paros?: ReadonlySet<string>,
): number {
  if (hasta.getTime() <= desde.getTime()) return 0
  if (modalidad === 'calendario' && (!paros || paros.size === 0)) {
    // Inclusive del final, exclusive del inicio: (desde, hasta].
    return Math.round((hasta.getTime() - desde.getTime()) / 86400000)
  }
  let dias = 0
  const cursor = new Date(desde.getTime())
  while (cursor.getTime() < hasta.getTime()) {
    cursor.setUTCDate(cursor.getUTCDate() + 1)
    if (esDiaHabil(cursor, modalidad, paros)) dias++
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
 * reglas del dueño (ver cabecera del archivo), contando los plazos
 * en la MODALIDAD indicada (v1.21.0; por defecto, sábados hábiles).
 * v1.31.0: `paros` (días de paro técnico del objeto, expandidos con
 * expandirParos) no consumen plazo en ninguna modalidad — el atraso
 * se cuenta SIN ellos (atraso honesto) y la descripción lo aclara.
 * Función pura: misma entrada, misma salida (salvo el paso del
 * tiempo en `hoy`).
 */
export function calcularEstadoCronograma(
  datos: DatosCronograma,
  hoy: Date = hoyNegocio(),
  sujeto: SujetoCronograma = 'obra',
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  paros?: ReadonlySet<string>,
): InfoCronograma {
  const t = textosSujeto(sujeto)
  const unidad = (n: number) => pluralDiasHabiles(n, modalidad)
  // Sufijo de atraso honesto: solo si hay paros y el conteo los
  // excluye de verdad (no es una nota decorativa).
  const notaParos =
    paros && paros.size > 0
      ? ' No consumen plazo los días de paro técnico registrados en el objeto.'
      : ''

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
        modalidad,
      }
    }

    // Plazo EFECTIVO: si la fecha de terminación cae en día no
    // contable (fin de semana, feriado o PARO TÉCNICO según la
    // modalidad), el plazo se corre al día contable siguiente —
    // los días no contables no consumen plazo.
    const fin = aMedianocheUTC(fechaFin)
    const finEfectivo = siguienteDiaHabil(fin, modalidad, paros)

    if (real.getTime() < finEfectivo.getTime()) {
      // Terminó ANTES del plazo efectivo → cumplió, con adelanto.
      const adelanto = contarDiasHabiles(real, finEfectivo, modalidad, paros)
      return {
        estado: 'terminada-adelanto',
        sujeto,
        etiqueta: 'Cumplió el cronograma',
        dias: adelanto,
        descripcion: `${t.S} cumplió el cronograma: terminó ${adelanto} ${unidad(adelanto)} antes del plazo (${t.participio} el ${formatoCorto(real)}).`,
        variante: 'success',
        modalidad,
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
        modalidad,
      }
    }
    // Terminó LUEGO del plazo efectivo → atraso en días de la modalidad.
    const atraso = contarDiasHabiles(finEfectivo, real, modalidad, paros)
    if (atraso === 0) {
      // Terminó en un día no contable inmediatamente posterior al
      // plazo sin consumir ningún día contable → se considera en plazo.
      return {
        estado: 'terminada-en-plazo',
        sujeto,
        etiqueta: 'Cumplió el cronograma',
        dias: 0,
        descripcion: `${t.S} cumplió el cronograma: se registró como ${t.participio} el ${formatoCorto(real)}, dentro del plazo.`,
        variante: 'success',
        modalidad,
      }
    }
    return {
      estado: 'terminada-atraso',
      sujeto,
      etiqueta: `${t.participio[0].toUpperCase() + t.participio.slice(1)} con ${atraso} ${unidad(atraso)} de atraso`,
      dias: atraso,
      descripcion: `${t.S} se terminó con ${atraso} ${unidad(atraso)} de atraso: el plazo vencía el ${formatoCorto(fin)} y se registró como ${t.participio} el ${formatoCorto(real)}.${notaParos}`,
      variante: 'warning',
      modalidad,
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
      modalidad,
    }
  }

  // --- Caso 3: no terminado → vigencia del plazo ---
  const fin = aMedianocheUTC(fechaFin)
  const finEfectivo = siguienteDiaHabil(fin, modalidad, paros)
  // Días contables ya consumidos DESPUÉS del plazo (el atraso).
  const vencidos = contarDiasHabiles(finEfectivo, hoy, modalidad, paros)

  if (vencidos > 0) {
    // Plazo vencido y sin marcar terminado → atrasado por X días.
    return {
      estado: 'atrasada',
      sujeto,
      etiqueta: `Atrasad${t.genero} por ${vencidos} ${unidad(vencidos)}`,
      dias: vencidos,
      descripcion: `${t.S} está atrasad${t.genero} por ${vencidos} ${unidad(vencidos)}: el plazo vencía el ${formatoCorto(fin)} y aún no se ha marcado como ${t.participio}.${notaParos}`,
      variante: 'danger',
      modalidad,
    }
  }

  // Plazo aún vigente → en término con X días restantes.
  const restantes = contarDiasHabiles(hoy, finEfectivo, modalidad, paros)
  if (restantes === 0) {
    // O vence hoy (finEfectivo == hoy), o estamos en un día no
    // contable inmediatamente posterior al plazo sin atraso consumido.
    const venceHoy = finEfectivo.getTime() === hoy.getTime()
    return {
      estado: 'en-termino',
      sujeto,
      etiqueta: venceHoy ? 'Vence hoy' : 'En término',
      dias: 0,
      descripcion: venceHoy
        ? `${t.S} se encuentra en término: el plazo de terminación vence hoy (${formatoCorto(fin)}).`
        : `${t.S} se encuentra en término: el plazo vencía el ${formatoCorto(fin)}, día no contable; el atraso comenzará a contarse en el próximo día hábil.`,
      variante: 'info',
      modalidad,
    }
  }
  return {
    estado: 'en-termino',
    sujeto,
    etiqueta: 'En término',
    dias: restantes,
    descripcion: `${t.S} se encuentra en término: ${restantes} ${unidad(restantes)} restantes hasta el ${formatoCorto(finEfectivo)}.`,
    variante: 'info',
    modalidad,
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
 * La consolidación es independiente de la modalidad: las fechas son
 * las mismas; la modalidad solo afecta al CONTEO.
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
 * El avance se mide en días CONTABLES de la modalidad: la barra no
 * avanza en los días que no consumen plazo (paros técnicos v1.31.0
 * incluidos). Requiere fechaInicio y fechaFin; si no, null.
 */
export function progresoCronograma(
  datos: DatosCronograma,
  hoy: Date = hoyNegocio(),
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  paros?: ReadonlySet<string>,
): number | null {
  if (!fechaValida(datos.fechaInicio) || !fechaValida(datos.fechaFin)) return null

  const inicio = aMedianocheUTC(datos.fechaInicio)
  const finEfectivo = siguienteDiaHabil(aMedianocheUTC(datos.fechaFin), modalidad, paros)
  const total = contarDiasHabiles(inicio, finEfectivo, modalidad, paros)
  if (total <= 0) return 1

  const referencia =
    datos.terminada && fechaValida(datos.fechaFinReal)
      ? aMedianocheUTC(datos.fechaFinReal)
      : hoy

  const transcurridos = contarDiasHabiles(inicio, referencia, modalidad, paros)
  return Math.min(1, Math.max(0, transcurridos / total))
}

// -------------------------------------------------------------------
// Duración → fecha de terminación (v1.23.0)
// -------------------------------------------------------------------

/**
 * Fecha de terminación resultante de una DURACIÓN en días contables
 * (v1.23.0): parte de la fecha de inicio y avanza exactamente `dias`
 * días que consumen plazo según la modalidad (en 'calendario' es un
 * simple sumar; en las hábiles salta domingos/feriados/no contables;
 * v1.31.0 salta también los días de PARO TÉCNICO).
 *
 * Semántica inversa de contarDiasHabiles():
 *   calcularFechaFinDesdeDuracion(inicio, N, m) es la fecha F tal que
 *   contarDiasHabiles(inicio, F, m) === N — el plazo dura N días
 * contables EMPEZANDO A CONSUMIR el día siguiente al inicio.
 *
 * `dias` se acota a [1, 10000]: una duración de 0 días no es un plazo.
 */
export function calcularFechaFinDesdeDuracion(
  inicio: Date,
  dias: number,
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  paros?: ReadonlySet<string>,
): Date {
  const objetivo = Math.max(1, Math.min(10000, Math.floor(dias)))
  const d = new Date(inicio.getTime())
  let restantes = objetivo
  while (restantes > 0) {
    d.setUTCDate(d.getUTCDate() + 1)
    if (esDiaHabil(d, modalidad, paros)) restantes--
  }
  return d
}

/**
 * Duración (días contables) entre dos fechas ISO — conveniencia para
 * la UI que trabaja con "YYYY-MM-DD". Inversa de la anterior.
 */
export function diasDuracionPlazo(
  inicioISO: string,
  finISO: string,
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  paros?: ReadonlySet<string>,
): number {
  const desde = aMedianocheUTC(inicioISO)
  const hasta = aMedianocheUTC(finISO)
  return contarDiasHabiles(desde, hasta, modalidad, paros)
}

// -------------------------------------------------------------------
// Estadísticas del cronograma (v1.23.0)
// -------------------------------------------------------------------

/** Paquete de estadísticas del plazo para la UI y los informes. */
export interface EstadisticasCronograma {
  /** Días contables del plazo completo — el "plan: 100%". */
  diasTotales: number
  /** Días contables consumidos a hoy (o hasta la terminación real). */
  diasTranscurridos: number
  /** Días contables no consumidos del plazo (0 si venció o terminó). */
  diasRestantes: number
  /** Fracción del plazo transcurrido [0..1] (coincide con progresoCronograma). */
  progreso: number
}

/**
 * Estadísticas del cronograma de un objeto/obra (v1.23.0): días
 * totales del plazo (plan), días transcurridos (real) y restantes,
 * contados en la modalidad indicada — sin los días de PARO TÉCNICO
 * (v1.31.0). Requiere fechaInicio y fechaFin; sin plazo devuelve
 * null.
 *
 *   - En curso: transcurridos = inicio → hoy (acotado al plazo).
 *   - Terminado: transcurridos = inicio → fecha real de terminación
 *     (acotado al plazo; el atraso lo informa calcularEstadoCronograma).
 */
export function estadisticasCronograma(
  datos: DatosCronograma,
  hoy: Date = hoyNegocio(),
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  paros?: ReadonlySet<string>,
): EstadisticasCronograma | null {
  if (!fechaValida(datos.fechaInicio) || !fechaValida(datos.fechaFin)) return null

  const inicio = aMedianocheUTC(datos.fechaInicio)
  const finEfectivo = siguienteDiaHabil(aMedianocheUTC(datos.fechaFin), modalidad, paros)
  const total = contarDiasHabiles(inicio, finEfectivo, modalidad, paros)
  if (total <= 0) {
    return { diasTotales: 0, diasTranscurridos: 0, diasRestantes: 0, progreso: 1 }
  }

  const referencia =
    datos.terminada && fechaValida(datos.fechaFinReal)
      ? aMedianocheUTC(datos.fechaFinReal)
      : hoy

  const transcurridos = Math.min(total, contarDiasHabiles(inicio, referencia, modalidad, paros))
  return {
    diasTotales: total,
    diasTranscurridos: transcurridos,
    diasRestantes: Math.max(0, total - transcurridos),
    progreso: transcurridos / total,
  }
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

/**
 * "día hábil" / "días hábiles" según la modalidad (en calendario,
 * "día" / "días calendario" — el conteo incluye todos los días).
 */
export function pluralDiasHabiles(
  n: number,
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
): string {
  if (modalidad === 'calendario') return n === 1 ? 'día calendario' : 'días calendario'
  return n === 1 ? 'día hábil' : 'días hábiles'
}

/**
 * Etiqueta compacta para badges y columnas de tabla:
 * "En término · 45d háb.", "Atrasada · 12d", "Terminada · 5d atraso"...
 * El género de "Atrasada/Terminada" lo decide el sujeto del info y
 * el sufijo de días, la modalidad con la que se calculó.
 */
export function etiquetaCompacta(info: InfoCronograma): string {
  const t = textosSujeto(info.sujeto)
  const sufijo = modalidadDiasInfo(info.modalidad).sufijoCompacto
  const d = info.dias
  switch (info.estado) {
    case 'sin-cronograma':
      return 'Sin plazo'
    case 'terminada-adelanto':
      return d && d > 0 ? `Cumplió · ${d}${sufijo === 'd' ? 'd' : ' ' + sufijo} adelanto` : 'Cumplió'
    case 'terminada-en-plazo':
      return 'Cumplió el cronograma'
    case 'terminada-atraso':
      return `${t.participio[0].toUpperCase() + t.participio.slice(1)} · ${d ?? 0}${sufijo === 'd' ? 'd' : ' ' + sufijo} atraso`
    case 'atrasada':
      return `Atrasad${t.genero} · ${d ?? 0}${sufijo === 'd' ? 'd' : ' ' + sufijo}`
    case 'en-termino':
      return d === 0 ? 'Vence hoy' : `En término · ${d}${sufijo === 'd' ? 'd' : ' ' + sufijo}`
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
