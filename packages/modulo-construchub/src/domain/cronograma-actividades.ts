// ===================================================================
// DOMINIO: Cronograma de Actividades Constructivas (v1.28.0 · v1.31.0)
// ===================================================================
// Lógica pura del cronograma desglosado en ACTIVIDADES por objeto de
// obra. Compartida por web y desktop (sin React ni BD). Extiende —
// sin tocar — el dominio del plazo por objeto (cronograma.ts).
//
// v1.31.0 — PAROS TÉCNICOS Y LÍNEA BASE:
//   - Todas las funciones que cuentan días aceptan un Set de días
//     de paro técnico (expandirParos de cronograma.ts): esos días no
//     consumen plazo, no mueven el CPM, no reparten peso en la curva.
//   - compararLineaBase(): desglosa el plan ACTUAL contra la línea
//     base congelada del objeto (fechas corridas, nuevas, eliminadas)
//     — distingue «el plan cambió» de «la obra se atrasó».
//
// CUATRO VISTAS SOBRE LOS MISMOS DATOS:
//   1. Gantt — barras, hitos (rombos), dependencias, línea de hoy.
//   2. Físico-financiero mensual — plan/real físico (%) contra plan
//      financiero (CUP) y certificaciones del período.
//   3. Curva S — PV/EV/AC acumulados + SPI/CPI (EVM).
//   4. Red CPM — forward/backward pass, holguras y ruta crítica.
//
// PRINCIPIOS:
//   - Aquí SOLO se calcula: la BD guarda el plan y el real, nunca
//     resultados derivados (holguras, atrasos, SPI…).
//   - Todas las duraciones/lags son DÍAS CONTABLES de la modalidad
//     del negocio (sábados hábiles por defecto) — igual que el
//     plazo por objeto. Feriados cubanos incluidos.
//   - Las fechas se normalizan a medianoche UTC (misma convención
//     que cronograma.ts) y "hoy" vive en America/Havana.
//
// GRAMÁTICA DE DEPENDENCIAS (estándar CPM):
//   FS fin→comienzo: la sucesora empieza lag días tras el FIN de
//      la predecesora (la más común: "cuando acabe X empiezo Y").
//   SS inicio→inicio: la sucesora empieza lag días tras el INICIO
//      de la predecesora (solape de tareas largas).
//   FF fin→fin: la sucesora TERMINA lag días tras el FIN de la
//      predecesora ("ambas terminan juntas con desfase").
//   SF comienzo→fin: la sucesora termina lag días tras el INICIO
//      de la predecesora (rara; se incluye por completitud).
//   lag negativo = adelanto (solape). 0 = enlace directo.
//
// RESTRICCIONES DE FECHA: si una actividad tiene fechaInicio
// explícita, su ES (inicio más temprano) no puede ser anterior; si
// tiene fechaFin explícita, su LF (fin más tardío) no puede ser
// posterior. Si la red viola una restricción, la holgura sale
// NEGATIVA y la actividad es crítica — el plan "no cabe" y hay que
// reorganizar.
// ===================================================================

import {
  type ModalidadDiasPlazo,
  MODALIDAD_DIAS_POR_DEFECTO,
  contarDiasHabiles,
  calcularFechaFinDesdeDuracion,
  esDiaHabil,
  hoyNegocio,
} from './cronograma'

// -------------------------------------------------------------------
// TIPOS DE VISTA (el "modo de cronograma a mostrar")
// -------------------------------------------------------------------

/** Las cuatro vistas del panel de cronograma de actividades. */
export type TipoVistaCronograma =
  | 'gantt'
  | 'fisico-financiero'
  | 'curva-s'
  | 'red-cpm'

/** Catálogo de una vista: etiquetas y textos para la UI. */
export interface VistaCronogramaInfo {
  valor: TipoVistaCronograma
  /** Nombre corto para el selector: "Gantt". */
  etiqueta: string
  /** Una línea que explica qué muestra la vista. */
  descripcion: string
}

/** Vistas disponibles, en el orden en que se ofrecen en la UI. */
export const VISTAS_CRONOGRAMA: readonly VistaCronogramaInfo[] = [
  {
    valor: 'gantt',
    etiqueta: 'Gantt',
    descripcion:
      'Barras de tiempo por actividad con hitos, dependencias, avance y línea de hoy.',
  },
  {
    valor: 'fisico-financiero',
    etiqueta: 'Físico-financiero',
    descripcion:
      'Por mes: plan/real físico (%) contra plan financiero y certificaciones (CUP).',
  },
  {
    valor: 'curva-s',
    etiqueta: 'Curva S',
    descripcion:
      'Acumulado planificado vs ejecutado, con SPI/CPI y certificado acumulado.',
  },
  {
    valor: 'red-cpm',
    etiqueta: 'Red CPM',
    descripcion:
      'Cálculo de la ruta crítica: inicios/fin más temprano y más tardío, holguras.',
  },
]

/** Vista preferida por defecto del negocio. */
export const VISTA_CRONOGRAMA_POR_DEFECTO: TipoVistaCronograma = 'gantt'

/** true si el valor es una vista válida (validar localStorage/queries). */
export function esVistaCronograma(valor: unknown): valor is TipoVistaCronograma {
  return (
    valor === 'gantt' ||
    valor === 'fisico-financiero' ||
    valor === 'curva-s' ||
    valor === 'red-cpm'
  )
}

/** Info del catálogo de una vista (fallback: la por defecto). */
export function vistaCronogramaInfo(valor: TipoVistaCronograma): VistaCronogramaInfo {
  return (
    VISTAS_CRONOGRAMA.find((v) => v.valor === valor) ??
    VISTAS_CRONOGRAMA.find((v) => v.valor === VISTA_CRONOGRAMA_POR_DEFECTO)!  
  )
}

// -------------------------------------------------------------------
// GRANULARIDAD DEL FILTRO TEMPORAL (días / semanas / meses)
// -------------------------------------------------------------------

/** Unidad de agregación de los filtros del panel. */
export type GranularidadFiltro = 'dia' | 'semana' | 'mes'

export const GRANULARIDADES_FILTRO: readonly {
  valor: GranularidadFiltro
  etiqueta: string
}[] = [
  { valor: 'dia', etiqueta: 'Días' },
  { valor: 'semana', etiqueta: 'Semanas' },
  { valor: 'mes', etiqueta: 'Meses' },
]

export function esGranularidadFiltro(valor: unknown): valor is GranularidadFiltro {
  return valor === 'dia' || valor === 'semana' || valor === 'mes'
}

/** Días contables que aproximan una semana bajo la modalidad. */
export function diasPorSemana(modalidad: ModalidadDiasPlazo): number {
  switch (modalidad) {
    case 'calendario':
      return 7
    case 'lunes-a-viernes':
      return 5
    default:
      return 6 // sábados-habiles: lunes a sábado
  }
}

// -------------------------------------------------------------------
// DATOS PLANOS DE ACTIVIDADES Y DEPENDENCIAS
// -------------------------------------------------------------------

/** Gramática de vínculos (espejo del enum Prisma, en corto). */
export type TipoRelacion = 'FS' | 'SS' | 'FF' | 'SF'

/** Etiqueta legible de cada tipo de vínculo. */
export const TIPOS_RELACION: readonly {
  valor: TipoRelacion
  etiqueta: string
  descripcion: string
}[] = [
  { valor: 'FS', etiqueta: 'Fin → Comienzo', descripcion: 'Empieza cuando termine la anterior' },
  { valor: 'SS', etiqueta: 'Inicio → Inicio', descripcion: 'Empieza junto a la anterior' },
  { valor: 'FF', etiqueta: 'Fin → Fin', descripcion: 'Termina cuando termine la anterior' },
  { valor: 'SF', etiqueta: 'Comienzo → Fin', descripcion: 'Termina cuando empiece la anterior' },
]

export function esTipoRelacion(valor: unknown): valor is TipoRelacion {
  return valor === 'FS' || valor === 'SS' || valor === 'FF' || valor === 'SF'
}

/** Mapa Prisma → corto (FIN_COMIENZO → FS). */
export const RELACION_DESDE_PRISMA: Readonly<Record<string, TipoRelacion>> = {
  FIN_COMIENZO: 'FS',
  INICIO_INICIO: 'SS',
  FIN_FIN: 'FF',
  COMIENZO_FIN: 'SF',
}

/** Mapa corto → Prisma (FS → FIN_COMIENZO). */
export const RELACION_HACIA_PRISMA: Readonly<Record<TipoRelacion, string>> = {
  FS: 'FIN_COMIENZO',
  SS: 'INICIO_INICIO',
  FF: 'FIN_FIN',
  SF: 'COMIENZO_FIN',
}

/** Actividad constructiva tal como llega de la API / formularios. */
export interface DatosActividad {
  id: string
  orden: number
  codigo?: string | null
  nombre: string
  descripcion?: string | null
  /** Inicio planificado; null = lo programa la red. */
  fechaInicio: string | Date | null
  /** Fin planificado; si viene, define la duración del plan. */
  fechaFin: string | Date | null
  /** Duración en días contables (usada si no hay fechaFin). */
  duracionDias: number | null
  esHito: boolean
  /** Avance físico real 0–100 %. */
  progreso: number
  fechaInicioReal: string | Date | null
  fechaFinReal: string | Date | null
  terminada: boolean
  costoPlanificado: number | null
  costoEjecutado: number | null
  responsable?: string | null
  // v1.41.0: sello «Última edición» (nombre + momento; null si nunca
  // se estampó — la UI cae al fallback del creador). Opcionales para
  // no romper los mocks/DTOs antiguos.
  nombreUltimaEdicion?: string | null
  ultimaEdicionEn?: string | null
  // v1.41.0: fallback de filas legadas — quien registró la actividad
  // y su última actualización (nombre + ISO).
  nombreResponsable?: string | null
  updatedAt?: string | null
}

/** Dependencia tal como llega de la API / formularios. */
export interface DatosDependencia {
  id: string
  predecesoraId: string
  sucesoraId: string
  tipo: TipoRelacion
  lagDias: number
}

/** Certificación del período (para el vínculo financiero). */
export interface CertificacionPeriodo {
  fecha: string | Date
  valor: number
}

// -------------------------------------------------------------------
// Utilidades de fechas (medianoche UTC, igual que cronograma.ts)
// -------------------------------------------------------------------

/** ISO o Date → medianoche UTC de su fecha de calendario. */
export function aFechaDia(fecha: string | Date | null | undefined): Date | null {
  if (fecha === null || fecha === undefined) return null
  const d = typeof fecha === 'string' ? new Date(fecha) : fecha
  if (Number.isNaN(d.getTime())) return null
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

function maxFecha(a: Date | null, b: Date | null): Date | null {
  if (!a) return b
  if (!b) return a
  return a.getTime() >= b.getTime() ? a : b
}

function minFecha(a: Date | null, b: Date | null): Date | null {
  if (!a) return b
  if (!b) return a
  return a.getTime() <= b.getTime() ? a : b
}

/**
 * Avanza/retrocede N días CONTABLES desde una fecha (lag y desfases).
 * N=0 devuelve la propia fecha; N>0 cuenta días que consumen plazo;
 * N<0 retrocede sobre días contables (los no contables se saltan).
 * v1.31.0: los días de PARO TÉCNICO tampoco se cuentan.
 */
export function sumarDiasContables(
  fecha: Date,
  n: number,
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  paros?: ReadonlySet<string>,
): Date {
  if (n === 0) return new Date(fecha.getTime())
  if (n > 0) return calcularFechaFinDesdeDuracion(fecha, n, modalidad, paros)
  const d = new Date(fecha.getTime())
  let restantes = -n
  while (restantes > 0) {
    d.setUTCDate(d.getUTCDate() - 1)
    if (esDiaHabil(d, modalidad, paros)) restantes--
  }
  return d
}

/**
 * Retrocede N días contables: LS = fin − (duración − 1). N=0 → la
 * propia fecha; N<0 delega en sumar (avanza). El resultado es la
 * fecha F tal que avanzar N contables desde F llega a `fin`.
 */
export function restarDiasContables(
  fin: Date,
  n: number,
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  paros?: ReadonlySet<string>,
): Date {
  if (n === 0) return new Date(fin.getTime())
  if (n < 0) return sumarDiasContables(fin, -n, modalidad, paros)
  const d = new Date(fin.getTime())
  let restantes = n
  while (restantes > 0) {
    d.setUTCDate(d.getUTCDate() - 1)
    if (esDiaHabil(d, modalidad, paros)) restantes--
  }
  return d
}

/** Días contables entre dos fechas (0 si fin ≤ inicio). */
export function diasContablesEntre(
  inicio: Date,
  fin: Date,
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  paros?: ReadonlySet<string>,
): number {
  return contarDiasHabiles(inicio, fin, modalidad, paros)
}

// -------------------------------------------------------------------
// SEMÁNTICA INCLUSIVA DE LAS BARRAS (distinta del plazo por objeto)
// -------------------------------------------------------------------

/**
 * Itera los días CONTABLES del intervalo [inicio, fin] INCLUSIVO
 * (ambos extremos). Los días no contables se saltan (incluidos los
 * días de PARO TÉCNICO v1.31.0). Uso interno de la distribución de
 * pesos de la curva S y el físico-financiero.
 */
function* iterarDiasContables(
  inicio: Date,
  fin: Date,
  modalidad: ModalidadDiasPlazo,
  paros?: ReadonlySet<string>,
): Generator<Date> {
  const c = new Date(inicio.getTime())
  while (c.getTime() <= fin.getTime()) {
    if (esDiaHabil(c, modalidad, paros)) yield new Date(c.getTime())
    c.setUTCDate(c.getUTCDate() + 1)
  }
}

/**
 * Número de días contables del intervalo [inicio, fin] INCLUSIVO.
 * La barra de una actividad OCUPA esos días: si inicio=5 y fin=9
 * (todos contables) la duración son 5 días, no 4.
 */
export function diasContablesInclusivos(
  inicio: Date,
  fin: Date,
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  paros?: ReadonlySet<string>,
): number {
  if (fin.getTime() < inicio.getTime()) return 0
  let n = 0
  for (const _ of iterarDiasContables(inicio, fin, modalidad, paros)) n++
  return n
}

// -------------------------------------------------------------------
// PLAN EFECTIVO DE UNA ACTIVIDAD
// -------------------------------------------------------------------

/**
 * Duración contable del PLAN de una actividad (INCLUSIVA):
 *   - Hito: 0 (es un punto en el tiempo).
 *   - Con fechaInicio y fechaFin: días contables de [inicio, fin].
 *   - Sin fechas: duracionDias (mínimo 1).
 *   - Sin nada: 1 (actividad sin plan concreto).
 * v1.31.0: los días de PARO TÉCNICO no cuentan (la obra estaba
 * parada, la barra no los ocupa).
 */
export function duracionPlan(
  a: DatosActividad,
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  paros?: ReadonlySet<string>,
): number {
  if (a.esHito) return 0
  const inicio = aFechaDia(a.fechaInicio)
  const fin = aFechaDia(a.fechaFin)
  if (inicio && fin && fin.getTime() >= inicio.getTime()) {
    return Math.max(1, diasContablesInclusivos(inicio, fin, modalidad, paros))
  }
  if (a.duracionDias && a.duracionDias > 0) return Math.round(a.duracionDias)
  return 1
}

/**
 * true si la actividad tiene ALGÚN dato de plan (fecha, duración o
 * hito) — las que no, quedan fuera de la red y del Gantt.
 */
export function tienePlan(a: DatosActividad): boolean {
  return (
    a.esHito ||
    a.fechaInicio !== null ||
    a.fechaFin !== null ||
    (a.duracionDias !== null && a.duracionDias > 0)
  )
}

// -------------------------------------------------------------------
// VÍNCULO TOTAL CON EL CRONOGRAMA DE EJECUCIÓN DEL OBJETO (v1.28.2)
// -------------------------------------------------------------------

/**
 * Plazo del objeto según su cronograma de ejecución (v1.19.0):
 * fechaInicio / fechaFin registradas en el detalle del objeto.
 */
export interface PlazoObjeto {
  inicio: string | Date | null
  fin: string | Date | null
}

/** Resultado de validar las fechas de una actividad contra el plazo. */
export interface ValidacionPlazo {
  ok: boolean
  /** Mensajes legibles (vacío si ok). */
  errores: string[]
  /** "05/01/2026 → 20/12/2026" (null si el objeto no tiene plazo). */
  rangoTexto: string | null
}

/** "5/1/2026" desde Date/ISO/null (para mensajes). */
function diaTexto(f: Date): string {
  return `${f.getUTCDate()}/${f.getUTCMonth() + 1}/${f.getUTCFullYear()}`
}

/**
 * VÍNCULO AL 100 % con el cronograma de ejecución del objeto:
 * TODA fecha de la actividad —plan (inicio/fin) y real (inicio/fin)—
 * debe caer DENTRO del plazo [inicio, fin] del objeto. No puede
 * existir una fecha de actividad distinta a esa ventana: una
 * actividad fuera del plazo se rechaza con el motivo exacto.
 *
 *   - Objeto sin plazo definido → sin restricción (ok) y rangoTexto
 *     null, para que la UI invite a fijar el cronograma de ejecución.
 *   - La comparación es por día de calendario (medianoche UTC).
 */
export function validarActividadEnPlazo(
  fechas: {
    fechaInicio?: string | Date | null
    fechaFin?: string | Date | null
    fechaInicioReal?: string | Date | null
    fechaFinReal?: string | Date | null
  },
  plazo: PlazoObjeto,
): ValidacionPlazo {
  const desde = aFechaDia(plazo.inicio)
  const hasta = aFechaDia(plazo.fin)
  if (!desde || !hasta) return { ok: true, errores: [], rangoTexto: null }
  const rangoTexto = `${diaTexto(desde)} → ${diaTexto(hasta)}`

  const errores: string[] = []
  const campos: [string, Date | null][] = [
    ['inicio planificado', aFechaDia(fechas.fechaInicio)],
    ['fin planificado', aFechaDia(fechas.fechaFin)],
    ['inicio real', aFechaDia(fechas.fechaInicioReal)],
    ['fin real', aFechaDia(fechas.fechaFinReal)],
  ]
  for (const [etiqueta, fecha] of campos) {
    if (!fecha) continue
    if (fecha.getTime() < desde.getTime()) {
      errores.push(
        `La fecha de ${etiqueta} (${diaTexto(fecha)}) es ANTERIOR al inicio del plazo del objeto (${diaTexto(desde)}).`,
      )
    }
    if (fecha.getTime() > hasta.getTime()) {
      errores.push(
        `La fecha de ${etiqueta} (${diaTexto(fecha)}) es POSTERIOR al fin del plazo del objeto (${diaTexto(hasta)}).`,
      )
    }
  }
  return { ok: errores.length === 0, errores, rangoTexto }
}

// -------------------------------------------------------------------
// EXTENSIÓN DEL PLAZO DESDE EL CRONOGRAMA DE ACTIVIDADES (v1.29.0)
// -------------------------------------------------------------------
// El vínculo al 100 % (v1.28.2) mantiene TODAS las fechas de las
// actividades dentro del plazo del objeto. Cuando un cronograma
// LEGÍTIMAMENTE necesita ir más lejos (importación de un cronograma
// ya elaborado más largo, una actividad real que se alargó…), en
// vez de descartar datos se ofrece ACTUALIZAR el plazo del propio
// objeto desde aquí: calcularExtensionPlazo() propone la ventana
// MÍNIMA que ensancha [inicio, fin] para cubrir todas las fechas.
// El servidor la aplica ANTES de validar, en la misma operación.

/** Cualquier objeto con las cuatro fechas de una actividad. */
export interface FechasActividadLike {
  fechaInicio?: string | Date | null
  fechaFin?: string | Date | null
  fechaInicioReal?: string | Date | null
  fechaFinReal?: string | Date | null
}

/** Propuesta de ampliación del plazo del objeto. */
export interface PropuestaExtensionPlazo {
  /** Plazo actual del objeto. */
  inicioActual: Date
  finActual: Date
  /** Plazo ampliado: SOLO ensancha (nunca estrecha) para cubrir
   *  todas las fechas recibidas. */
  nuevoInicio: Date
  nuevoFin: Date
  /** Hay fechas anteriores al inicio del plazo (se adelanta). */
  ampliaInicio: boolean
  /** Hay fechas posteriores al fin del plazo (se pospone). */
  ampliaFin: boolean
  /** Rango actual legible: "5/1/2026 → 20/12/2026". */
  rangoActual: string
  /** Rango propuesto legible. */
  rangoPropuesto: string
}

/**
 * Calcula la EXTENSIÓN del plazo del objeto necesaria para cubrir
 * TODAS las fechas (plan y real) de las actividades/filas dadas.
 *
 *   - null si no hace falta extender: objeto sin plazo definido
 *     (no hay restricción que relajar), sin fechas que mirar, o
 *     todas ya dentro del plazo.
 *   - La propuesta SOLO ENSANCHA: el nuevo inicio es el mínimo
 *     entre el inicio actual y la fecha más temprana; el nuevo fin
 *     el máximo entre el fin actual y la más tardía. Jamás devuelve
 *     un plazo más corto que el vigente.
 */
export function calcularExtensionPlazo(
  fechas: readonly FechasActividadLike[],
  plazo: PlazoObjeto,
): PropuestaExtensionPlazo | null {
  const desde = aFechaDia(plazo.inicio)
  const hasta = aFechaDia(plazo.fin)
  // Sin plazo definido no hay vínculo: nada que extender.
  if (!desde || !hasta) return null

  let min: Date | null = null
  let max: Date | null = null
  for (const f of fechas) {
    for (const campo of [f.fechaInicio, f.fechaFin, f.fechaInicioReal, f.fechaFinReal]) {
      const d = aFechaDia(campo)
      if (!d) continue
      if (min === null || d.getTime() < min.getTime()) min = d
      if (max === null || d.getTime() > max.getTime()) max = d
    }
  }
  if (min === null || max === null) return null

  const ampliaInicio = min.getTime() < desde.getTime()
  const ampliaFin = max.getTime() > hasta.getTime()
  // Todo dentro del plazo: no hay nada que proponer.
  if (!ampliaInicio && !ampliaFin) return null

  // Ensanchar sin estrechar nunca.
  const nuevoInicio = ampliaInicio ? min : desde
  const nuevoFin = ampliaFin ? max : hasta
  return {
    inicioActual: desde,
    finActual: hasta,
    nuevoInicio,
    nuevoFin,
    ampliaInicio,
    ampliaFin,
    rangoActual: `${diaTexto(desde)} → ${diaTexto(hasta)}`,
    rangoPropuesto: `${diaTexto(nuevoInicio)} → ${diaTexto(nuevoFin)}`,
  }
}

// -------------------------------------------------------------------
// RED CPM (forward + backward pass)
// -------------------------------------------------------------------

/** Resultado del cálculo CPM para una actividad. */
export interface NodoCPM {
  actividadId: string
  /** Inicio más temprano (Early Start). Null si no tiene plan. */
  es: Date | null
  /** Fin más temprano (Early Finish) = ES + duración contable. */
  ef: Date | null
  /** Inicio más tardío (Late Start) sin retrasar el proyecto. */
  ls: Date | null
  /** Fin más tardío (Late Finish). */
  lf: Date | null
  /** Holgura total en días contables (LF − EF); negativa = conflicto. */
  holguraTotal: number | null
  /** true si holgura ≤ 0 (la ruta crítica). */
  critica: boolean
  /** Duración contable del plan. */
  duracion: number
}

/** Red completa del objeto de obra. */
export interface RedCPM {
  /** Nodos por id de actividad. */
  nodos: Record<string, NodoCPM>
  /** Ids en orden topológico (para pintar la red sin ciclos). */
  ordenTopologico: string[]
  /** Ids de la ruta crítica, en orden topológico. */
  rutaCritica: string[]
  inicioProyecto: Date | null
  finProyecto: Date | null
  /** Duración total del proyecto en días contables. */
  duracionProyecto: number
  /** true si las dependencias forman un ciclo (datos corruptos). */
  hayCiclos: boolean
  /** Ids implicadas en el ciclo detectado (si hay). */
  idsCiclo: string[]
}

/**
 * Forward + backward pass de la red CPM con duraciones en días
 * CONTABLES de la modalidad. Restricciones de fecha explícitas:
 *   ES ≥ fechaInicio del plan · LF ≤ fechaFin del plan.
 * Raíces sin fechaInicio arrancan en el inicio del proyecto (la
 * fecha de inicio explícita más antigua; si ninguna la tiene, hoy).
 * v1.31.0: `paros` (días de paro técnico) no consumen plazo — la
 * red avanza saltándolos igual que los domingos y feriados.
 *
 * Ciclos: se detectan (Kahn) y la red se calcula IGNORANDO las
 * dependencias que cierran el ciclo, marcando hayCiclos para que la
 * UI lo advierta en lugar de colgarse.
 */
export function calcularRedCPM(
  actividades: readonly DatosActividad[],
  dependencias: readonly DatosDependencia[],
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  hoy: Date = hoyNegocio(),
  paros?: ReadonlySet<string>,
): RedCPM {
  const planificables = actividades.filter(tienePlan)
  const ids = new Set(planificables.map((a) => a.id))
  const porId = new Map(planificables.map((a) => [a.id, a]))

  // Dependencias válidas (entre planificables, sin autorreferencias).
  const aristas = dependencias.filter(
    (d) => ids.has(d.predecesoraId) && ids.has(d.sucesoraId) && d.predecesoraId !== d.sucesoraId,
  )

  // --- Orden topológico (Kahn); lo que quede son ciclos ---
  const entrantes = new Map<string, number>()
  const salientes = new Map<string, string[]>()
  for (const id of ids) {
    entrantes.set(id, 0)
    salientes.set(id, [])
  }
  const idsCiclo: string[] = []
  for (const d of aristas) {
    entrantes.set(d.sucesoraId, (entrantes.get(d.sucesoraId) ?? 0) + 1)
    salientes.get(d.predecesoraId)?.push(d.sucesoraId)
  }
  const cola: string[] = []
  for (const [id, n] of entrantes) if (n === 0) cola.push(id)
  const ordenTopologico: string[] = []
  while (cola.length > 0) {
    const id = cola.shift() as string
    ordenTopologico.push(id)
    for (const sig of salientes.get(id) ?? []) {
      const n = (entrantes.get(sig) ?? 0) - 1
      entrantes.set(sig, n)
      if (n === 0) cola.push(sig)
    }
  }
  const hayCiclos = ordenTopologico.length < ids.size
  for (const [id, n] of entrantes) if (n > 0) idsCiclo.push(id)

  // Con ciclos: recalcular solo con las aristas cuyos extremos
  // quedaron en el orden válido (las del ciclo se descartan para no
  // colgar el cálculo; la UI lo advierte con hayCiclos).
  const aristasValidas = hayCiclos
    ? aristas.filter((d) => ordenTopologico.includes(d.sucesoraId) && ordenTopologico.includes(d.predecesoraId))
    : aristas

  // Inicio base del proyecto: la fecha de inicio explícita más
  // antigua; si nadie trae fecha, hoy (la red parte de "ahora").
  let base: Date | null = null
  for (const a of planificables) {
    const fi = aFechaDia(a.fechaInicio)
    if (fi) base = minFecha(base, fi)
  }
  const inicioBase = base ?? new Date(hoy.getTime())

  // Entrantes por nodo (predecesoras) para el forward.
  const predDe = new Map<string, DatosDependencia[]>()
  for (const d of aristasValidas) {
    const lista = predDe.get(d.sucesoraId) ?? []
    lista.push(d)
    predDe.set(d.sucesoraId, lista)
  }
  const sucDe = new Map<string, DatosDependencia[]>()
  for (const d of aristasValidas) {
    const lista = sucDe.get(d.predecesoraId) ?? []
    lista.push(d)
    sucDe.set(d.predecesoraId, lista)
  }

  // --- FORWARD PASS: ES/EF ---
  const nodos: Record<string, NodoCPM> = {}
  const duraciones = new Map<string, number>()
  for (const a of planificables) duraciones.set(a.id, duracionPlan(a, modalidad, paros))

  for (const id of ordenTopologico) {
    const a = porId.get(id) as DatosActividad
    const dur = duraciones.get(id) as number
    let es: Date | null = null

    // Restricción de fecha explícita de inicio.
    const fi = aFechaDia(a.fechaInicio)
    if (fi) es = fi

    // Restricciones de la red según el tipo de vínculo. Convención
    // INCLUSIVA de barras: el trabajo ocupa [ES, EF] y EF = ES +
    // dur − 1 días contables; FS con lag 0 → la sucesora empieza el
    // día contable SIGUIENTE al fin de la predecesora.
    for (const d of predDe.get(id) ?? []) {
      const pred = nodos[d.predecesoraId]
      if (!pred || !pred.es || !pred.ef) continue
      let requerido: Date | null = null
      switch (d.tipo) {
        case 'FS':
          requerido = sumarDiasContables(pred.ef, 1 + d.lagDias, modalidad, paros)
          break
        case 'SS':
          requerido = sumarDiasContables(pred.es, d.lagDias, modalidad, paros)
          break
        case 'FF':
          // EF(suc) ≥ EF(pred) + lag → ES ≥ ese fin − (dur − 1).
          requerido = restarDiasContables(
            sumarDiasContables(pred.ef, d.lagDias, modalidad, paros),
            dur - 1,
            modalidad,
            paros,
          )
          break
        case 'SF':
          // EF(suc) ≥ ES(pred) + lag → ES ≥ ese fin − (dur − 1).
          requerido = restarDiasContables(
            sumarDiasContables(pred.es, d.lagDias, modalidad, paros),
            dur - 1,
            modalidad,
            paros,
          )
          break
      }
      es = maxFecha(es, requerido)
    }

    if (!es) es = inicioBase // raíz sin fecha: parte del inicio base
    const ef = dur === 0 ? new Date(es.getTime()) : sumarDiasContables(es, dur - 1, modalidad, paros)
    nodos[id] = { actividadId: id, es, ef, ls: null, lf: null, holguraTotal: null, critica: false, duracion: dur }
  }

  // --- Fin del proyecto: el EF más lejano (o el fin explícito más
  // lejano si es mayor — la promesa contractual manda). ---
  let finProyecto: Date | null = null
  for (const a of planificables) {
    const n = nodos[a.id]
    if (n?.ef) finProyecto = maxFecha(finProyecto, n.ef)
    const ff = aFechaDia(a.fechaFin)
    if (ff) finProyecto = maxFecha(finProyecto, ff)
  }

  // --- BACKWARD PASS: LF/LS ---
  for (let i = ordenTopologico.length - 1; i >= 0; i--) {
    const id = ordenTopologico[i] as string
    const n = nodos[id]
    if (!n) continue
    let lf: Date | null = finProyecto

    // Restricción de fecha explícita de fin (no puede prometerse
    // más allá del plazo pactado).
    const ff = aFechaDia(porId.get(id)?.fechaFin)
    if (ff) lf = minFecha(lf, ff)

    for (const d of sucDe.get(id) ?? []) {
      const suc = nodos[d.sucesoraId]
      if (!suc || !suc.ls || !suc.lf) continue
      let limite: Date | null = null
      switch (d.tipo) {
        case 'FS':
          // ES(suc) ≥ EF(pred) + 1 + lag → LF(pred) = LS(suc) − 1 − lag.
          limite = restarDiasContables(suc.ls, 1 + d.lagDias, modalidad, paros)
          break
        case 'SS':
          // LS(pred) ≤ LS(suc) − lag → LF = LS + (dur − 1).
          limite = sumarDiasContables(
            restarDiasContables(suc.ls, d.lagDias, modalidad, paros),
            n.duracion - 1,
            modalidad,
            paros,
          )
          break
        case 'FF':
          limite = restarDiasContables(suc.lf, d.lagDias, modalidad, paros)
          break
        case 'SF':
          // LS(pred) ≤ LF(suc) − lag → LF = LS + (dur − 1).
          limite = sumarDiasContables(
            restarDiasContables(suc.lf, d.lagDias, modalidad, paros),
            n.duracion - 1,
            modalidad,
            paros,
          )
          break
      }
      lf = minFecha(lf, limite)
    }
    const lfCalculado = lf ?? finProyecto
    n.lf = lfCalculado
    if (lfCalculado) {
      n.ls = restarDiasContables(lfCalculado, n.duracion - 1, modalidad, paros)
      n.holguraTotal = n.ef ? contarDiasHabiles(n.ef, lfCalculado, modalidad, paros) : null
      n.critica = (n.holguraTotal ?? 0) <= 0
    }
  }

  const rutaCritica = ordenTopologico.filter((id) => nodos[id]?.critica)
  const inicioProyecto = ordenTopologico.reduce<Date | null>(
    (acc, id) => minFecha(acc, nodos[id]?.es ?? null),
    null,
  )
  const duracionProyecto =
    inicioProyecto && finProyecto ? contarDiasHabiles(inicioProyecto, finProyecto, modalidad, paros) : 0

  return {
    nodos,
    ordenTopologico,
    rutaCritica,
    inicioProyecto,
    finProyecto,
    duracionProyecto,
    hayCiclos,
    idsCiclo,
  }
}

// -------------------------------------------------------------------
// ATRASO DE UNA ACTIVIDAD (días · semanas · meses)
// -------------------------------------------------------------------

export type EstadoActividad =
  | 'sin-plan' // no tiene fechas ni duración
  | 'pendiente' // aún no empieza y está en término
  | 'en-curso' // empezó (o debería) y no ha terminado
  | 'vencida' // plazo vencido y sin terminar → ATRASADA
  | 'terminada-en-plazo'
  | 'terminada-adelanto'
  | 'terminada-atraso'

export type VarianteActividad = 'success' | 'warning' | 'danger' | 'info' | 'default'

/**
 * Atraso desglosado en las tres unidades que pide el negocio:
 *   - dias: días CONTABLES de la modalidad (la medida exacta).
 *   - semanas: dias ÷ días-por-semana de la modalidad (1 decimal).
 *   - meses + restoDias: meses CALENDARIO completos entre el fin
 *     plan y la referencia, con los días sobrantes.
 *diasAtraso es null cuando no aplica (en término, sin plan…).
 */
export interface DesgloseAtraso {
  dias: number | null
  semanas: number | null
  meses: number | null
  restoDias: number | null
  /** "1 mes y 8 días" / "2 semanas" — frase lista para mostrar. */
  textoMeses: string
}

export interface InfoAtrasoActividad {
  estado: EstadoActividad
  atrasada: boolean
  desglose: DesgloseAtraso
  /** Días restantes (en término, sin terminar). */
  diasRestantes: number | null
  /** Adelanto si terminó antes del plazo (días contables). */
  adelantoDias: number | null
  /** % de avance esperado a hoy según el tiempo consumido. */
  progresoEsperado: number | null
  /** Desviación real − esperado en puntos porcentuales. */
  desviacionProgreso: number | null
  /** Atraso físico equivalente en días contables (por %). */
  diasAtrasoFisico: number | null
  /** true si la actividad está en la ruta crítica. */
  critica: boolean
  /** Frase completa para el informe. */
  descripcion: string
  variante: VarianteActividad
}

/** Diferencia en meses calendario completos (fin plan → referencia). */
function mesesCalendarioEntre(desde: Date, hasta: Date): { meses: number; restoDias: number } {
  let meses =
    (hasta.getUTCFullYear() - desde.getUTCFullYear()) * 12 +
    (hasta.getUTCMonth() - desde.getUTCMonth())
  const ancla = new Date(desde.getTime())
  ancla.setUTCMonth(ancla.getUTCMonth() + meses)
  if (ancla.getTime() > hasta.getTime()) {
    meses--
    ancla.setUTCMonth(ancla.getUTCMonth() - 1)
  }
  const restoDias = Math.round((hasta.getTime() - ancla.getTime()) / 86400000)
  return { meses: Math.max(0, meses), restoDias: Math.max(0, restoDias) }
}

function desglosarAtraso(
  diasContables: number,
  finPlan: Date,
  referencia: Date,
  modalidad: ModalidadDiasPlazo,
): DesgloseAtraso {
  const semanas = diasContables / diasPorSemana(modalidad)
  const { meses, restoDias } = mesesCalendarioEntre(finPlan, referencia)
  const textoMeses =
    meses <= 0
      ? restoDias > 0
        ? `${restoDias} ${restoDias === 1 ? 'día' : 'días'}`
        : '0 días'
      : `${meses} ${meses === 1 ? 'mes' : 'meses'}${restoDias > 0 ? ` y ${restoDias} ${restoDias === 1 ? 'día' : 'días'}` : ''}`
  return {
    dias: diasContables,
    semanas: Math.round(semanas * 10) / 10,
    meses,
    restoDias,
    textoMeses,
  }
}

/**
 * Calcula el estado y el ATRASO de una actividad contra su plan,
 * con desglose en días, semanas y meses. `nodo` (opcional) aporta
 * ES/EF/LS/LF/critica de la red CPM para actividades sin fechaFin
 * explícito (su plan es el que la red programa). v1.31.0: `paros`
 * (días de paro técnico) no consumen plazo — un mes detenido no
 * cuenta como atraso del ejecutor.
 */
export function calcularAtrasoActividad(
  a: DatosActividad,
  hoy: Date = hoyNegocio(),
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  nodo?: NodoCPM | null,
  paros?: ReadonlySet<string>,
): InfoAtrasoActividad {
  const sinDesglose: DesgloseAtraso = {
    dias: null,
    semanas: null,
    meses: null,
    restoDias: null,
    textoMeses: '',
  }
  const base = {
    desglose: sinDesglose,
    diasRestantes: null,
    adelantoDias: null,
    progresoEsperado: null,
    desviacionProgreso: null,
    diasAtrasoFisico: null,
    critica: nodo?.critica ?? false,
  }

  // --- Sin plan: solo estado informativo ---
  if (!tienePlan(a)) {
    return {
      ...base,
      estado: 'sin-plan',
      atrasada: false,
      descripcion: 'Sin fechas ni duración registradas en el plan.',
      variante: 'default',
    }
  }

  // Plan efectivo: las fechas explícitas o las que programa la red.
  const inicio = aFechaDia(a.fechaInicio) ?? nodo?.es ?? null
  const finPlan = aFechaDia(a.fechaFin) ?? nodo?.ef ?? null
  const dur = duracionPlan(a, modalidad, paros)

  if (!inicio || !finPlan) {
    return {
      ...base,
      estado: 'sin-plan',
      atrasada: false,
      descripcion: 'El plan está incompleto: faltan fechas o duración.',
      variante: 'default',
    }
  }

  const total = Math.max(dur, 1)
  const progreso = Math.max(0, Math.min(100, a.progreso))

  // --- Terminada: comparar fecha real contra el plan ---
  if (a.terminada && a.fechaFinReal) {
    const real = aFechaDia(a.fechaFinReal) as Date
    const atraso = contarDiasHabiles(finPlan, real, modalidad, paros)
    if (atraso > 0) {
      return {
        ...base,
        estado: 'terminada-atraso',
        atrasada: true,
        desglose: desglosarAtraso(atraso, finPlan, real, modalidad),
        descripcion: `Terminada con ${atraso} ${atraso === 1 ? 'día' : 'días'} de atraso (terminó el ${real.getUTCDate()}/${real.getUTCMonth() + 1} y vencía el ${finPlan.getUTCDate()}/${finPlan.getUTCMonth() + 1}).`,
        variante: nodo?.critica ? 'danger' : 'warning',
      }
    }
    const adelanto = contarDiasHabiles(real, finPlan, modalidad, paros)
    if (adelanto > 0) {
      return {
        ...base,
        estado: 'terminada-adelanto',
        atrasada: false,
        adelantoDias: adelanto,
        descripcion: `Cumplió: terminó ${adelanto} ${adelanto === 1 ? 'día' : 'días'} antes del plazo.`,
        variante: 'success',
      }
    }
    return {
      ...base,
      estado: 'terminada-en-plazo',
      atrasada: false,
      descripcion: 'Cumplió el plan: terminó en su fecha.',
      variante: 'success',
    }
  }

  // --- Sin terminar: ¿venció el plazo? ---
  const vencido = contarDiasHabiles(finPlan, hoy, modalidad, paros)
  if (vencido > 0) {
    const desglose = desglosarAtraso(vencido, finPlan, hoy, modalidad)
    return {
      ...base,
      estado: 'vencida',
      atrasada: true,
      desglose,
      progresoEsperado: 100,
      desviacionProgreso: progreso - 100,
      diasAtrasoFisico: Math.round(((100 - progreso) / 100) * total),
      descripcion: `VENCIDA: lleva ${vencido} ${vencido === 1 ? 'día' : 'días'} de atraso (${desglose.semanas} semanas / ${desglose.textoMeses}) con ${Math.round(progreso)}% de avance.`,
      variante: 'danger',
    }
  }

  // --- En término: avance esperado contra avance real ---
  // Días trabajados del plan a hoy (INCLUSIVO: hoy cuenta si es
  // contable y está dentro del plan).
  const transcurridos = Math.min(
    total,
    diasContablesInclusivos(inicio, hoy, modalidad, paros),
  )
  const restantes = Math.max(
    0,
    diasContablesInclusivos(hoy, finPlan, modalidad, paros) - (esDiaHabil(hoy, modalidad, paros) ? 1 : 0),
  )
  const esperado = Math.min(100, (transcurridos / total) * 100)
  const desviacion = progreso - esperado
  const empezada = transcurridos > 0
  const estado: EstadoActividad = empezada ? 'en-curso' : 'pendiente'

  if (empezada && desviacion < -10) {
    // Más de 10 puntos por debajo del ritmo: atraso físico.
    const diasFisico = Math.round((-desviacion / 100) * total)
    return {
      ...base,
      estado,
      atrasada: true,
      diasRestantes: restantes,
      progresoEsperado: esperado,
      desviacionProgreso: desviacion,
      diasAtrasoFisico: diasFisico,
      desglose: desglosarAtraso(diasFisico, finPlan, hoy, modalidad),
      descripcion: `En término pero con avance atrasado: ${Math.round(progreso)}% real contra ${Math.round(esperado)}% esperado (≈ ${diasFisico} ${diasFisico === 1 ? 'día' : 'días'} de trabajo detrás del plan).`,
      variante: 'warning',
    }
  }

  return {
    ...base,
    estado,
    atrasada: false,
    diasRestantes: restantes,
    progresoEsperado: esperado,
    desviacionProgreso: desviacion,
    descripcion: empezada
      ? `En curso: ${Math.round(progreso)}% de avance, ${Math.round(esperado)}% esperado a hoy.`
      : `Pendiente: comienza el ${inicio.getUTCDate()}/${inicio.getUTCMonth() + 1} (${restantes} ${restantes === 1 ? 'día' : 'días'} para comenzar/vencer).`,
    variante: empezada ? 'info' : 'default',
  }
}

// -------------------------------------------------------------------
// INFORME DE ACTIVIDADES MARCADAS (la función del dueño)
// -------------------------------------------------------------------

/** Una actividad marcada, con su atraso calculado. */
export interface ActividadMarcada {
  actividad: DatosActividad
  info: InfoAtrasoActividad
}

/** Resumen del informe de atrasos de las actividades marcadas. */
export interface InformeAtrasos {
  /** Cuántas marcó el usuario. */
  totalMarcadas: number
  /** Cuántas de las marcadas están atrasadas (vencidas o atraso físico). */
  atrasadas: number
  /** Atrasadas que además están en la ruta crítica. */
  atrasadasCriticas: number
  /** Terminadas con atraso. */
  terminadasConAtraso: number
  /** El peor atraso de las marcadas (días contables). */
  peorAtrasoDias: number | null
  /** Atraso promedio de las atrasadas (días contables). */
  atrasoPromedioDias: number | null
  /** Solo las marcadas atrasadas, ordenadas de peor a mejor. */
  filas: ActividadMarcada[]
  /** Frases-resumen para la cabecera del informe. */
  resumen: string
}

/**
 * El INFORME que pide el dueño: se marcan actividades (checkbox) y
 * el sistema detecta cuáles están atrasadas y explica cada atraso
 * en DÍAS, SEMANAS y MESES. Ordenadas de mayor a menor atraso.
 */
export function construirInformeAtrasos(
  marcadas: readonly ActividadMarcada[],
): InformeAtrasos {
  const atrasadas = marcadas
    .filter((m) => m.info.atrasada)
    .sort(
      (x, y) =>
        (y.info.desglose.dias ?? y.info.diasAtrasoFisico ?? 0) -
        (x.info.desglose.dias ?? x.info.diasAtrasoFisico ?? 0),
    )
  const dias = atrasadas.map((m) => m.info.desglose.dias ?? m.info.diasAtrasoFisico ?? 0)
  const peor = dias.length > 0 ? Math.max(...dias) : null
  const promedio = dias.length > 0 ? Math.round(dias.reduce((s, d) => s + d, 0) / dias.length) : null
  const criticas = atrasadas.filter((m) => m.info.critica).length
  const terminadasAtraso = atrasadas.filter((m) => m.info.estado === 'terminada-atraso').length

  let resumen: string
  if (marcadas.length === 0) {
    resumen = 'No hay actividades marcadas. Use las casillas de la lista para señalar actividades y generar el informe.'
  } else if (atrasadas.length === 0) {
    resumen = `De ${marcadas.length} marcadas, ninguna está atrasada. Buen ritmo.`
  } else {
    const peorTexto = peor !== null ? ` El mayor atraso es de ${peor} días.` : ''
    resumen = `De ${marcadas.length} marcadas, ${atrasadas.length} ${atrasadas.length === 1 ? 'está atrasada' : 'están atrasadas'}${criticas > 0 ? `, ${criticas} en la RUTA CRÍTICA (comprometen el plazo del objeto)` : ''}.${peorTexto}`
  }

  return {
    totalMarcadas: marcadas.length,
    atrasadas: atrasadas.length,
    atrasadasCriticas: criticas,
    terminadasConAtraso: terminadasAtraso,
    peorAtrasoDias: peor,
    atrasoPromedioDias: promedio,
    filas: atrasadas,
    resumen,
  }
}

// -------------------------------------------------------------------
// PARTE DE AVANCE: el seguimiento real de la ejecución (v1.32.0)
// -------------------------------------------------------------------

/** Un cambio del parte de avance (SOLO lo que se edita; lo demás
 *  queda como está). Fechas "YYYY-MM-DD"; null = limpiar. */
export interface CambioAvance {
  id: string
  /** Nuevo % de avance físico (0–100). */
  progreso?: number
  /** Fecha de INICIO real (cuando la actividad comenzó de verdad). */
  fechaInicioReal?: string | null
  /** Fecha de FIN real (cuando terminó de verdad). */
  fechaFinReal?: string | null
  /** Marcar terminada (fija 100 % y fecha fin real) / reabrir. */
  terminada?: boolean
}

/** Una fila editable del parte de avance. */
export interface FilaParteAvance {
  actividad: DatosActividad
  /** % esperado a hoy según el plan consumido (null si no aplica). */
  esperado: number | null
  /** Tiene avance o fecha real, pero falta la fecha de INICIO real. */
  faltaInicioReal: boolean
}

/** El parte de avance del objeto: lo que se llena de una vez. */
export interface ParteAvance {
  /** Filas editables, por relevancia: primero las que necesitan
   *  atención (vencidas / avance atrasado), luego en curso, luego
   *  pendientes de comenzar. */
  filas: FilaParteAvance[]
  /** Actividades terminadas (no van en el parte). */
  terminadas: number
  /** Hitos y actividades sin plan (excluidas). */
  excluidas: number
  /** Filas atrasadas (vencidas o con avance atrasado). */
  necesitanAtencion: number
  /** Frase-resumen para la cabecera del diálogo. */
  resumen: string
}

/** Prioridad de fila para el orden del parte (menor = antes). */
function prioridadParte(info: InfoAtrasoActividad | undefined): number {
  if (!info) return 3
  if (info.atrasada) return 0 // vencida o avance atrasado
  if (info.estado === 'en-curso') return 1
  if (info.estado === 'sin-plan') return 3
  return 2 // pendiente de comenzar
}

/**
 * Construye el PARTE DE AVANCE del objeto: la lista de actividades
 * vivas (con plan, sin hitos, no terminadas) que se actualizan de UNA
 * vez — el registro semanal de la ejecución real que llena el jefe de
 * producción antes de la reunión. Terminadas, hitos y sin-plan quedan
 * fuera (solo se cuentan), y las filas se ordenan por relevancia:
 * primero lo que arde, luego lo que corre, luego lo que viene.
 */
export function construirParteAvance(
  actividades: readonly DatosActividad[],
  infos: Record<string, InfoAtrasoActividad>,
): ParteAvance {
  const filas: FilaParteAvance[] = []
  let terminadas = 0
  let excluidas = 0
  for (const a of actividades) {
    if (a.terminada) {
      terminadas++
      continue
    }
    if (a.esHito || !tienePlan(a)) {
      excluidas++
      continue
    }
    filas.push({
      actividad: a,
      esperado: infos[a.id]?.progresoEsperado ?? null,
      faltaInicioReal:
        (a.progreso > 0 || a.fechaFinReal != null) && a.fechaInicioReal == null,
    })
  }
  filas.sort((x, y) => {
    const p = prioridadParte(infos[x.actividad.id]) - prioridadParte(infos[y.actividad.id])
    if (p !== 0) return p
    return x.actividad.orden - y.actividad.orden
  })
  const atencion = filas.filter((f) => infos[f.actividad.id]?.atrasada).length
  const enCurso = filas.filter((f) => infos[f.actividad.id]?.estado === 'en-curso').length
  let resumen: string
  if (filas.length === 0) {
    resumen =
      terminadas > 0
        ? `Todas las actividades con plan están terminadas (${terminadas}). Nada que actualizar.`
        : 'No hay actividades vivas con plan que actualizar.'
  } else {
    const partes: string[] = [`${filas.length} actividades por actualizar`]
    if (atencion > 0) partes.push(`${atencion} necesitan atención`)
    if (enCurso > 0) partes.push(`${enCurso} en curso`)
    if (terminadas > 0) partes.push(`${terminadas} terminadas`)
    resumen = partes.join(' · ') + '.'
  }
  return { filas, terminadas, excluidas, necesitanAtencion: atencion, resumen }
}

/**
 * Valida UNA fila del parte contra el estado actual de la actividad
 * (el resultado FINAL de aplicar el cambio). Devuelve el mensaje de
 * error legible o null si todo bien. El plazo del objeto se valida
 * aparte (validarActividadEnPlazo) igual que en la edición individual.
 */
export function validarFilaAvance(
  cambio: CambioAvance,
  actual: DatosActividad,
): string | null {
  const progreso = cambio.progreso ?? actual.progreso
  if (Number.isNaN(progreso) || progreso < 0 || progreso > 100) {
    return 'El avance debe estar entre 0 y 100 %.'
  }
  const inicioReal =
    cambio.fechaInicioReal !== undefined ? cambio.fechaInicioReal : actual.fechaInicioReal
  const finReal = cambio.fechaFinReal !== undefined ? cambio.fechaFinReal : actual.fechaFinReal
  const terminada = cambio.terminada ?? actual.terminada
  const iR = aFechaDia(inicioReal)
  const fR = aFechaDia(finReal)
  if (iR && fR && fR.getTime() < iR.getTime()) {
    return 'La fecha real de fin es anterior a la de inicio.'
  }
  if (terminada && !fR) {
    return 'Al marcar terminada, indique la fecha real de terminación.'
  }
  return null
}

// -------------------------------------------------------------------
// PRONÓSTICO DE TERMINACIÓN Y ALERTAS (v1.33.0)
// -------------------------------------------------------------------
// La pregunta de toda reunión de obra: ¿cuándo terminamos DE VERDAD?
// El pronóstico proyecta cada actividad viva con la EVIDENCIA
// disponible, en este orden:
//   1. Terminada → su fecha real (ya no es pronóstico).
//   2. Con avance → su RITMO REAL (avance ÷ días contables
//      ejecutados): lo que falta al ritmo observado.
//   3. Sin avance y con el inicio vencido → ventana desplazada:
//      su duración de plan desde hoy.
//   4. Comienza en el futuro → el plan (sin evidencia de desvío).
// Las alertas leen el estado + el pronóstico y dicen QUÉ HACER.

/** Fin de una barra de `dur` días contables que comienza en `desde`
 *  (semántica inclusiva: si `desde` es contable, él mismo es el día 1). */
function finBarraInclusive(
  desde: Date,
  dur: number,
  modalidad: ModalidadDiasPlazo,
  paros?: ReadonlySet<string>,
): Date {
  const ajuste = esDiaHabil(desde, modalidad, paros)
    ? Math.max(0, dur - 1)
    : Math.max(1, dur)
  return sumarDiasContables(desde, ajuste, modalidad, paros)
}

/** Pronóstico de UNA actividad. */
export interface ProyeccionActividad {
  actividadId: string
  nombre: string
  /** Fin planificado efectivo (explícito o el que programa la red). */
  finPlan: Date | null
  /** Fin pronosticado; null si no hay base para pronosticar. */
  finPronostico: Date | null
  /** Días contables que el pronóstico se alarga vs el plan (≥ 0). */
  desfaseDias: number | null
  /** Ritmo real en % por día contable (avance ÷ días ejecutados). */
  ritmoPctDia: number | null
  /** Base del pronóstico. */
  base: 'terminada' | 'ritmo' | 'desplazada' | 'plan' | 'sin-plan'
  /** Frase explicativa (tooltip / informe). */
  descripcion: string
}

/** El pronóstico del cronograma completo del objeto. */
export interface PronosticoCronograma {
  /** Fin del plan (máximo de los fines planificados / reales). */
  finPlan: Date | null
  /** Fin pronosticado (máximo de las proyecciones). */
  finPronostico: Date | null
  /** Fin del plazo del objeto (sirve de comparación). */
  finPlazo: Date | null
  /** Días contables que el pronóstico se pasa del plazo (≥ 0). */
  desvioPlazoDias: number | null
  /** Días contables que el pronóstico se alarga vs el plan (≥ 0). */
  desvioPlanDias: number | null
  /** Cuántas proyecciones se apoyan en ritmo real (evidencia dura). */
  conRitmo: number
  /** Proyecciones de todas las actividades (orden del plan). */
  proyecciones: ProyeccionActividad[]
  /** Frase-resumen para la cabecera. */
  resumen: string
}

/** Proyecta la terminación de cada actividad y del objeto completo.
 * `red` aporta ES/EF de las actividades sin fechas explícitas (mismo
 * plan efectivo que el resto del motor); `plazo` (opcional) permite
 * el desvío contra el plazo del objeto. Los paros técnicos, como
 * siempre, no consumen plazo. */
export function calcularPronostico(
  actividades: readonly DatosActividad[],
  red: RedCPM,
  hoy: Date = hoyNegocio(),
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  paros?: ReadonlySet<string>,
  plazo?: PlazoObjeto | null,
): PronosticoCronograma {
  const dmy = (f: Date | null) =>
    f ? `${f.getUTCDate()}/${f.getUTCMonth() + 1}` : '—'

  const proyecciones: ProyeccionActividad[] = actividades.map((a) => {
    const nodo = red.nodos[a.id]
    const sinDatos: ProyeccionActividad = {
      actividadId: a.id,
      nombre: a.nombre,
      finPlan: null,
      finPronostico: null,
      desfaseDias: null,
      ritmoPctDia: null,
      base: 'sin-plan',
      descripcion: 'Sin fechas ni duración registradas: no hay nada que pronosticar.',
    }
    if (!tienePlan(a)) return sinDatos
    const inicio = aFechaDia(a.fechaInicio) ?? nodo?.es ?? null
    const finPlan = aFechaDia(a.fechaFin) ?? nodo?.ef ?? null
    if (!inicio || !finPlan) return sinDatos

    const dur = Math.max(1, duracionPlan(a, modalidad, paros))
    const p = Math.max(0, Math.min(100, a.progreso))
    const desfaseDesde = (fin: Date) =>
      Math.max(0, contarDiasHabiles(finPlan as Date, fin, modalidad, paros))

    // --- Terminada: la realidad ya escribió la fecha. ---
    if (a.terminada && a.fechaFinReal) {
      const fin = aFechaDia(a.fechaFinReal) as Date
      const desfase = desfaseDesde(fin)
      return {
        actividadId: a.id,
        nombre: a.nombre,
        finPlan,
        finPronostico: fin,
        desfaseDias: desfase,
        ritmoPctDia: null,
        base: 'terminada',
        descripcion:
          desfase > 0
            ? `Terminada el ${dmy(fin)}: ${desfase} ${desfase === 1 ? 'día' : 'días'} después del plan.`
            : `Terminada el ${dmy(fin)}, dentro del plan.`,
      }
    }

    // --- Hito: ocurre cuando ocurra; no tiene duración. ---
    if (a.esHito) {
      return {
        actividadId: a.id,
        nombre: a.nombre,
        finPlan,
        finPronostico: finPlan,
        desfaseDias: 0,
        ritmoPctDia: null,
        base: 'plan',
        descripcion: `Hito planificado para el ${dmy(finPlan)}.`,
      }
    }

    // --- Al 100 % sin marcar terminada: «termina» hoy. ---
    if (p >= 100) {
      const desfase = desfaseDesde(hoy)
      return {
        actividadId: a.id,
        nombre: a.nombre,
        finPlan,
        finPronostico: hoy,
        desfaseDias: desfase,
        ritmoPctDia: null,
        base: 'ritmo',
        descripcion:
          'Ya ejecutada al 100 %: falta marcarla terminada en el parte de avance.',
      }
    }

    // --- Ritmo real: avance ÷ días contables ejecutados. ---
    const inicioReal = aFechaDia(a.fechaInicioReal)
    const origen =
      inicioReal ??
      (p > 0 && inicio.getTime() <= hoy.getTime() ? inicio : null)
    const diasEjecutados =
      origen && origen.getTime() <= hoy.getTime()
        ? Math.max(1, diasContablesInclusivos(origen, hoy, modalidad, paros))
        : 0
    const ritmo = p > 0 && diasEjecutados > 0 ? p / diasEjecutados : null

    if (ritmo !== null && ritmo > 0) {
      const diasRestantes = Math.max(1, Math.ceil((100 - p) / ritmo))
      const fin = sumarDiasContables(hoy, diasRestantes, modalidad, paros)
      const desfase = desfaseDesde(fin)
      return {
        actividadId: a.id,
        nombre: a.nombre,
        finPlan,
        finPronostico: fin,
        desfaseDias: desfase,
        ritmoPctDia: ritmo,
        base: 'ritmo',
        descripcion: `Al ritmo real (${Math.round(p)} % en ${diasEjecutados} ${diasEjecutados === 1 ? 'día' : 'días'} ≈ ${ritmo.toFixed(1)} %/día) le quedan ~${diasRestantes} ${diasRestantes === 1 ? 'día' : 'días'}: terminaría el ${dmy(fin)}.`,
      }
    }

    // --- Sin ritmo medible: no comenzó (o no avanza) y su inicio
    //     ya venció → ventana desplazada desde hoy con la duración
    //     de plan; si ni siquiera debía comenzar, el plan manda. ---
    const comenzo = inicioReal !== null || p > 0
    const debiaEstar = inicio.getTime() <= hoy.getTime()
    if (comenzo || debiaEstar) {
      const fin = finBarraInclusive(hoy, dur, modalidad, paros)
      const desfase = desfaseDesde(fin)
      return {
        actividadId: a.id,
        nombre: a.nombre,
        finPlan,
        finPronostico: fin,
        desfaseDias: desfase,
        ritmoPctDia: null,
        base: 'desplazada',
        descripcion: comenzo
          ? `Comenzó sin avance registrado: proyectada desde hoy con su duración de plan (${dur} ${dur === 1 ? 'día' : 'días'}) — terminaría el ${dmy(fin)}.`
          : `Debía comenzar el ${dmy(inicio)} y no hay ejecución registrada: proyectada desde hoy con su duración de plan (${dur} ${dur === 1 ? 'día' : 'días'}) — terminaría el ${dmy(fin)}.`,
      }
    }

    return {
      actividadId: a.id,
      nombre: a.nombre,
      finPlan,
      finPronostico: finPlan,
      desfaseDias: 0,
      ritmoPctDia: null,
      base: 'plan',
      descripcion: `Comienza el ${dmy(inicio)}: sin evidencia de desvío, el plan manda.`,
    }
  })

  // --- Global: máximos y desvíos. ---
  let finPlanMax: Date | null = null
  let finPronMax: Date | null = null
  let conRitmo = 0
  for (const p of proyecciones) {
    finPlanMax = maxFecha(finPlanMax, p.finPlan)
    finPronMax = maxFecha(finPronMax, p.finPronostico)
    if (p.base === 'ritmo' && p.ritmoPctDia !== null) conRitmo++
  }
  const finPlazo = aFechaDia(plazo?.fin ?? null)
  const desvioPlazoDias =
    finPronMax && finPlazo
      ? Math.max(0, contarDiasHabiles(finPlazo, finPronMax, modalidad, paros))
      : null
  const desvioPlanDias =
    finPronMax && finPlanMax && finPronMax.getTime() > finPlanMax.getTime()
      ? Math.max(0, contarDiasHabiles(finPlanMax, finPronMax, modalidad, paros))
      : 0

  let resumen: string
  if (!finPronMax) {
    resumen = 'El cronograma no tiene plan suficiente para pronosticar la terminación.'
  } else if (conRitmo === 0 && (desvioPlanDias ?? 0) === 0) {
    resumen = `Sin ejecución real registrada: el pronóstico es el propio plan (fin ${dmy(finPronMax)}). Llene el parte de avance para que el pronóstico se calcule al ritmo real.`
  } else if (desvioPlazoDias !== null && desvioPlazoDias > 0) {
    resumen = `Al ritmo actual el objeto terminaría ~${desvioPlazoDias} ${desvioPlazoDias === 1 ? 'día' : 'días'} DESPUÉS del plazo (fin pronosticado ${dmy(finPronMax)} contra plazo ${dmy(finPlazo)}): reorganice la ruta crítica o negocie la extensión a tiempo.`
  } else if (finPlazo) {
    resumen = `Al ritmo actual el objeto terminaría el ${dmy(finPronMax)} — dentro del plazo (${dmy(finPlazo)}).`
  } else {
    resumen = `Al ritmo actual el objeto terminaría el ${dmy(finPronMax)} (el plan decía ${dmy(finPlanMax)}).`
  }

  return {
    finPlan: finPlanMax,
    finPronostico: finPronMax,
    finPlazo,
    desvioPlazoDias,
    desvioPlanDias,
    conRitmo,
    proyecciones,
    resumen,
  }
}

/** Severidad de una alerta del cronograma. */
export type SeveridadAlerta = 'danger' | 'warning' | 'info'

/** Una alerta proactiva: qué está pasando y qué hacer con ello. */
export interface AlertaCronograma {
  /** Clave estable para listas de React. */
  key: string
  severidad: SeveridadAlerta
  titulo: string
  detalle: string
  /** Actividad involucrada (si es de una actividad). */
  actividadId?: string
  /** Acción sugerida en la UI. */
  accion: 'parte-avance' | 'editar-actividad' | null
}

/** Construye las ALERTAS PROACTIVAS del cronograma: lo que hay que
 * mirar HOY antes de que sea un problema — críticas atrasadas,
 * actividades que no arrancan, avances lentos, pendientes de cerrar,
 * pronóstico fuera del plazo y desfases contra la línea base.
 * Ordenadas por severidad (danger → warning → info). */
export function construirAlertas(entradas: {
  actividades: readonly DatosActividad[]
  infos: Record<string, InfoAtrasoActividad>
  red: RedCPM
  pronostico: PronosticoCronograma | null
  /** Comparación contra la línea base (si hay vigente). */
  comparacionBase?: InfoLineaBase | null
}): AlertaCronograma[] {
  const { actividades, infos, red, pronostico, comparacionBase } = entradas
  const danger: AlertaCronograma[] = []
  const warning: AlertaCronograma[] = []
  const info: AlertaCronograma[] = []

  const dmy = (f: Date | null) =>
    f ? `${f.getUTCDate()}/${f.getUTCMonth() + 1}` : '—'

  for (const a of actividades) {
    if (a.esHito) continue
    const i = infos[a.id]
    const nodo = red.nodos[a.id]
    const critica = i?.critica || nodo?.critica || false
    const yaAlarma = new Set<string>()
    const push = (
      severidad: SeveridadAlerta,
      titulo: string,
      detalle: string,
      accion: AlertaCronograma['accion'],
    ) => {
      if (yaAlarma.has(titulo)) return
      yaAlarma.add(titulo)
      const lista = severidad === 'danger' ? danger : severidad === 'warning' ? warning : info
      lista.push({
        key: `${severidad}:${a.id}:${titulo}`,
        severidad,
        titulo,
        detalle,
        actividadId: a.id,
        accion,
      })
    }
    const p = Math.max(0, Math.min(100, a.progreso))

    // Al 100 % sin cerrar: el caso más barato de arreglar.
    if (!a.terminada && p >= 100) {
      push(
        'info',
        `«${a.nombre}» está al 100 % sin cerrar`,
        'Tiene el avance completo pero no está marcada como terminada. Márquela en el parte de avance para que cuente como cumplida en la curva y el informe.',
        'parte-avance',
      )
      continue
    }

    if (a.terminada) continue

    // Ruta crítica atrasada: cada día aquí atrasa el fin del objeto.
    if (i?.atrasada && critica) {
      push(
        'danger',
        `RUTA CRÍTICA atrasada: «${a.nombre}»`,
        i.descripcion + ' Cada día de esta actividad atrasa el fin del objeto: es la primera a recuperar.',
        'parte-avance',
      )
    } else if (i?.estado === 'vencida' && p > 0) {
      // Vencida no crítica: ya es un problema, aún recuperable.
      push(
        'warning',
        `Vencida: «${a.nombre}»`,
        i.descripcion,
        'parte-avance',
      )
    }

    // Debía comenzar (el plan ya corre) y no hay ejecución registrada.
    const inicioEfectivo = aFechaDia(a.fechaInicio) ?? nodo?.es ?? null
    const hoy = hoyNegocio()
    if (
      p === 0 &&
      !a.fechaInicioReal &&
      inicioEfectivo &&
      inicioEfectivo.getTime() <= hoy.getTime() &&
      (i?.estado === 'en-curso' || i?.estado === 'vencida')
    ) {
      push(
        critica ? 'danger' : 'warning',
        `Sin comenzar: «${a.nombre}»`,
        `Debía comenzar el ${dmy(inicioEfectivo)} y a hoy no hay ejecución registrada. Si ya arrancó, registre su inicio real; si el plan cambió, corra sus fechas.`,
        'editar-actividad',
      )
    }

    // En curso pero muy por debajo del ritmo (−25 puntos o más).
    if (
      i?.estado === 'en-curso' &&
      !i.atrasada &&
      i.desviacionProgreso !== null &&
      i.desviacionProgreso <= -25
    ) {
      push(
        critica ? 'danger' : 'warning',
        `Avance lento: «${a.nombre}»`,
        `${Math.round(p)} % real contra ${Math.round(i.progresoEsperado ?? 0)} % esperado (desviación ${Math.round(i.desviacionProgreso)} puntos). Actualice el parte para afinar el pronóstico.`,
        'parte-avance',
      )
    }
  }

  // --- Globales: el pronóstico y la línea base. ---
  const pr = pronostico
  if (pr && pr.desvioPlazoDias !== null && pr.desvioPlazoDias > 0) {
    danger.push({
      key: 'global:pronostico-plazo',
      severidad: 'danger',
      titulo: 'Pronóstico fuera del plazo del objeto',
      detalle: pr.resumen,
      accion: null,
    })
  }
  const desfaseBase = comparacionBase?.desfaseFinProyectoDias ?? 0
  if (comparacionBase && desfaseBase > 0) {
    warning.push({
      key: 'global:desfase-base',
      severidad: 'warning',
      titulo: 'El plan se ha corrido contra la línea base',
      detalle: `El fin del plan actual está ${desfaseBase} ${desfaseBase === 1 ? 'día' : 'días'} después del plan congelado en la línea base: documente la replanificación.`,
      accion: null,
    })
  }

  return [...danger, ...warning, ...info]
}

// -------------------------------------------------------------------
// LÍNEA BASE DEL CRONOGRAMA (v1.31.0)
// -------------------------------------------------------------------

/**
 * Una actividad del plan tal como quedó CONGELADA en la línea base.
 * La línea base es la fotografía del plan aprobado (el contrato de
 * trabajo original): congelarla permite comparar cualquier
 * replanificación posterior contra ella y distinguir «el plan cambió»
 * de «la obra se atrasó» — la base de cualquier reclamación seria.
 */
export interface EntradaLineaBase {
  /** Id de la actividad (vivo) con la que se compara. */
  actividadId: string
  codigo: string | null
  nombre: string
  orden: number
  fechaInicio: string | null // ISO 'YYYY-MM-DD'
  fechaFin: string | null
  duracionDias: number | null
  esHito: boolean
  costoPlanificado: number | null
}

/** Estado de una actividad frente a su línea base. */
export type EstadoDesvioLinea = 'igual' | 'corrida' | 'nueva' | 'eliminada'

/** Desglose del desvío de UNA actividad contra la línea base. */
export interface DesvioLineaBase {
  actividadId: string
  codigo: string | null
  nombre: string
  estado: EstadoDesvioLinea
  /** ¿Está en la base? (false = nueva tras la base). */
  enBase: boolean
  /** ¿Está en el plan actual? (false = eliminada tras la base). */
  enActual: boolean
  baseInicio: Date | null
  baseFin: Date | null
  actualInicio: Date | null
  actualFin: Date | null
  /** Días contables que se CORRIÓ el inicio (null si no comparable). */
  desfaseInicioDias: number | null
  /** Días contables que se CORRIÓ el fin (>0 = más tarde). */
  desfaseFinDias: number | null
  /** Variación de duración contable (actual − base). */
  deltaDuracion: number | null
  /** true si la actividad actual está en la ruta crítica. */
  critica: boolean
}

/** Comparación completa del plan actual contra la línea base. */
export interface InfoLineaBase {
  filas: DesvioLineaBase[]
  /** Actividades congeladas en la base. */
  totalBase: number
  /** Actividades vivas actuales. */
  totalActual: number
  /** Con fechas distintas a la base. */
  corridas: number
  /** Aparecieron después de congelar la base. */
  nuevas: number
  /** Estaban en la base y ya no viven en el cronograma. */
  eliminadas: number
  /** Desfase promedio del fin de las corridas (días contables). */
  desfasePromedioDias: number | null
  /** El peor desfase del fin (días contables). */
  peorDesfaseDias: number | null
  /** Fin del proyecto según la base. */
  finBase: Date | null
  /** Fin del proyecto según el plan actual. */
  finActual: Date | null
  /** Días contables entre el fin de la base y el fin actual. */
  desfaseFinProyectoDias: number | null
  /** Frase-resumen para la cabecera del diálogo/informe. */
  resumen: string
}

/** Fin planificado (explícito) de una actividad, a Date. */
function finDe(a: DatosActividad, red?: RedCPM): Date | null {
  return aFechaDia(a.fechaFin) ?? red?.nodos[a.id]?.ef ?? null
}

/**
 * Compara el plan ACTUAL del objeto contra su LÍNEA BASE congelada:
 *   - 'corrida': vive en ambos pero sus fechas cambiaron — se
 *     informa cuántos días contables se movió el inicio y el fin;
 *   - 'nueva': se agregó después de congelar (no está en la base);
 *   - 'eliminada': estaba en la base y ya no vive en el cronograma;
 *   - 'igual': mismas fechas que la base.
 *
 * Los desfases se miden en DÍAS CONTABLES de la modalidad (signo:
 * positivo = se corrió hacia adelante/después). El fin del proyecto
 * (base vs actual) delata de un vistazo si la replanificación
 * comprometió la fecha contractual original.
 */
export function compararLineaBase(
  actividades: readonly DatosActividad[],
  base: readonly EntradaLineaBase[],
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  red?: RedCPM,
): InfoLineaBase {
  const basePorId = new Map(base.map((e) => [e.actividadId, e]))
  const filas: DesvioLineaBase[] = []
  let corridas = 0
  let nuevas = 0

  // --- Actividades actuales (vivas) contra la base ---
  for (const a of actividades) {
    const e = basePorId.get(a.id)
    const actualInicio = aFechaDia(a.fechaInicio)
    const actualFin = finDe(a, red)
    const critica = red?.nodos[a.id]?.critica ?? false
    if (!e) {
      nuevas++
      filas.push({
        actividadId: a.id,
        codigo: a.codigo ?? null,
        nombre: a.nombre,
        estado: 'nueva',
        enBase: false,
        enActual: true,
        baseInicio: null,
        baseFin: null,
        actualInicio,
        actualFin,
        desfaseInicioDias: null,
        desfaseFinDias: null,
        deltaDuracion: null,
        critica,
      })
      continue
    }
    const baseInicio = aFechaDia(e.fechaInicio)
    const baseFin = aFechaDia(e.fechaFin)
    const mismasFechas =
      (baseInicio?.getTime() ?? null) === (actualInicio?.getTime() ?? null) &&
      (baseFin?.getTime() ?? null) === (actualFin?.getTime() ?? null)
    const desfaseInicioDias =
      baseInicio && actualInicio ? contarDiasHabiles(baseInicio, actualInicio, modalidad) : null
    const desfaseFinDias =
      baseFin && actualFin ? contarDiasHabiles(baseFin, actualFin, modalidad) : null
    const durBase = e.esHito
      ? 0
      : e.duracionDias && e.duracionDias > 0
        ? e.duracionDias
        : baseInicio && baseFin
          ? Math.max(1, diasContablesInclusivos(baseInicio, baseFin, modalidad))
          : 1
    const deltaDuracion = a.esHito || e.esHito ? null : duracionPlan(a, modalidad) - durBase
    if (!mismasFechas) corridas++
    filas.push({
      actividadId: a.id,
      codigo: a.codigo ?? e.codigo,
      nombre: a.nombre,
      estado: mismasFechas ? 'igual' : 'corrida',
      enBase: true,
      enActual: true,
      baseInicio,
      baseFin,
      actualInicio,
      actualFin,
      desfaseInicioDias: mismasFechas ? 0 : desfaseInicioDias,
      desfaseFinDias: mismasFechas ? 0 : desfaseFinDias,
      deltaDuracion,
      critica,
    })
  }

  // --- Entradas de la base que ya no viven (eliminadas) ---
  const vivos = new Set(actividades.map((a) => a.id))
  for (const e of base) {
    if (vivos.has(e.actividadId)) continue
    filas.push({
      actividadId: e.actividadId,
      codigo: e.codigo,
      nombre: e.nombre,
      estado: 'eliminada',
      enBase: true,
      enActual: false,
      baseInicio: aFechaDia(e.fechaInicio),
      baseFin: aFechaDia(e.fechaFin),
      actualInicio: null,
      actualFin: null,
      desfaseInicioDias: null,
      desfaseFinDias: null,
      deltaDuracion: null,
      critica: false,
    })
  }

  // --- Resumen: desfases del fin de las corridas ---
  const desfases = filas
    .filter((f) => f.estado === 'corrida' && f.desfaseFinDias !== null)
    .map((f) => f.desfaseFinDias as number)
  const peor = desfases.length > 0 ? Math.max(...desfases) : null
  const promedio =
    desfases.length > 0 ? Math.round(desfases.reduce((s, d) => s + d, 0) / desfases.length) : null
  const eliminadas = filas.filter((f) => f.estado === 'eliminada').length

  // Fin del proyecto: base vs actual.
  let finBase: Date | null = null
  for (const e of base) {
    const f = aFechaDia(e.fechaFin)
    if (f) finBase = maxFecha(finBase, f)
  }
  let finActual: Date | null = null
  for (const a of actividades) {
    const f = finDe(a, red)
    if (f) finActual = maxFecha(finActual, f)
  }
  const desfaseFinProyecto =
    finBase && finActual ? contarDiasHabiles(finBase, finActual, modalidad) : null

  // Orden: corridas (peor desfase primero), nuevas, eliminadas, iguales.
  const ordenEstado: Record<EstadoDesvioLinea, number> = {
    corrida: 0,
    nueva: 1,
    eliminada: 2,
    igual: 3,
  }
  filas.sort(
    (x, y) =>
      ordenEstado[x.estado] - ordenEstado[y.estado] ||
      (y.desfaseFinDias ?? 0) - (x.desfaseFinDias ?? 0) ||
      x.nombre.localeCompare(y.nombre),
  )

  let resumen: string
  if (base.length === 0) {
    resumen = 'Sin línea base congelada para comparar.'
  } else if (corridas === 0 && nuevas === 0 && eliminadas === 0) {
    resumen = `El plan actual coincide con la línea base (${base.length} actividades).`
  } else {
    const partes: string[] = []
    if (corridas > 0) {
      partes.push(
        `${corridas} ${corridas === 1 ? 'actividad corrida' : 'actividades corridas'}${
          peor !== null && peor > 0 ? ` (peor: +${peor} días)` : ''
        }`,
      )
    }
    if (nuevas > 0) partes.push(`${nuevas} nueva${nuevas === 1 ? '' : 's'}`)
    if (eliminadas > 0) partes.push(`${eliminadas} eliminada${eliminadas === 1 ? '' : 's'}`)
    const cierre =
      desfaseFinProyecto !== null && desfaseFinProyecto > 0
        ? ` El fin del plan va ${desfaseFinProyecto} días después del fin de la base.`
        : desfaseFinProyecto !== null && desfaseFinProyecto < 0
          ? ` El fin del plan va ${-desfaseFinProyecto} días antes del fin de la base.`
          : ''
    resumen = `Contra la línea base: ${partes.join(' · ')}.${cierre}`
  }

  return {
    filas,
    totalBase: base.length,
    totalActual: actividades.length,
    corridas,
    nuevas,
    eliminadas,
    desfasePromedioDias: promedio,
    peorDesfaseDias: peor,
    finBase,
    finActual,
    desfaseFinProyectoDias: desfaseFinProyecto,
    resumen,
  }
}

// -------------------------------------------------------------------
// CURVA S (EVM: PV / EV / AC + SPI / CPI)
// -------------------------------------------------------------------

/**
 * Peso financiero de una actividad: el costo planificado si existe;
 * si el objeto no lleva costos, se pondera por duración (días), de
 * modo que la curva S funcione también en modo puramente físico.
 * v1.31.0: la duración se cuenta sin los días de paro técnico.
 */
export function pesoActividad(
  a: DatosActividad,
  modalidad: ModalidadDiasPlazo,
  paros?: ReadonlySet<string>,
): number {
  if (a.costoPlanificado !== null && a.costoPlanificado > 0) return a.costoPlanificado
  if (a.esHito) return 0
  return Math.max(1, duracionPlan(a, modalidad, paros))
}

/** Un punto de la curva S (por día, semana o mes según el filtro). */
export interface PuntoCurvaS {
  /** Clave del período: 'YYYY-MM-DD' | 'YYYY-Www' | 'YYYY-MM'. */
  clave: string
  /** Etiqueta corta para el eje: '12 ene' | 'Sem 3' | 'Ene 26'. */
  etiqueta: string
  /** Fecha representativa del período. */
  fecha: Date
  /** Valor Planificado acumulado (PV) a ese período. */
  pv: number
  /** Valor Ganado acumulado (EV) estimado a ese período. */
  ev: number
  /** Costo Real acumulado (AC) a ese período. */
  ac: number
  /** Certificaciones acumuladas (CUP) a ese período. */
  certificado: number
}

export interface InfoCurvaS {
  puntos: PuntoCurvaS[]
  /** PV total = presupuesto planificado completo. */
  pvTotal: number
  /** PV a hoy. */
  pvHoy: number
  /** EV a hoy (Σ peso × % avance). */
  evHoy: number
  /** AC a hoy (Σ costo ejecutado). */
  acHoy: number
  /** Certificado acumulado a hoy. */
  certificadoHoy: number
  /** SPI = EV/PV (1 = en plan; < 1 = atrasado). Null si PV=0. */
  spi: number | null
  /** CPI = EV/AC. Null si AC=0. */
  cpi: number | null
  /** true si la curva se basa en costos; false si es física. */
  conCostos: boolean
  /** Diagnóstico legible. */
  diagnostico: string
}

const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

/** Clave y etiqueta de una fecha según la granularidad. */
function clavePeriodo(
  fecha: Date,
  granularidad: GranularidadFiltro,
): { clave: string; etiqueta: string; fecha: Date } {
  const y = fecha.getUTCFullYear()
  const m = fecha.getUTCMonth()
  const d = fecha.getUTCDate()
  if (granularidad === 'mes') {
    return {
      clave: `${y}-${String(m + 1).padStart(2, '0')}`,
      etiqueta: `${MESES_CORTOS[m]} ${String(y).slice(2)}`,
      fecha: new Date(Date.UTC(y, m, 1)),
    }
  }
  if (granularidad === 'semana') {
    // Semana ISO 8601 (lunes a domingo), calculada sobre el jueves.
    const { anio, semana } = isoSemana(fecha)
    const lunes = new Date(Date.UTC(y, m, d))
    lunes.setUTCDate(lunes.getUTCDate() - ((lunes.getUTCDay() + 6) % 7))
    return {
      clave: `${anio}-W${String(semana).padStart(2, '0')}`,
      etiqueta: `Sem ${semana}`,
      fecha: new Date(lunes.getTime()),
    }
  }
  return {
    clave: dia2iso(new Date(Date.UTC(y, m, d))),
    etiqueta: `${d} ${MESES_CORTOS[m]}`,
    fecha: new Date(Date.UTC(y, m, d)),
  }
}

/** Semana ISO 8601 de una fecha (anio, semana). */
function isoSemana(fecha: Date): { anio: number; semana: number } {
  const d = new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate()))
  const dow = (d.getUTCDay() + 6) % 7 // lunes = 0
  d.setUTCDate(d.getUTCDate() - dow + 3) // jueves de esta semana
  const primerJueves = new Date(Date.UTC(d.getUTCFullYear(), 0, 4))
  const dowP = (primerJueves.getUTCDay() + 6) % 7
  primerJueves.setUTCDate(primerJueves.getUTCDate() - dowP + 3)
  const semana = 1 + Math.round((d.getTime() - primerJueves.getTime()) / (7 * 86400000))
  return { anio: d.getUTCFullYear(), semana }
}

function dia2iso(d: Date): string {
  return d.toISOString().slice(0, 10)
}

/**
 * Calcula la CURVA S del objeto: acumulados PV (plan), EV (ganado)
 * y AC (costo real) por período, más el certificado acumulado si se
 * aportan las certificaciones del objeto.
 * v1.31.0: `paros` (días de paro técnico) — el peso del plan no se
 * reparte en ellos (la barra no avanza mientras la obra está parada).
 *
 * Distribución del plan: el peso de cada actividad se reparte
 * UNIFORMEMENTE entre sus días contables del plan (inicio→fin).
 * EV se estima repartiendo el valor ganado (peso × % avance) entre
 * la fechaInicioReal (o plan) y la fechaFinReal (u hoy): así la
 * curva real avanza en el tiempo, no salta de golpe.
 */
export function calcularCurvaS(
  actividades: readonly DatosActividad[],
  hoy: Date = hoyNegocio(),
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  granularidad: GranularidadFiltro = 'mes',
  certificaciones: readonly CertificacionPeriodo[] = [],
  red?: RedCPM,
  paros?: ReadonlySet<string>,
): InfoCurvaS {
  const conCostos = actividades.some((a) => (a.costoPlanificado ?? 0) > 0)
  const conReales = actividades.some((a) => (a.costoEjecutado ?? 0) > 0)

  // Plan (PV): [inicio, fin] de cada actividad → peso por período.
  const bucketsPlan = new Map<string, { fecha: Date; etiqueta: string; valor: number }>()
  const acumula = (fecha: Date, valor: number) => {
    if (valor <= 0) return
    const { clave, etiqueta, fecha: f } = clavePeriodo(fecha, granularidad)
    const b = bucketsPlan.get(clave) ?? { fecha: f, etiqueta, valor: 0 }
    b.valor += valor
    bucketsPlan.set(clave, b)
  }

  let pvTotal = 0
  let evHoy = 0
  let acHoy = 0

  for (const a of actividades) {
    if (!tienePlan(a) || a.esHito) continue
    const peso = pesoActividad(a, modalidad, paros)
    pvTotal += peso

    const inicio = aFechaDia(a.fechaInicio) ?? red?.nodos[a.id]?.es ?? null
    const fin = aFechaDia(a.fechaFin) ?? red?.nodos[a.id]?.ef ?? null
    if (!inicio || !fin) continue
    const dur = Math.max(1, diasContablesInclusivos(inicio, fin, modalidad, paros))
    const porDia = peso / dur

    // Distribución uniforme en los días contables [inicio, fin].
    for (const dia of iterarDiasContables(inicio, fin, modalidad, paros)) {
      acumula(dia, porDia)
    }

    // EV y AC: snapshot "a hoy".
    evHoy += (peso * Math.max(0, Math.min(100, a.progreso))) / 100
    acHoy += a.costoEjecutado ?? 0
  }

  // EV en el tiempo: distribuir el valor ganado de cada actividad
  // entre su inicio real (o plan) y su fin real (u hoy).
  const bucketsReal = new Map<string, { fecha: Date; etiqueta: string; valor: number }>()
  const acumulaReal = (fecha: Date, valor: number) => {
    if (valor <= 0) return
    const { clave, etiqueta, fecha: f } = clavePeriodo(fecha, granularidad)
    const b = bucketsReal.get(clave) ?? { fecha: f, etiqueta, valor: 0 }
    b.valor += valor
    bucketsReal.set(clave, b)
  }
  for (const a of actividades) {
    if (!tienePlan(a) || a.esHito) continue
    const peso = pesoActividad(a, modalidad, paros)
    const ganado = (peso * Math.max(0, Math.min(100, a.progreso))) / 100
    if (ganado <= 0) continue
    const desde = aFechaDia(a.fechaInicioReal) ?? aFechaDia(a.fechaInicio) ?? red?.nodos[a.id]?.es
    const hasta = a.terminada && a.fechaFinReal
      ? aFechaDia(a.fechaFinReal)
      : minFecha(hoy, aFechaDia(a.fechaFin) ?? red?.nodos[a.id]?.ef ?? null)
    if (!desde || !hasta || hasta.getTime() <= desde.getTime()) {
      acumulaReal(hoy, ganado) // sin rango: todo a hoy
      continue
    }
    const dur = Math.max(1, diasContablesInclusivos(desde, hasta, modalidad, paros))
    const porDia = ganado / dur
    for (const dia of iterarDiasContables(desde, hasta, modalidad, paros)) {
      acumulaReal(dia, porDia)
    }
  }

  // AC en el tiempo: usar la misma distribución que EV si hay costos
  // reales (proporcional), para que la curva AC avance parecida.
  const bucketsAC = new Map<string, { fecha: Date; etiqueta: string; valor: number }>()
  if (conReales) {
    const factor = evHoy > 0 ? acHoy / evHoy : 0
    for (const [clave, b] of bucketsReal) {
      bucketsAC.set(clave, { ...b, valor: b.valor * factor })
    }
  }

  // Certificaciones acumuladas por período.
  const bucketsCert = new Map<string, { fecha: Date; etiqueta: string; valor: number }>()
  for (const c of certificaciones) {
    const f = aFechaDia(c.fecha)
    if (!f || c.valor <= 0) continue
    const { clave, etiqueta, fecha } = clavePeriodo(f, granularidad)
    const b = bucketsCert.get(clave) ?? { fecha, etiqueta, valor: 0 }
    b.valor += c.valor
    bucketsCert.set(clave, b)
  }

  // Unión de períodos: del primero al último (plan + hoy), en orden.
  const claves = new Set<string>([
    ...bucketsPlan.keys(),
    ...bucketsReal.keys(),
    ...bucketsCert.keys(),
    clavePeriodo(hoy, granularidad).clave,
  ])
  const ordenadas = [...claves].sort()

  let pv = 0
  let ev = 0
  let ac = 0
  let cert = 0
  const puntos: PuntoCurvaS[] = []
  for (const clave of ordenadas) {
    const plan = bucketsPlan.get(clave)
    const real = bucketsReal.get(clave)
    const costo = bucketsAC.get(clave)
    const certB = bucketsCert.get(clave)
    pv += plan?.valor ?? 0
    ev += real?.valor ?? 0
    ac += costo?.valor ?? 0
    cert += certB?.valor ?? 0
    const fecha = plan?.fecha ?? real?.fecha ?? certB?.fecha ?? new Date()
    puntos.push({
      clave,
      etiqueta: plan?.etiqueta ?? real?.etiqueta ?? certB?.etiqueta ?? clave,
      fecha,
      pv: Math.round(pv * 100) / 100,
      ev: Math.round(ev * 100) / 100,
      ac: Math.round(ac * 100) / 100,
      certificado: Math.round(cert * 100) / 100,
    })
  }

  // Métricas a HOY (recortar acumulados al período de hoy).
  let pvHoy = 0
  const claveHoy = clavePeriodo(hoy, granularidad).clave
  for (const p of puntos) {
    if (p.clave > claveHoy) break
    pvHoy = p.pv
  }
  const puntoHoy = puntos.find((p) => p.clave === claveHoy)
  evHoy = puntoHoy?.ev ?? evHoy
  acHoy = conReales ? (puntoHoy?.ac ?? 0) : acHoy

  const spi = pvHoy > 0 ? evHoy / pvHoy : null
  const cpi = acHoy > 0 ? evHoy / acHoy : null
  const unidad = conCostos ? 'CUP' : '% físico'
  let diagnostico: string
  if (puntos.length === 0 || pvTotal === 0) {
    diagnostico = 'Sin actividades con plan: registre actividades para trazar la curva.'
  } else if (spi === null) {
    diagnostico = `Plan acumulado a hoy: 0 ${unidad}. Aún no hay plan consumido a la fecha.`
  } else if (spi >= 1) {
    diagnostico = `En plan o adelantada: SPI ${spi.toFixed(2)} (ejecutado ≥ planificado).`
  } else {
    const deficit = Math.round((1 - spi) * 100)
    diagnostico = `ATRASADA: SPI ${spi.toFixed(2)} — el ejecutado (${unidad}) va ${deficit}% por debajo del plan a hoy.`
  }

  return {
    puntos,
    pvTotal: Math.round(pvTotal * 100) / 100,
    pvHoy: Math.round(pvHoy * 100) / 100,
    evHoy: Math.round(evHoy * 100) / 100,
    acHoy: Math.round(acHoy * 100) / 100,
    certificadoHoy: Math.round(cert * 100) / 100,
    spi,
    cpi,
    conCostos,
    diagnostico,
  }
}

// -------------------------------------------------------------------
// FÍSICO-FINANCIERO MENSUAL (plan/real físico vs financiero)
// -------------------------------------------------------------------

export interface FilaFisicoFinanciero {
  clave: string // 'YYYY-MM'
  etiqueta: string // 'Enero 2026'
  /** Peso planificado del mes, en % del total del plan. */
  planFisicoPct: number
  /** Peso ejecutado estimado del mes, en % del total. */
  realFisicoPct: number
  /** CUP planificados del mes (Σ costo planificado repartido). */
  planFinanciero: number
  /** Certificaciones del mes (CUP realmente certificadas). */
  certificado: number
  /** % plan acumulado al cierre del mes. */
  planAcumuladoPct: number
  /** % real acumulado al cierre del mes. */
  realAcumuladoPct: number
}

export interface InfoFisicoFinanciero {
  filas: FilaFisicoFinanciero[]
  presupuestoTotal: number
  certificadoTotal: number
  /** % ejecución física global (Σ pesos ejecutados / total). */
  fisicoEjecutadoPct: number
  /** % certificado contra presupuesto total. */
  financieroEjecutadoPct: number | null
  conCostos: boolean
  resumen: string
}

/**
 * Físico-financiero MENSUAL: para cada mes, cuánto avance físico se
 * planificó y se ejecutó (en % del total del cronograma) y cuántos
 CUP se planificaron y se CERTIFICARON (vinculación con el módulo
 * de certificaciones del objeto). El "real físico" se estima desde
 * las fechas reales y el % de avance (mismo criterio que la curva).
 * v1.31.0: los días de PARO TÉCNICO no reparten plan ni real.
 */
export function calcularFisicoFinanciero(
  actividades: readonly DatosActividad[],
  certificaciones: readonly CertificacionPeriodo[] = [],
  hoy: Date = hoyNegocio(),
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  red?: RedCPM,
  paros?: ReadonlySet<string>,
): InfoFisicoFinanciero {
  const conCostos = actividades.some((a) => (a.costoPlanificado ?? 0) > 0)

  const planMes = new Map<string, number>() // peso plan por mes
  const realMes = new Map<string, number>() // peso ejecutado por mes
  let totalPeso = 0
  let totalEjecutado = 0

  for (const a of actividades) {
    if (!tienePlan(a) || a.esHito) continue
    const peso = pesoActividad(a, modalidad)
    totalPeso += peso
    const progreso = Math.max(0, Math.min(100, a.progreso))
    totalEjecutado += (peso * progreso) / 100

    const inicio = aFechaDia(a.fechaInicio) ?? red?.nodos[a.id]?.es ?? null
    const fin = aFechaDia(a.fechaFin) ?? red?.nodos[a.id]?.ef ?? null
    if (!inicio || !fin) continue
    const dur = Math.max(1, diasContablesInclusivos(inicio, fin, modalidad))
    const porDia = peso / dur

    for (const dia of iterarDiasContables(inicio, fin, modalidad)) {
      const k = `${dia.getUTCFullYear()}-${String(dia.getUTCMonth() + 1).padStart(2, '0')}`
      planMes.set(k, (planMes.get(k) ?? 0) + porDia)
    }

    // Real: repartir el % ejecutado entre inicio real (o plan) y
    // fin real (u hoy).
    const ganado = (peso * progreso) / 100
    if (ganado > 0) {
      const desde = aFechaDia(a.fechaInicioReal) ?? inicio
      const hasta = a.terminada && a.fechaFinReal ? aFechaDia(a.fechaFinReal) : minFecha(hoy, fin)
      const finReal = hasta ?? hoy
      const desdeReal = desde ?? finReal
      if (finReal.getTime() <= desdeReal.getTime()) {
        const k = `${hoy.getUTCFullYear()}-${String(hoy.getUTCMonth() + 1).padStart(2, '0')}`
        realMes.set(k, (realMes.get(k) ?? 0) + ganado)
      } else {
        const durReal = Math.max(1, diasContablesInclusivos(desdeReal, finReal, modalidad))
        const porDiaR = ganado / durReal
        for (const dia of iterarDiasContables(desdeReal, finReal, modalidad)) {
          const k = `${dia.getUTCFullYear()}-${String(dia.getUTCMonth() + 1).padStart(2, '0')}`
          realMes.set(k, (realMes.get(k) ?? 0) + porDiaR)
        }
      }
    }
  }

  // Certificaciones por mes (por la fecha de la certificación).
  const certMes = new Map<string, number>()
  let certificadoTotal = 0
  for (const c of certificaciones) {
    const f = aFechaDia(c.fecha)
    if (!f || c.valor <= 0) continue
    const k = `${f.getUTCFullYear()}-${String(f.getUTCMonth() + 1).padStart(2, '0')}`
    certMes.set(k, (certMes.get(k) ?? 0) + c.valor)
    certificadoTotal += c.valor
  }

  // Meses: unión plan + cert + mes actual, en orden.
  const claves = new Set<string>([...planMes.keys(), ...certMes.keys()])
  claves.add(`${hoy.getUTCFullYear()}-${String(hoy.getUTCMonth() + 1).padStart(2, '0')}`)
  const MESES_LARGOS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

  let planAcum = 0
  let realAcum = 0
  const presupuestoTotal = totalPeso
  const filas: FilaFisicoFinanciero[] = []
  for (const clave of [...claves].sort()) {
    const [yStr, mStr] = clave.split('-')
    const y = Number(yStr)
    const m = Number(mStr) - 1
    const planMesValor = planMes.get(clave) ?? 0
    const realMesValor = realMes.get(clave) ?? 0
    planAcum += planMesValor
    realAcum += realMesValor
    filas.push({
      clave,
      etiqueta: `${MESES_LARGOS[m]} ${y}`,
      planFisicoPct: totalPeso > 0 ? Math.round((planMesValor / totalPeso) * 1000) / 10 : 0,
      realFisicoPct: totalPeso > 0 ? Math.round((realMesValor / totalPeso) * 1000) / 10 : 0,
      planFinanciero: conCostos ? Math.round(planMesValor * 100) / 100 : 0,
      certificado: Math.round((certMes.get(clave) ?? 0) * 100) / 100,
      planAcumuladoPct: totalPeso > 0 ? Math.round((planAcum / totalPeso) * 1000) / 10 : 0,
      realAcumuladoPct: totalPeso > 0 ? Math.round((realAcum / totalPeso) * 1000) / 10 : 0,
    })
  }

  const fisicoEjecutadoPct = totalPeso > 0 ? Math.round((totalEjecutado / totalPeso) * 1000) / 10 : 0
  const financieroEjecutadoPct =
    conCostos && presupuestoTotal > 0
      ? Math.round((certificadoTotal / presupuestoTotal) * 1000) / 10
      : null

  let resumen: string
  if (totalPeso === 0) {
    resumen = 'Sin actividades planificadas: no hay plan físico que comparar.'
  } else if (!conCostos) {
    resumen = `Avance físico ${fisicoEjecutadoPct}% del plan. Sin costos planificados: asigne costos a las actividades para el análisis financiero.`
  } else {
    resumen = `Físico ${fisicoEjecutadoPct}% · Certificado ${certificadoTotal.toLocaleString('es-CU')} CUP de ${presupuestoTotal.toLocaleString('es-CU')} CUP planificados${financieroEjecutadoPct !== null ? ` (${financieroEjecutadoPct}%)` : ''}.`
  }

  return {
    filas,
    presupuestoTotal: Math.round(presupuestoTotal * 100) / 100,
    certificadoTotal: Math.round(certificadoTotal * 100) / 100,
    fisicoEjecutadoPct,
    financieroEjecutadoPct,
    conCostos,
    resumen,
  }
}

// -------------------------------------------------------------------
// PARSER DE IMPORTACIÓN (texto flexible y filas de Excel)
// -------------------------------------------------------------------

/** Una fila de cronograma importada (aún sin validar del todo). */
export interface FilaImportada {
  codigo?: string | null
  nombre: string
  fechaInicio: string | null // ISO 'YYYY-MM-DD' o null
  fechaFin: string | null
  duracionDias: number | null
  costoPlanificado: number | null
  responsable?: string | null
  progreso: number | null
  esHito?: boolean
  /** Advertencia de por qué la fila quedó incompleta. */
  advertencia?: string
}

/**
 * Parsea una fecha en los formatos habituales de Cuba y Excel:
 * 'YYYY-MM-DD', 'DD/MM/YYYY', 'DD-MM-YYYY', 'DD.MM.YYYY',
 * 'YYYY/MM/DD', 'DD/MM/YY', serial de Excel (número ≥ 40000),
 * 'Ene 2026'/'Enero 2026' (solo mes: día 1).
 *
 * `diaPrimero` (v1.30.0): cómo interpretar '03/04/2026' cuando día
 * y mes son ambos ≤ 12. Por defecto (Cuba) día-primero → 3 de
 * abril. Con false (formato americano) mes-primero → 4 de marzo.
 * Cuando uno de los dos supera 12 se autocorrige sin importar la
 * bandera: 25/01 siempre es 25 de enero.
 */
export function parsearFechaFlex(valor: unknown, diaPrimero = true): string | null {
  if (valor === null || valor === undefined || valor === '') return null
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return dia2iso(new Date(Date.UTC(valor.getUTCFullYear(), valor.getUTCMonth(), valor.getUTCDate())))
  }
  if (typeof valor === 'number' && Number.isFinite(valor)) {
    // Serial de Excel: días desde 1899-12-30.
    if (valor > 20000 && valor < 80000) {
      const ms = Math.round((valor - 25569) * 86400000) // 25569 = días hasta epoch
      return dia2iso(new Date(ms))
    }
    return null
  }
  const s = String(valor).trim()
  if (!s) return null

  // ISO puro.
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s)
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
  m = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(s)
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`

  // DD/MM/YYYY · DD-MM-YYYY · DD.MM.YYYY · DD/MM/YY.
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(s)
  if (m) {
    let d = Number(m[1])
    let mes = Number(m[2])
    let y = Number(m[3])
    if (y < 100) y += y > 50 ? 1900 : 2000
    // v1.30.0: si uno de los dos supera 12, se autocorrige (25/01
    // es 25 de enero venga de donde venga). Ambos ≤ 12: decide la
    // bandera diaPrimero (Cuba: día-primero; EEUU: mes-primero).
    if (mes > 12 && d <= 12) {
      const tmp = d
      d = mes
      mes = tmp
    } else if (d > 12 && mes <= 12) {
      // ya está bien (d es el día grande)
    } else if (!diaPrimero && d <= 12 && mes <= 12) {
      const tmp = d
      d = mes
      mes = tmp
    }
    if (mes >= 1 && mes <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    }
    // Quizá es YYYY-DD-MM invertido: intentarlo.
    if (m[3].length === 4 && d >= 1 && d <= 12 && mes >= 1 && mes <= 31) {
      return `${Number(m[3])}-${String(d).padStart(2, '0')}-${String(mes).padStart(2, '0')}`
    }
    return null
  }

  // 'Ene 2026', 'Enero 26', 'ene-2026'.
  const lower = s.toLowerCase()
  const mMes = /^([a-záéíóú]{3,10})[\s-]*(\d{2,4})$/i.exec(lower)
  if (mMes) {
    const nombre = mMes[1]
    const mes = MESES_CORTOS.findIndex((x) => nombre.startsWith(x.toLowerCase().slice(0, 3)))
    let y = Number(mMes[2])
    if (y < 100) y += 2000
    if (mes >= 0) return `${y}-${String(mes + 1).padStart(2, '0')}-01`
  }

  // Fecha completa con hora: quedarnos con la parte fecha.
  if (/^\d{4}-\d{1,2}-\d{1,2}[T ]/.test(s)) return parsearFechaFlex(s.slice(0, 10), diaPrimero)
  return null
}

/** Parsea un número con formato cubano/español: '1.234,56', '1234.56', '$ 1200'. */
export function parsearNumeroFlex(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === '') return null
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null
  let s = String(valor).trim().replace(/[^\d.,-]/g, '')
  if (!s || s === '-') return null
  const tieneComa = s.includes(',')
  const tienePunto = s.includes('.')
  if (tieneComa && tienePunto) {
    // El último separador es el decimal.
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
  } else if (tieneComa) {
    s = s.replace(',', '.') // coma decimal única
  }
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** Parsea una duración: '15', '15d', '15 días', '3 semanas' (→ 18 háb.). */
export function parsearDuracionFlex(valor: unknown, modalidad?: ModalidadDiasPlazo): number | null {
  if (valor === null || valor === undefined || valor === '') return null
  if (typeof valor === 'number' && Number.isFinite(valor)) return Math.round(valor)
  const s = String(valor).trim().toLowerCase()
  const m = /^(\d+(?:[.,]\d+)?)\s*(d|días?|dias?|día|c|cal|calendar(?:io)?s?)?$/.exec(s)
  if (m) return Math.round(Number(m[1].replace(',', '.')))
  const mS = /^(\d+(?:[.,]\d+)?)\s*(sem|semanas?)$/.exec(s)
  if (mS) {
    const factor = modalidad ? diasPorSemana(modalidad) : 6
    return Math.round(Number(mS[1].replace(',', '.')) * factor)
  }
  const n = parsearNumeroFlex(s)
  return n !== null ? Math.round(n) : null
}

/** Parsea un porcentaje: '50%', '0.5' (fracción), '50'. */
export function parsearPorcentajeFlex(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === '') return null
  if (typeof valor === 'number') {
    if (valor <= 1) return valor * 100 // fracción
    return Math.min(100, valor)
  }
  const s = String(valor).trim().replace('%', '').trim()
  const n = parsearNumeroFlex(s)
  if (n === null) return null
  if (n <= 1 && /\d/.test(s) && s.startsWith('0')) return n * 100
  return Math.min(100, Math.max(0, n))
}

/**
 * Divide una línea de texto en campos, tolerando separadores:
 * '|', tabulación, 2+ espacios o (último recurso) espacio simple.
 * Los campos vacíos se descartan: no aportan información al
 * clasificador por tipo.
 */
function partirLinea(linea: string): string[] {
  const limpia = linea.trim()
  let partes: string[]
  if (limpia.includes('|')) partes = limpia.split('|')
  else if (limpia.includes('\t')) partes = limpia.split('\t')
  else {
    const porEspacios = limpia.split(/\s{2,}/)
    partes = porEspacios.length > 1 ? porEspacios : limpia.split(/\s+/)
  }
  return partes.map((c) => c.trim()).filter((c) => c !== '')
}

/**
 * Parser de texto pegado (imagen asistida o digitación rápida):
 * cada línea es una actividad. Solo el nombre es obligatorio; las
 * magnitudes se detectan por TIPO, de derecha a izquierda:
 *   [código?] nombre... [fecha] [fecha] [N d | N sem] [costo] [N%]
 * Ejemplos que pega y entiende:
 *   A-1 | Excavación | 05/01/2026 | 20/01/2026 | | | 50%
 *   A-2 Cimentación y zapatas 21/01/2026 45d 120000
 *   M-1 Hito: fundación terminada 05/03/2026
 *   Limpieza final 15
 * Los números "pelados" solo cuentan como plan si están AL FINAL de
 * la línea (derecha): así "Piso 2 losa" se importa como nombre
 * completo y no rompe el importador.
 */
export function parsearFilasTexto(
  texto: string,
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
): FilaImportada[] {
  const filas: FilaImportada[] = []
  for (const linea of texto.split(/\r?\n/)) {
    const limpia = linea.trim()
    if (!limpia || /^[-=_]{3,}$/.test(limpia)) continue
    const partes = partirLinea(limpia)
    if (partes.length === 0) continue

    const esPorcentaje = (s: string) => /^(\d{1,3}|100)\s*%$/.test(s) || /^%\s*(\d{1,3}|100)$/.test(s)
    const esDuracion = (s: string) => /^\d+(?:[.,]\d+)?\s*(d|d[ií]as?|dias?|c|cal|calendarios?|sem|semanas?)$/i.test(s)
    const esNumero = (s: string) => parsearNumeroFlex(s) !== null && /\d/.test(s) && !esPorcentaje(s) && !esDuracion(s)
    const esFecha = (s: string) => parsearFechaFlex(s) !== null

    // 1) Código: primer campo corto tipo A-1 / III-04 / 1.2.
    let resto = [...partes]
    const primer = resto[0] ?? ''
    let codigo: string | null = null
    if (
      resto.length > 1 &&
      primer.length <= 8 &&
      /^[A-Za-z]?\d{0,3}[-.]\d{1,3}[a-zA-Z]?$|^\d{1,3}[a-zA-Z]?$|^[IVXLC]+[-.]?\d{0,3}$/.test(primer) &&
      !esFecha(primer) &&
      !esPorcentaje(primer)
    ) {
      // Solo es código si el SEGUNDO campo no es numérico (si no,
      // probablemente es una duración o el nombre en sí).
      const segundo = resto[1] ?? ''
      if (!esNumero(segundo)) {
        codigo = primer
        resto = resto.slice(1)
      }
    }

    // 2) Plan tokens: escanear de DERECHA a IZQUIERDA mientras el
    // campo sea fecha, número, % o duración con sufijo.
    const planTokens: string[] = []
    for (let i = resto.length - 1; i >= 0; i--) {
      const t = resto[i] as string
      if (esFecha(t) || esPorcentaje(t) || esDuracion(t) || esNumero(t)) {
        planTokens.unshift(t)
      } else {
        break
      }
    }
    const nombreTokens = resto.slice(0, resto.length - planTokens.length)

    const fila: FilaImportada = {
      codigo,
      nombre: nombreTokens.join(' ').trim(),
      fechaInicio: null,
      fechaFin: null,
      duracionDias: null,
      costoPlanificado: null,
      responsable: null,
      progreso: null,
    }

    // 3) Clasificar los plan tokens en orden.
    const fechas: string[] = []
    const numeros: number[] = []
    for (const t of planTokens) {
      const f = parsearFechaFlex(t)
      if (f) {
        fechas.push(f)
        continue
      }
      if (esPorcentaje(t)) {
        fila.progreso = parsearPorcentajeFlex(t)
        continue
      }
      if (esDuracion(t)) {
        fila.duracionDias = parsearDuracionFlex(t, modalidad)
        continue
      }
      const n = parsearNumeroFlex(t)
      if (n !== null) numeros.push(n)
    }
    if (fechas.length >= 1) fila.fechaInicio = fechas[0]
    if (fechas.length >= 2) fila.fechaFin = fechas[1]

    // Números pelados: sin fechas → [dur, costo]; con fechas → costo.
    if (numeros.length > 0) {
      if (fechas.length === 0 && fila.duracionDias === null) {
        fila.duracionDias = Math.round(numeros[0] as number)
        if (numeros.length > 1) fila.costoPlanificado = numeros[numeros.length - 1]
      } else {
        fila.costoPlanificado = numeros[numeros.length - 1] ?? null
      }
    }

    // 4) Hito: el nombre lo delata.
    if (/^hito\b|hito[:\s]|\bhito\b/i.test(fila.nombre)) {
      fila.esHito = true
      fila.duracionDias = null
      // Un hito con par de fechas usa la primera como fecha del hito.
      if (fila.fechaFin) {
        fila.fechaInicio = fila.fechaFin
        fila.fechaFin = null
      }
    }

    if (!fila.nombre) {
      fila.advertencia = 'No se detectó el nombre de la actividad.'
    } else if (!fila.fechaInicio && !fila.fechaFin && !fila.duracionDias) {
      fila.advertencia = 'Sin fechas ni duración: se importará como actividad pendiente de planificar.'
    }
    if (fila.fechaInicio && fila.fechaFin && fila.fechaFin < fila.fechaInicio) {
      const tmp = fila.fechaFin
      fila.fechaFin = fila.fechaInicio
      fila.fechaInicio = tmp
      fila.advertencia = 'Las fechas venían invertidas y se reordenaron.'
    }
    filas.push(fila)
  }
  return filas
}

/**
 * Mapeo de columnas de un Excel: detecta por el ENCABEZADO qué
 * columna es nombre, código, fechas, duración, costo, avance y
 * responsable. Devuelve índices (null = no encontrada).
 */
export interface MapaColumnas {
  nombre: number
  codigo: number | null
  inicio: number | null
  fin: number | null
  duracion: number | null
  costo: number | null
  responsable: number | null
  progreso: number | null
  /** true si detectó al menos la columna de nombre. */
  valido: boolean
}

export function mapearColumnasExcel(encabezados: readonly string[]): MapaColumnas {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
  const busca = (patrones: RegExp[]): number | null => {
    for (let i = 0; i < encabezados.length; i++) {
      const h = norm(encabezados[i] ?? '')
      if (patrones.some((p) => p.test(h))) return i
    }
    return null
  }
  const nombre =
    busca([/actividad|tarea|concepto|descripcion|partida|elemento|obra/]) ??
    busca([/^nombre/]) ?? 0
  const mapa: MapaColumnas = {
    nombre,
    codigo: busca([/^cod|^no\.?$|codigo|c[oó]digo/]),
    inicio: busca([/inicio|comienza|empieza|start/i]),
    fin: busca([/fin|termina|culmina|vence|entrega|end/i]),
    duracion: busca([/durac|duracion|dias|d[ií]as|plazo/]),
    costo: busca([/costo|importe|valor|monto|presupuesto|precio|cup|financiero/]),
    responsable: busca([/responsable|ejecutor|brigada|cuadrilla/]),
    progreso: busca([/avance|progreso|porciento|%|ejecutado/]),
    valido: nombre >= 0,
  }
  return mapa
}

/** Normaliza una fila de Excel (array de celdas) a FilaImportada. */
export function filaDesdeExcel(
  celdas: readonly unknown[],
  mapa: MapaColumnas,
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
): FilaImportada {
  const val = (i: number | null): unknown => (i === null ? null : celdas[i])
  const fila: FilaImportada = {
    codigo: val(mapa.codigo) != null && String(val(mapa.codigo)).trim() !== '' ? String(val(mapa.codigo)).trim() : null,
    nombre: String(val(mapa.nombre) ?? '').trim(),
    fechaInicio: parsearFechaFlex(val(mapa.inicio)),
    fechaFin: parsearFechaFlex(val(mapa.fin)),
    duracionDias: parsearDuracionFlex(val(mapa.duracion), modalidad),
    costoPlanificado: parsearNumeroFlex(val(mapa.costo)),
    responsable: val(mapa.responsable) != null ? String(val(mapa.responsable)).trim() || null : null,
    progreso: parsearPorcentajeFlex(val(mapa.progreso)),
  }
  if (!fila.nombre) fila.advertencia = 'Fila sin nombre: se descartará.'
  if (fila.fechaInicio && fila.fechaFin && fila.fechaFin < fila.fechaInicio) {
    const tmp = fila.fechaFin
    fila.fechaFin = fila.fechaInicio
    fila.fechaInicio = tmp
    fila.advertencia = 'Fechas invertidas: se reordenaron.'
  }
  return fila
}

// -------------------------------------------------------------------
// CONSOLIDACIÓN MULTI-OBJETO — RADAR DE OBRA (v1.34.0)
// -------------------------------------------------------------------

/**
 * Semáforo de un objeto dentro del radar de la obra:
 *   - 'sin-plan'  · aún no tiene actividades registradas.
 *   - 'ok'        · tiene cronograma y ninguna alerta que cuente.
 *   - 'atencion'  · hay alertas warning (avance lento, vencidas no
 *                   críticas, sin comenzar…): mirarlo hoy.
 *   - 'critico'   · hay alertas danger (ruta crítica atrasada o
 *                   pronóstico fuera del plazo): la obra entera lo nota.
 */
export type EstadoObjetoRadar = 'sin-plan' | 'ok' | 'atencion' | 'critico'

/** El cronograma de UN objeto, resumido para verlo de un vistazo. */
export interface ResumenCronogramaObjeto {
  objetoId: string
  nombre: string
  estado: EstadoObjetoRadar
  /** Actividades vivas (incluye hitos). */
  totalActividades: number
  terminadas: number
  atrasadas: number
  criticasAtrasadas: number
  /** Debían comenzar y no hay ejecución registrada. */
  sinComenzarVencidas: number
  /** Promedio de progreso de las actividades con plan (sin hitos). */
  avanceFisico: number | null
  /** Inicio del plan del objeto (ES más temprana de la red). */
  inicioPlan: Date | null
  finPlan: Date | null
  finPronostico: Date | null
  /** Fin del plazo del objeto (fechaFin del objeto). */
  finPlazo: Date | null
  /** Días contables que el pronóstico se pasa del plazo (≥ 0). */
  desvioPlazoDias: number | null
  alertasDanger: number
  alertasWarning: number
  /** Títulos de las alertas que cuentan (danger/warning), la más
   *  grave primero — para el tooltip y la notificación. */
  titulosAlertas: string[]
}

/** La obra completa vista desde arriba: todos sus objetos de una vez. */
export interface ConsolidadoCronograma {
  objetos: ResumenCronogramaObjeto[]
  /** Objetos con actividades registradas. */
  conPlan: number
  objetosCriticos: number
  objetosAtencion: number
  totalAtrasadas: number
  totalCriticasAtrasadas: number
  totalAlertasDanger: number
  totalAlertasWarning: number
  /** Promedio de progreso de TODAS las actividades con plan (sin
   *  hitos) de la obra — el avance físico global. */
  avanceFisico: number | null
  inicioPlan: Date | null
  finPlan: Date | null
  finPronostico: Date | null
  /** Mayor desvío contra el plazo entre los objetos (solo > 0). */
  desvioPlazoDias: number | null
  /** Frase-resumen para la cabecera del radar. */
  resumen: string
}

/**
 * CONSOLIDA los cronogramas de TODOS los objetos de una obra en un
 * solo vistazo (el radar): ejecuta el motor completo de cada objeto
 * — red CPM, atrasos, pronóstico y alertas — y lo resume a un
 * semáforo por objeto más los agregados de la obra.
 *
 * Reutiliza exactamente el mismo motor que ve el usuario dentro de
 * cada cronograma: mismo cálculo, misma verdad. La comparación de
 * línea base queda fuera (es un diálogo por objeto, no un radar).
 */
export function consolidarCronogramas(
  entradas: {
    objetos: readonly {
      objetoId: string
      nombre: string
      actividades: readonly DatosActividad[]
      dependencias?: readonly DatosDependencia[]
      plazo?: PlazoObjeto | null
      paros?: ReadonlySet<string>
    }[]
    modalidad?: ModalidadDiasPlazo
    hoy?: Date
  },
): ConsolidadoCronograma {
  const modalidad = entradas.modalidad ?? MODALIDAD_DIAS_POR_DEFECTO
  const hoy = entradas.hoy ?? hoyNegocio()
  const dmy = (f: Date | null) =>
    f ? `${f.getUTCDate()}/${f.getUTCMonth() + 1}` : '—'

  const objetos: ResumenCronogramaObjeto[] = entradas.objetos.map((o) => {
    const sinPlan: ResumenCronogramaObjeto = {
      objetoId: o.objetoId,
      nombre: o.nombre,
      estado: 'sin-plan',
      totalActividades: 0,
      terminadas: 0,
      atrasadas: 0,
      criticasAtrasadas: 0,
      sinComenzarVencidas: 0,
      avanceFisico: null,
      inicioPlan: null,
      finPlan: null,
      finPronostico: null,
      finPlazo: null,
      desvioPlazoDias: null,
      alertasDanger: 0,
      alertasWarning: 0,
      titulosAlertas: [],
    }
    if (o.actividades.length === 0) return sinPlan

    const paros = o.paros
    const red = calcularRedCPM(o.actividades, o.dependencias ?? [], modalidad, hoy, paros)
    const infos: Record<string, InfoAtrasoActividad> = {}
    for (const a of o.actividades) {
      infos[a.id] = calcularAtrasoActividad(a, hoy, modalidad, red.nodos[a.id], paros)
    }
    const pronostico = calcularPronostico(o.actividades, red, hoy, modalidad, paros, o.plazo ?? null)
    const alertas = construirAlertas({ actividades: o.actividades, infos, red, pronostico, comparacionBase: null })

    const relevantes = alertas.filter((x) => x.severidad !== 'info')
    const danger = alertas.filter((x) => x.severidad === 'danger').length
    const warning = alertas.filter((x) => x.severidad === 'warning').length

    // Conteos del semáforo (misma semántica que el panel).
    let atrasadas = 0
    let criticasAtrasadas = 0
    for (const a of o.actividades) {
      const i = infos[a.id]
      const critica = i?.critica || red.nodos[a.id]?.critica || false
      if (i?.atrasada) {
        atrasadas++
        if (critica) criticasAtrasadas++
      }
    }

    // Avance físico: promedio simple del progreso de las actividades
    // CON plan (sin hitos) — el mismo «progresoPromedio» del panel.
    const conPlan = o.actividades.filter((a) => !a.esHito && tienePlan(a))
    const avanceFisico =
      conPlan.length > 0
        ? conPlan.reduce((s, a) => s + Math.max(0, Math.min(100, a.progreso)), 0) / conPlan.length
        : null

    return {
      objetoId: o.objetoId,
      nombre: o.nombre,
      estado: danger > 0 ? 'critico' : warning > 0 ? 'atencion' : 'ok',
      totalActividades: o.actividades.length,
      terminadas: o.actividades.filter((a) => a.terminada).length,
      atrasadas,
      criticasAtrasadas,
      sinComenzarVencidas: alertas.filter((x) => x.titulo.startsWith('Sin comenzar')).length,
      avanceFisico: avanceFisico !== null ? Math.round(avanceFisico * 10) / 10 : null,
      inicioPlan: red.inicioProyecto,
      finPlan: pronostico.finPlan,
      finPronostico: pronostico.finPronostico,
      finPlazo: pronostico.finPlazo,
      desvioPlazoDias: pronostico.desvioPlazoDias,
      alertasDanger: danger,
      alertasWarning: warning,
      titulosAlertas: relevantes.map((x) => x.titulo),
    }
  })

  // --- Agregados de la obra. ---
  const conPlan = objetos.filter((o) => o.totalActividades > 0)
  let inicioPlanMin: Date | null = null
  let finPlanMax: Date | null = null
  let finPronMax: Date | null = null
  let desvioMax: number | null = null
  let sumaProgreso = 0
  let conAvance = 0
  for (const o of conPlan) {
    inicioPlanMin = minFecha(inicioPlanMin, o.inicioPlan)
    finPlanMax = maxFecha(finPlanMax, o.finPlan)
    finPronMax = maxFecha(finPronMax, o.finPronostico)
    if (o.desvioPlazoDias !== null && o.desvioPlazoDias > 0) {
      desvioMax = Math.max(desvioMax ?? 0, o.desvioPlazoDias)
    }
  }
  // Avance global: sobre las actividades (no sobre los promedios de
  // los objetos) para que un objeto grande pese lo que le toca.
  for (const o of entradas.objetos) {
    for (const a of o.actividades) {
      if (a.esHito || !tienePlan(a)) continue
      sumaProgreso += Math.max(0, Math.min(100, a.progreso))
      conAvance++
    }
  }
  const avanceFisico =
    conAvance > 0 ? Math.round((sumaProgreso / conAvance) * 10) / 10 : null

  const objetosCriticos = objetos.filter((o) => o.estado === 'critico').length
  const objetosAtencion = objetos.filter((o) => o.estado === 'atencion').length
  const totalAtrasadas = conPlan.reduce((s, o) => s + o.atrasadas, 0)
  const totalCriticasAtrasadas = conPlan.reduce((s, o) => s + o.criticasAtrasadas, 0)
  const totalAlertasDanger = conPlan.reduce((s, o) => s + o.alertasDanger, 0)
  const totalAlertasWarning = conPlan.reduce((s, o) => s + o.alertasWarning, 0)

  let resumen: string
  if (conPlan.length === 0) {
    resumen = 'Ningún objeto de la obra tiene actividades registradas todavía.'
  } else if (objetosCriticos > 0) {
    const primero = objetos.find((o) => o.estado === 'critico')
    const otros = objetosCriticos - 1
    resumen =
      `${objetosCriticos === 1 ? `«${primero?.nombre}» está` : `${objetosCriticos} objetos están`} en riesgo` +
      (otros > 0 ? ` (${otros} más)` : '') +
      `: ruta crítica atrasada o pronóstico fuera del plazo. Fin pronosticado de la obra: ${dmy(finPronMax)}.`
  } else if (objetosAtencion > 0) {
    resumen = `${objetosAtencion} ${objetosAtencion === 1 ? 'objeto necesita' : 'objetos necesitan'} atención (avances lentos o pendientes); el resto va en orden. Fin pronosticado: ${dmy(finPronMax)}.`
  } else if (finPronMax) {
    resumen = `Los ${conPlan.length} cronogramas van en orden: fin pronosticado de la obra ${dmy(finPronMax)}${avanceFisico !== null ? ` con un avance físico de ${Math.round(avanceFisico)} %` : ''}.`
  } else {
    resumen = `Hay ${conPlan.length} objeto(s) con actividades, pero sin plan suficiente para pronosticar.`
  }

  return {
    objetos,
    conPlan: conPlan.length,
    objetosCriticos,
    objetosAtencion,
    totalAtrasadas,
    totalCriticasAtrasadas,
    totalAlertasDanger,
    totalAlertasWarning,
    avanceFisico,
    inicioPlan: inicioPlanMin,
    finPlan: finPlanMax,
    finPronostico: finPronMax,
    desvioPlazoDias: desvioMax,
    resumen,
  }
}

