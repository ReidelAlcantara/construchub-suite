// ===================================================================
// DOMINIO: Expediente de Obra — conformación documental (v1.35.0)
// ===================================================================
// Motor puro (sin BD, sin React) que estructura el EXPEDIENTE
// DIGITAL de cada objeto de obra según el proceso inversionista
// cubano y calcula su estado de conformación.
//
// Marco normativo cubano que ampara el expediente:
//   - Decreto No. 327 de 2014 "Reglamento del Proceso Inversionista"
//     (Gaceta Oficial No. 5 Extraordinaria, 23 de enero de 2015):
//     define los roles (inversionista, constructor, explotador) y el
//     ciclo preinversión → ejecución → explotación.
//   - Resolución No. 742 de 2000 del MICONS "Reglamento del Libro
//     de Obra" (GOC-2000-850-O61): registro de la actividad que se
//     desarrolla en la ejecución de la obra.
//   - NC 1134:2012: cartas límites por especialidad (ya implementada).
//   - Resolución No. 240 de 2023 del MICONS: Regulación de la
//     Construcción (marco general de la actividad constructiva).
//
// El expediente se organiza en 5 FASES:
//   F1 SELECCIÓN DEL CONTRATISTA: solicitudes de oferta a mínimo 3
//      constructores (una ACEPTADA, el resto NEGATIVAS, todas con su
//      documento anexo) y comunicaciones de aceptación/negación del
//      inversionista. (v1.36.0: la antigua "Solicitud de Servicio"
//      desaparece — es el mismo documento que la Solicitud de Oferta.)
//   F2 CONTRATACIÓN: contrato de ejecución de obra (anexo PDF/foto)
//      y dictámenes técnicos (negativos repetibles hasta el
//      aprobatorio que cierra el ciclo).
//   F3 DESIGNACIÓN E INICIO: representantes designados (inversionista
//      + constructor), acta de inicio de los trabajos y libro de obra
//      (registro de anotaciones con folio).
//   F4 EJECUCIÓN: certificaciones de obra, actas de revisión de
//      certificaciones (aprobatorias/negativas), actas de trabajos
//      ocultos, actas de paralización.
//   F5 TERMINACIÓN Y ENTREGA: acta de terminación emitida por el
//      constructor y acta de terminación y entrega del inversionista
//      al explotador (cadena hotelera).
//
// Compartido web + escritorio (espejo desktop/src/domain).
// ===================================================================

import type {
  EstadoOferta,
  ResultadoDocumento,
  TipoDocumentoExpediente,
} from './types'

// -------------------------------------------------------------------
// Fases del expediente
// -------------------------------------------------------------------

export type FaseExpediente =
  | 'SELECCION_CONTRATISTA'
  | 'CONTRATACION'
  | 'DESIGNACION_INICIO'
  | 'EJECUCION'
  | 'TERMINACION_ENTREGA'

export interface InfoFase {
  clave: FaseExpediente
  numero: number
  titulo: string
  tituloCorto: string
  descripcion: string
  legalRef: string
}

export const FASES_EXPEDIENTE: InfoFase[] = [
  {
    clave: 'SELECCION_CONTRATISTA',
    numero: 1,
    titulo: 'Fase 1 — Selección del Contratista',
    tituloCorto: 'Selección del contratista',
    descripcion:
      'El inversionista presenta la Solicitud de Oferta a un mínimo de tres constructores; ' +
      'selecciona la oferta que más le convenga (ACEPTADA) y las demás quedan como NEGATIVAS, ' +
      'bien identificadas. A partir de la oferta aceptada comienza la conformación del expediente.',
    legalRef: 'Decreto 327/2014 — Reglamento del Proceso Inversionista',
  },
  {
    clave: 'CONTRATACION',
    numero: 2,
    titulo: 'Fase 2 — Contratación',
    tituloCorto: 'Contratación',
    descripcion:
      'Contrato de ejecución de obra anexado (PDF o foto) y dictámenes técnicos sobre la oferta ' +
      'de contrato: pueden ser varios NEGATIVOS hasta solventar los problemas detectados y un ' +
      'APROBATORIO cuando todo está correcto.',
    legalRef: 'Decreto 327/2014 · Res. 240/2023 MICONS (Regulación de la Construcción)',
  },
  {
    clave: 'DESIGNACION_INICIO',
    numero: 3,
    titulo: 'Fase 3 — Designación e Inicio',
    tituloCorto: 'Designación e inicio',
    descripcion:
      'Documentos de representantes designados para la atención y control del objeto (uno por el ' +
      'inversionista y uno por el constructor), acta de inicio de los trabajos y apertura del ' +
      'Libro de Obra para las anotaciones de la ejecución.',
    legalRef: 'Res. 742/2000 MICONS — Reglamento del Libro de Obra (GOC-2000-850-O61)',
  },
  {
    clave: 'EJECUCION',
    numero: 4,
    titulo: 'Fase 4 — Ejecución',
    tituloCorto: 'Ejecución',
    descripcion:
      'Certificaciones de obra, actas de revisión de certificaciones (aprobatorias o negativas ' +
      'como proceda), actas de trabajos ocultos y actas de paralización de la obra.',
    legalRef: 'Decreto 327/2014 · Res. 742/2000 MICONS',
  },
  {
    clave: 'TERMINACION_ENTREGA',
    numero: 5,
    titulo: 'Fase 5 — Terminación y Entrega',
    tituloCorto: 'Terminación y entrega',
    descripcion:
      'Acta de terminación de la obra emitida por el constructor y acta de terminación y entrega ' +
      'de la obra emitida por el inversionista hacia el explotador (cadena hotelera).',
    legalRef: 'Decreto 327/2014 — Reglamento del Proceso Inversionista',
  },
]

// -------------------------------------------------------------------
// Catálogo de tipos de documento (etiquetas + fase + evaluativo)
// -------------------------------------------------------------------

export interface InfoTipoDocumento {
  etiqueta: string
  descripcion: string
  fase: FaseExpediente
  /** El documento lleva resultado APROBATORIO/NEGATIVO. */
  evaluativo: boolean
  /** Documento de la conformación (vs. complementario de apoyo). */
  conformacion: boolean
}

export const CATALOGO_TIPOS_DOCUMENTO: Record<TipoDocumentoExpediente, InfoTipoDocumento> = {
  CONTRATO: {
    etiqueta: 'Contrato',
    descripcion: 'Ejemplar o copia del contrato (histórico; el contrato principal vive en la Fase 2).',
    fase: 'CONTRATACION', evaluativo: false, conformacion: false,
  },
  SOLICITUD_TRABAJO: {
    etiqueta: 'Solicitud de trabajo',
    descripcion: 'Histórico: reemplazado por las Solicitudes de Oferta de la Fase 1 (v1.36.0).',
    fase: 'SELECCION_CONTRATISTA', evaluativo: false, conformacion: false,
  },
  CERTIFICACION: {
    etiqueta: 'Certificación',
    descripcion: 'Certificación de obra (las certificaciones vivas están en el módulo Certificaciones).',
    fase: 'EJECUCION', evaluativo: false, conformacion: false,
  },
  ACTA_INICIO: {
    etiqueta: 'Acta de inicio',
    descripcion: 'Acta de inicio de los trabajos.',
    fase: 'DESIGNACION_INICIO', evaluativo: false, conformacion: true,
  },
  ACTA_INSPECCION: {
    etiqueta: 'Acta de inspección',
    descripcion: 'Acta de inspección de la obra.',
    fase: 'EJECUCION', evaluativo: false, conformacion: false,
  },
  ACTA_ENTREGA_RECEPCION: {
    etiqueta: 'Acta de entrega y recepción',
    descripcion: 'Acta de entrega y recepción (histórico; la entrega al explotador vive en la Fase 5).',
    fase: 'TERMINACION_ENTREGA', evaluativo: false, conformacion: false,
  },
  PLANO: {
    etiqueta: 'Plano',
    descripcion: 'Plano del proyecto (as-built, técnica, etc.).',
    fase: 'DESIGNACION_INICIO', evaluativo: false, conformacion: false,
  },
  LICENCIA: {
    etiqueta: 'Licencia',
    descripcion: 'Licencia o permiso de construcción.',
    fase: 'DESIGNACION_INICIO', evaluativo: false, conformacion: false,
  },
  ESPECIFICACION_TECNICA: {
    etiqueta: 'Especificación técnica',
    descripcion: 'Especificaciones técnicas del proyecto.',
    fase: 'DESIGNACION_INICIO', evaluativo: false, conformacion: false,
  },
  CRONOGRAMA: {
    etiqueta: 'Cronograma',
    descripcion: 'Cronograma de ejecución (histórico anexo; el vigente vive en el módulo Cronograma).',
    fase: 'DESIGNACION_INICIO', evaluativo: false, conformacion: false,
  },
  CONTROL_CALIDAD: {
    etiqueta: 'Control de calidad',
    descripcion: 'Informe o acta de control de calidad.',
    fase: 'EJECUCION', evaluativo: false, conformacion: false,
  },
  LIBRO_OBRA: {
    etiqueta: 'Libro de obra',
    descripcion: 'Documento/anexo del libro de obra (las anotaciones vivas se registran en la Fase 3).',
    fase: 'DESIGNACION_INICIO', evaluativo: false, conformacion: false,
  },
  PRESUPUESTO: {
    etiqueta: 'Presupuesto',
    descripcion: 'Presupuesto de la obra (anexo histórico; el vigente vive en el módulo Presupuestos).',
    fase: 'CONTRATACION', evaluativo: false, conformacion: false,
  },
  LIQUIDACION: {
    etiqueta: 'Liquidación',
    descripcion: 'Liquidación de la obra.',
    fase: 'TERMINACION_ENTREGA', evaluativo: false, conformacion: false,
  },
  OTRO: {
    etiqueta: 'Otro',
    descripcion: 'Otro documento del expediente.',
    fase: 'EJECUCION', evaluativo: false, conformacion: false,
  },
  // === v1.35.0: documentos de la conformación ===
  COMUNICACION_ACEPTACION_OFERTA: {
    etiqueta: 'Comunicación de aceptación de oferta',
    descripcion: 'Documento del inversionista al constructor comunicando la ACEPTACIÓN de su oferta.',
    fase: 'SELECCION_CONTRATISTA', evaluativo: false, conformacion: true,
  },
  COMUNICACION_NEGACION_OFERTA: {
    etiqueta: 'Comunicación de negación de oferta',
    descripcion: 'Documento del inversionista al constructor comunicando la NEGATIVA de su oferta.',
    fase: 'SELECCION_CONTRATISTA', evaluativo: false, conformacion: true,
  },
  DICTAMEN_TECNICO: {
    etiqueta: 'Dictamen técnico',
    descripcion: 'Dictamen técnico sobre la oferta de contrato: NEGATIVO (repetible hasta solventar ' +
      'los problemas detectados) o APROBATORIO cuando todo está correcto.',
    fase: 'CONTRATACION', evaluativo: true, conformacion: true,
  },
  ACTA_TRABAJOS_OCULTOS: {
    etiqueta: 'Acta de trabajos ocultos',
    descripcion: 'Acta de trabajos ocultos (elementos enterrados o tapados antes de poder inspeccionarse).',
    fase: 'EJECUCION', evaluativo: false, conformacion: true,
  },
  ACTA_PARALIZACION: {
    etiqueta: 'Acta de paralización',
    descripcion: 'Acta de paralización de la obra (se relaciona con los paros técnicos del cronograma).',
    fase: 'EJECUCION', evaluativo: false, conformacion: true,
  },
  ACTA_REVISION_CERTIFICACION: {
    etiqueta: 'Acta de revisión de certificación',
    descripcion: 'Acta de revisión de una certificación de obra: aprobatoria o negativa como proceda. ' +
      'Se vincula con la certificación revisada del módulo Certificaciones.',
    fase: 'EJECUCION', evaluativo: true, conformacion: true,
  },
  ACTA_TERMINACION_OBRA: {
    etiqueta: 'Acta de terminación de obra',
    descripcion: 'Acta de terminación de la obra emitida por el CONSTRUCTOR.',
    fase: 'TERMINACION_ENTREGA', evaluativo: false, conformacion: true,
  },
  ACTA_ENTREGA_EXPLOTADOR: {
    etiqueta: 'Acta de terminación y entrega',
    descripcion: 'Acta de terminación y entrega de la obra emitida por el INVERSIONISTA hacia el ' +
      'explotador (cadena hotelera).',
    fase: 'TERMINACION_ENTREGA', evaluativo: false, conformacion: true,
  },
}

/** Etiqueta legible de un tipo de documento (con fallback). */
export function etiquetaTipoDocumento(tipo: string): string {
  const info = (CATALOGO_TIPOS_DOCUMENTO as Record<string, InfoTipoDocumento | undefined>)[tipo]
  return info?.etiqueta ?? tipo.replaceAll('_', ' ')
}

/** Fase a la que pertenece un tipo de documento (con fallback). */
export function faseDeTipoDocumento(tipo: string): FaseExpediente {
  const info = (CATALOGO_TIPOS_DOCUMENTO as Record<string, InfoTipoDocumento | undefined>)[tipo]
  return info?.fase ?? 'EJECUCION'
}

/** Etiqueta del resultado de un documento evaluativo. */
export function etiquetaResultado(resultado: string | null | undefined): string {
  switch (resultado) {
    case 'APROBATORIO': return 'Aprobatorio'
    case 'NEGATIVO': return 'Negativo'
    default: return 'N/A'
  }
}

// -------------------------------------------------------------------
// Reglas de las Solicitudes de Oferta (licitación)
// -------------------------------------------------------------------

/** Mínimo de constructores a los que se presenta la solicitud (práctica cubana). */
export const MIN_CONSTRUCTORES_OFERTA = 3

export interface OfertaResumen {
  id: string
  estado: EstadoOferta
}

/**
 * Valida un cambio de estado de una oferta dentro del expediente.
 * Regla principal: SOLO PUEDE EXISTIR UNA OFERTA ACEPTADA por
 * expediente — la seleccionada por el inversionista.
 */
export function validarCambioEstadoOferta(
  ofertas: OfertaResumen[],
  ofertaId: string,
  nuevoEstado: EstadoOferta,
): { ok: boolean; error?: string } {
  const otras = ofertas.filter((o) => o.id !== ofertaId)
  const yaHayAceptada = otras.some((o) => o.estado === 'ACEPTADA')
  if (nuevoEstado === 'ACEPTADA' && yaHayAceptada) {
    return {
      ok: false,
      error:
        'Ya existe una oferta ACEPTADA en este expediente. Marque primero la actual como NEGATIVA ' +
        'y después acepte esta.',
    }
  }
  return { ok: true }
}

/**
 * Estado de la selección de ofertas del expediente.
 *  - PENDIENTE: sin ofertas.
 *  - PARCIAL: ofertas sin decisión o sin la suficiente cantidad.
 *  - COMPLETO: mínimo 3 constructores, una ACEPTADA y el resto NEGATIVAS.
 */
export function evaluarOfertas(ofertas: OfertaResumen[]): {
  estado: 'PENDIENTE' | 'PARCIAL' | 'COMPLETO'
  detalle: string
  cantidad: number
  aceptadas: number
  negativas: number
  enEvaluacion: number
} {
  const cantidad = ofertas.length
  const aceptadas = ofertas.filter((o) => o.estado === 'ACEPTADA').length
  const negativas = ofertas.filter((o) => o.estado === 'NEGATIVA').length
  const enEvaluacion = ofertas.filter((o) => o.estado === 'EN_EVALUACION').length

  let estado: 'PENDIENTE' | 'PARCIAL' | 'COMPLETO' = 'PENDIENTE'
  if (cantidad > 0) estado = 'PARCIAL'
  if (aceptadas === 1 && enEvaluacion === 0 && cantidad >= MIN_CONSTRUCTORES_OFERTA) {
    estado = 'COMPLETO'
  }

  const partes: string[] = []
  if (cantidad > 0) partes.push(`${cantidad} oferta(s)`)
  if (aceptadas > 0) partes.push(`${aceptadas} aceptada(s)`)
  if (negativas > 0) partes.push(`${negativas} negativa(s)`)
  if (enEvaluacion > 0) partes.push(`${enEvaluacion} en evaluación`)
  if (aceptadas === 0 && cantidad > 0 && enEvaluacion === 0) {
    partes.push('sin oferta aceptada')
  }

  return {
    estado,
    detalle: partes.length > 0 ? partes.join(' · ') : 'Sin ofertas registradas',
    cantidad,
    aceptadas,
    negativas,
    enEvaluacion,
  }
}

// -------------------------------------------------------------------
// Reglas de los Dictámenes Técnicos
// -------------------------------------------------------------------

export interface DictamenResumen {
  resultado: ResultadoDocumento
}

/**
 * Estado del ciclo de dictámenes técnicos de la oferta de contrato:
 *  - PENDIENTE: sin dictámenes.
 *  - PARCIAL: solo negativos → hay problemas detectados sin solventar.
 *  - COMPLETO: existe un dictamen APROBATORIO (el ciclo se cierra).
 */
export function evaluarDictamenes(dictamenes: DictamenResumen[]): {
  estado: 'PENDIENTE' | 'PARCIAL' | 'COMPLETO'
  detalle: string
  aprobatorios: number
  negativos: number
} {
  const aprobatorios = dictamenes.filter((d) => d.resultado === 'APROBATORIO').length
  const negativos = dictamenes.filter((d) => d.resultado === 'NEGATIVO').length
  const total = dictamenes.length

  let estado: 'PENDIENTE' | 'PARCIAL' | 'COMPLETO' = 'PENDIENTE'
  if (total > 0) estado = 'PARCIAL'
  if (aprobatorios > 0) estado = 'COMPLETO'

  let detalle = 'Sin dictámenes técnicos'
  if (total > 0) {
    detalle = `${aprobatorios} aprobatorio(s) · ${negativos} negativo(s)`
    if (negativos > 0 && aprobatorios === 0) detalle += ' — problemas detectados sin solventar'
  }
  return { estado, detalle, aprobatorios, negativos }
}

/**
 * COMPARACIÓN DE OFERTAS LADO A LADO (v1.37.0).
 * Motor de análisis de la licitación: para cada oferta calcula si es
 * la de MEJOR PRECIO (menor valor) y/o la de MENOR PLAZO, junto con
 * su desviación frente a la mejor; y resume el rango de la licitación
 * (ahorro potencial entre la más cara y la más económica).
 * Solo comparan los campos informados: una oferta sin valor no
 * participa en el ranking de precio (pero sí en el de plazo si lo
 * trae). Pensado para la vista «Comparación» de la Fase 1 y para la
 * matriz del expediente impreso.
 */
export interface OfertaComparable {
  id: string
  estado: EstadoOferta
  valorOfertado: number | null
  plazoOfertado: number | null
}

export interface OfertaComparada {
  id: string
  /** Mejor precio de la licitación (menor valor informado). */
  esMejorValor: boolean
  /** Menor plazo de la licitación. */
  esMejorPlazo: boolean
  /** Diferencia absoluta frente al mejor precio (null si no compara). */
  deltaValor: number | null
  /** Diferencia porcentual frente al mejor precio. */
  deltaValorPct: number | null
  /** Días de más frente al menor plazo (null si no compara). */
  deltaPlazo: number | null
}

export interface ComparacionOfertas {
  evaluadas: OfertaComparada[]
  porId: Record<string, OfertaComparada>
  /** Menor valor ofertado de la licitación. */
  valorMinimo: number | null
  /** Mayor valor ofertado. */
  valorMaximo: number | null
  /** Ahorro potencial: diferencia entre la más cara y la más económica. */
  ahorroPotencial: number | null
  /** Ahorro potencial en % sobre la más cara. */
  ahorroPotencialPct: number | null
  /** Menor plazo ofertado (días). */
  plazoMinimo: number | null
  /** Mayor plazo ofertado (días). */
  plazoMaximo: number | null
  /** Ofertas que participan en el ranking de precio. */
  cantidadConValor: number
  /** Ofertas que participan en el ranking de plazo. */
  cantidadConPlazo: number
}

export function compararOfertas(ofertas: OfertaComparable[]): ComparacionOfertas {
  const conValor = ofertas.filter((o) => o.valorOfertado != null)
  const conPlazo = ofertas.filter((o) => o.plazoOfertado != null)

  const valorMinimo = conValor.length > 0 ? Math.min(...conValor.map((o) => o.valorOfertado!)) : null
  const valorMaximo = conValor.length > 0 ? Math.max(...conValor.map((o) => o.valorOfertado!)) : null
  const plazoMinimo = conPlazo.length > 0 ? Math.min(...conPlazo.map((o) => o.plazoOfertado!)) : null
  const plazoMaximo = conPlazo.length > 0 ? Math.max(...conPlazo.map((o) => o.plazoOfertado!)) : null

  const ahorroPotencial =
    valorMinimo != null && valorMaximo != null ? valorMaximo - valorMinimo : null
  const ahorroPotencialPct =
    ahorroPotencial != null && valorMaximo != null && valorMaximo > 0
      ? Math.round((ahorroPotencial / valorMaximo) * 100)
      : null

  const evaluadas: OfertaComparada[] = ofertas.map((o) => {
    const esMejorValor =
      valorMinimo != null && o.valorOfertado != null && o.valorOfertado === valorMinimo
    const esMejorPlazo =
      plazoMinimo != null && o.plazoOfertado != null && o.plazoOfertado === plazoMinimo
    const deltaValor =
      o.valorOfertado != null && valorMinimo != null && !esMejorValor
        ? o.valorOfertado - valorMinimo
        : null
    const deltaValorPct =
      deltaValor != null && valorMinimo != null && valorMinimo > 0
        ? Math.round((deltaValor / valorMinimo) * 100)
        : null
    const deltaPlazo =
      o.plazoOfertado != null && plazoMinimo != null && !esMejorPlazo
        ? o.plazoOfertado - plazoMinimo
        : null
    return { id: o.id, esMejorValor, esMejorPlazo, deltaValor, deltaValorPct, deltaPlazo }
  })

  const porId: Record<string, OfertaComparada> = {}
  evaluadas.forEach((e) => {
    porId[e.id] = e
  })

  return {
    evaluadas,
    porId,
    valorMinimo,
    valorMaximo,
    ahorroPotencial,
    ahorroPotencialPct,
    plazoMinimo,
    plazoMaximo,
    cantidadConValor: conValor.length,
    cantidadConPlazo: conPlazo.length,
  }
}

// -------------------------------------------------------------------
// v1.38.0 — TABULACIÓN DE LA COMPARACIÓN DE OFERTAS (exportar a Excel)
// -------------------------------------------------------------------

/**
 * Una oferta con los datos de identidad que la vista de comparación
 * y la exportación a Excel necesitan (extiende OfertaComparable con
 * el constructor y las fechas/observaciones del expediente).
 */
export interface OfertaTabulable {
  id: string
  estado: EstadoOferta
  constructorNombre: string
  constructorNit?: string | null
  fechaSolicitud?: string | null
  fechaOferta?: string | null
  valorOfertado: number | null
  plazoOfertado: number | null
  observaciones?: string | null
}

/** Una fila de la tabla comparativa (una por constructor invitado). */
export interface FilaOfertaComparada {
  constructor: string
  nit: string | null
  estado: string
  valorOfertado: number | null
  deltaValor: number | null
  deltaValorPct: number | null
  mejorPrecio: boolean
  plazoOfertado: number | null
  deltaPlazo: number | null
  menorPlazo: boolean
  fechaSolicitud: string | null
  fechaOferta: string | null
  observaciones: string | null
}

/** Par etiqueta–valor del bloque resumen de la licitación. */
export interface ResumenComparacion {
  etiqueta: string
  valor: string | number | null
}

export interface TablaComparacionOfertas {
  /** Filas en el MISMO orden de registro (trazabilidad con la UI). */
  filas: FilaOfertaComparada[]
  /** Métricas globales de la licitación (menor/mayor, ahorro…). */
  resumen: ResumenComparacion[]
}

/**
 * v1.38.0: tabula la comparación de ofertas de una licitación para su
 * EXPORTACIÓN A EXCEL. Combina los datos de identidad de cada oferta
 * (constructor, NIT, fechas, observaciones) con el análisis del motor
 * compararOfertas() (deltas frente al mejor precio y al menor plazo,
 * insignias de mejor precio / menor plazo). Las filas conservan el
 * orden de registro y el resumen resume el rango de la licitación.
 * Función pura: sin IO, fácil de testear y reutilizable (UI + Excel).
 */
export function tabularComparacionOfertas(ofertas: OfertaTabulable[]): TablaComparacionOfertas {
  const comparacion = compararOfertas(
    ofertas.map((o) => ({
      id: o.id,
      estado: o.estado,
      valorOfertado: o.valorOfertado,
      plazoOfertado: o.plazoOfertado,
    })),
  )

  const filas: FilaOfertaComparada[] = ofertas.map((o) => {
    const cmp = comparacion.porId[o.id]
    return {
      constructor: o.constructorNombre,
      nit: o.constructorNit ?? null,
      estado: etiquetaEstadoOferta(o.estado),
      valorOfertado: o.valorOfertado,
      deltaValor: cmp?.deltaValor ?? null,
      deltaValorPct: cmp?.deltaValorPct ?? null,
      mejorPrecio: cmp?.esMejorValor ?? false,
      plazoOfertado: o.plazoOfertado,
      deltaPlazo: cmp?.deltaPlazo ?? null,
      menorPlazo: cmp?.esMejorPlazo ?? false,
      fechaSolicitud: o.fechaSolicitud ?? null,
      fechaOferta: o.fechaOferta ?? null,
      observaciones: o.observaciones ?? null,
    }
  })

  const resumen: ResumenComparacion[] = [
    { etiqueta: 'Constructores invitados', valor: ofertas.length },
    {
      etiqueta: 'Ofertas aceptadas',
      valor: ofertas.filter((o) => o.estado === 'ACEPTADA').length,
    },
    { etiqueta: 'Menor valor ofertado (CUP)', valor: comparacion.valorMinimo },
    { etiqueta: 'Mayor valor ofertado (CUP)', valor: comparacion.valorMaximo },
    { etiqueta: 'Ahorro potencial (CUP)', valor: comparacion.ahorroPotencial },
    { etiqueta: 'Ahorro potencial (%)', valor: comparacion.ahorroPotencialPct },
    { etiqueta: 'Menor plazo ofertado (días)', valor: comparacion.plazoMinimo },
    { etiqueta: 'Mayor plazo ofertado (días)', valor: comparacion.plazoMaximo },
    { etiqueta: 'Ofertas que comparan en precio', valor: comparacion.cantidadConValor },
    { etiqueta: 'Ofertas que comparan en plazo', valor: comparacion.cantidadConPlazo },
  ]

  return { filas, resumen }
}

// -------------------------------------------------------------------
// Reglas del Libro de Obra (Res. 742/2000 MICONS)
// -------------------------------------------------------------------

/** Marco legal del Libro de Obra (para mostrarlo en la UI y el PDF). */
export const MARCO_LEGAL_LIBRO_OBRA = {
  resolucion: 'Resolución No. 742 de 2000 del MICONS',
  titulo: 'Reglamento del Libro de Obra',
  gaceta: 'GOC-2000-850-O61',
  descripcion:
    'Establece los procedimientos que aseguren el registro de la actividad que se desarrolla ' +
    'en la ejecución de una obra. El Libro de Obra se mantiene en la obra, sus anotaciones son ' +
    'consecutivas (folio) y en él se dejan constancias de asistencias técnicas, indicaciones, ' +
    'comprobaciones de calidad y hechos que afecten la ejecución.',
}

/**
 * Siguiente folio del Libro de Obra del expediente: consecutivo,
 * sin huecos (los folios existentes ordenan, el siguiente es
 * máximo + 1; en 0 si es la primera anotación).
 */
export function calcularFolioSiguiente(foliosExistentes: number[]): number {
  if (foliosExistentes.length === 0) return 1
  return Math.max(...foliosExistentes) + 1
}

// -------------------------------------------------------------------
// Conformación del expediente (checklist por fases)
// -------------------------------------------------------------------

export type EstadoRequisito = 'COMPLETO' | 'PARCIAL' | 'PENDIENTE'

export interface EntradaConformacion {
  /** Solicitudes de oferta a constructores. */
  ofertas: OfertaResumen[]
  /** Comunicaciones del inversionista sobre las ofertas. */
  comunicaciones: { aceptacion: boolean; negaciones: number }
  /** Contrato de ejecución de obra firmado. */
  contratoFirmado: boolean
  /** Dictámenes técnicos de la oferta de contrato. */
  dictamenes: DictamenResumen[]
  /** Representantes designados por rol. */
  representantes: { inversionista: boolean; constructor: boolean }
  /** Acta de inicio de los trabajos registrada. */
  actaInicioRegistrada: boolean
  /** Anotaciones del libro de obra. */
  anotacionesLibroObra: number
  /** Certificaciones de obra del objeto (módulo Certificaciones). */
  certificaciones: number
  /** Actas de revisión de certificaciones. */
  actasRevisionCertificacion: number
  /** Actas de trabajos ocultos. */
  actasTrabajosOcultos: number
  /** Actas de paralización. */
  actasParalizacion: number
  /** Acta de terminación de obra (constructor). */
  actaTerminacionObra: boolean
  /** Acta de terminación y entrega al explotador (inversionista). */
  actaEntregaExplotador: boolean
}

export interface RequisitoEvaluado {
  clave: string
  titulo: string
  descripcion: string
  legalRef?: string
  obligatorio: boolean
  estado: EstadoRequisito
  detalle?: string
}

export interface FaseEvaluada {
  clave: FaseExpediente
  numero: number
  titulo: string
  descripcion: string
  legalRef: string
  requisitos: RequisitoEvaluado[]
  estado: EstadoRequisito
  pendientesObligatorios: number
}

export interface ConformacionExpediente {
  fases: FaseEvaluada[]
  /** % de conformación sobre los requisitos obligatorios. */
  porcentaje: number
  obligatoriosCompletos: number
  obligatoriosTotal: number
  /** Requisitos obligatorios no completos (para el resumen). */
  pendientes: RequisitoEvaluado[]
}

function estadoDesde(condiciones: { completo: boolean; parcial: boolean }): EstadoRequisito {
  if (condiciones.completo) return 'COMPLETO'
  if (condiciones.parcial) return 'PARCIAL'
  return 'PENDIENTE'
}

/**
 * Calcula el estado de conformación del expediente completo:
 * checklist de requisitos agrupados por las 5 fases del proceso
 * inversionista, con el porcentaje de conformación sobre los
 * obligatorios.
 */
export function calcularConformacionExpediente(
  entrada: EntradaConformacion,
): ConformacionExpediente {
  const evaluacionOfertas = evaluarOfertas(entrada.ofertas)
  const evaluacionDictamenes = evaluarDictamenes(entrada.dictamenes)

  const requisitos: RequisitoEvaluado[] = [
    // === FASE 1: SELECCIÓN DEL CONTRATISTA ===
    // (v1.36.0: la Solicitud de Servicio se elimina del checklist —
    //  es el mismo documento que la Solicitud de Oferta al constructor.)
    {
      clave: 'SOLICITUDES_OFERTA',
      titulo: 'Solicitudes de Oferta a Constructores',
      descripcion:
        `Solicitud de Oferta presentada a un mínimo de ${MIN_CONSTRUCTORES_OFERTA} constructores; ` +
        'el inversionista selecciona una (ACEPTADA) y las demás quedan como NEGATIVAS.',
      legalRef: 'Decreto 327/2014',
      obligatorio: true,
      estado: evaluacionOfertas.estado,
      detalle: evaluacionOfertas.detalle,
    },
    {
      clave: 'COMUNICACIONES_OFERTA',
      titulo: 'Comunicaciones del Inversionista',
      descripcion:
        'Documentos de aceptación y negación por parte del inversionista a los constructores ' +
        'sobre las ofertas presentadas.',
      obligatorio: true,
      estado: estadoDesde({
        completo: entrada.comunicaciones.aceptacion,
        parcial: entrada.comunicaciones.aceptacion || entrada.comunicaciones.negaciones > 0,
      }),
      detalle:
        entrada.comunicaciones.aceptacion || entrada.comunicaciones.negaciones > 0
          ? `${entrada.comunicaciones.aceptacion ? '1 aceptación' : '0 aceptaciones'} · ` +
            `${entrada.comunicaciones.negaciones} negación(es)`
          : 'Sin comunicaciones registradas',
    },
    // === FASE 2: CONTRATACIÓN ===
    {
      clave: 'CONTRATO_EJECUCION',
      titulo: 'Contrato de Ejecución de Obra',
      descripcion:
        'Contrato anexado en PDF o foto. Su valor, plazo y fechas son los MISMOS registrados ' +
        'en el objeto de obra (v1.36.0: vínculo directo, sin duplicar datos).',
      obligatorio: true,
      estado: entrada.contratoFirmado ? 'COMPLETO' : 'PENDIENTE',
      detalle: entrada.contratoFirmado ? 'Firmado' : 'Sin registrar',
    },
    {
      clave: 'DICTAMENES_TECNICOS',
      titulo: 'Dictámenes Técnicos de la Oferta de Contrato',
      descripcion:
        'Dictámenes técnicos aprobatorios o negativos: varios NEGATIVOS hasta solventar los ' +
        'problemas detectados (si existieran) y un APROBATORIO si todo está correcto.',
      obligatorio: true,
      estado: evaluacionDictamenes.estado,
      detalle: evaluacionDictamenes.detalle,
    },
    // === FASE 3: DESIGNACIÓN E INICIO ===
    {
      clave: 'REPRESENTANTES',
      titulo: 'Representantes Designados',
      descripcion:
        'Documento presentado uno por el inversionista y otro por el constructor sobre sus ' +
        'representantes designados para la atención y control del objeto de obra.',
      obligatorio: true,
      estado: estadoDesde({
        completo: entrada.representantes.inversionista && entrada.representantes.constructor,
        parcial: entrada.representantes.inversionista || entrada.representantes.constructor,
      }),
      detalle:
        entrada.representantes.inversionista || entrada.representantes.constructor
          ? `${entrada.representantes.inversionista ? '✓' : '—'} inversionista · ` +
            `${entrada.representantes.constructor ? '✓' : '—'} constructor`
          : 'Sin designaciones registradas',
    },
    {
      clave: 'ACTA_INICIO',
      titulo: 'Acta de Inicio de los Trabajos',
      descripcion: 'Acta de inicio de los trabajos del objeto de obra.',
      obligatorio: true,
      estado: entrada.actaInicioRegistrada ? 'COMPLETO' : 'PENDIENTE',
      detalle: entrada.actaInicioRegistrada ? 'Registrada' : 'Sin registrar',
    },
    {
      clave: 'LIBRO_OBRA',
      titulo: 'Libro de Obra',
      descripcion:
        'Modelo de libro de obra para realizar anotaciones de la ejecución, con folio consecutivo.',
      legalRef: 'Res. 742/2000 MICONS',
      obligatorio: true,
      estado: entrada.anotacionesLibroObra > 0 ? 'COMPLETO' : 'PENDIENTE',
      detalle:
        entrada.anotacionesLibroObra > 0
          ? `${entrada.anotacionesLibroObra} anotación(es)`
          : 'Sin anotaciones',
    },
    // === FASE 4: EJECUCIÓN ===
    {
      clave: 'CERTIFICACIONES',
      titulo: 'Certificaciones de Obra',
      descripcion: 'Certificaciones de obra del objeto (módulo Certificaciones, ya implementado).',
      obligatorio: true,
      estado: entrada.certificaciones > 0 ? 'COMPLETO' : 'PENDIENTE',
      detalle:
        entrada.certificaciones > 0
          ? `${entrada.certificaciones} certificación(es)`
          : 'Sin certificaciones',
    },
    {
      clave: 'ACTAS_REVISION_CERTIFICACION',
      titulo: 'Actas de Revisión de Certificaciones',
      descripcion:
        'Actas de revisión de certificaciones aprobatorias o negativas como proceda, vinculadas ' +
        'a cada certificación.',
      obligatorio: false,
      estado: entrada.actasRevisionCertificacion > 0 ? 'COMPLETO' : 'PENDIENTE',
      detalle:
        entrada.actasRevisionCertificacion > 0
          ? `${entrada.actasRevisionCertificacion} acta(s)`
          : 'Sin actas (según proceda)',
    },
    {
      clave: 'ACTAS_TRABAJOS_OCULTOS',
      titulo: 'Actas de Trabajos Ocultos',
      descripcion: 'Actas de trabajos ocultos según se vayan ejecutando.',
      obligatorio: false,
      estado: entrada.actasTrabajosOcultos > 0 ? 'COMPLETO' : 'PENDIENTE',
      detalle:
        entrada.actasTrabajosOcultos > 0
          ? `${entrada.actasTrabajosOcultos} acta(s)`
          : 'Sin actas (según proceda)',
    },
    {
      clave: 'ACTAS_PARALIZACION',
      titulo: 'Actas de Paralización',
      descripcion:
        'Actas de paralización de la obra, relacionadas con los paros técnicos del cronograma.',
      obligatorio: false,
      estado: entrada.actasParalizacion > 0 ? 'COMPLETO' : 'PENDIENTE',
      detalle:
        entrada.actasParalizacion > 0
          ? `${entrada.actasParalizacion} acta(s)`
          : 'Sin actas (según proceda)',
    },
    // === FASE 5: TERMINACIÓN Y ENTREGA ===
    {
      clave: 'ACTA_TERMINACION_OBRA',
      titulo: 'Acta de Terminación de la Obra (Constructor)',
      descripcion: 'Acta de terminación de la obra emitida por el constructor.',
      obligatorio: true,
      estado: entrada.actaTerminacionObra ? 'COMPLETO' : 'PENDIENTE',
      detalle: entrada.actaTerminacionObra ? 'Registrada' : 'Sin registrar',
    },
    {
      clave: 'ACTA_ENTREGA_EXPLOTADOR',
      titulo: 'Acta de Terminación y Entrega (Inversionista → Explotador)',
      descripcion:
        'Acta de terminación y entrega de la obra emitida por el inversionista hacia el ' +
        'explotador o cadena hotelera.',
      obligatorio: true,
      estado: entrada.actaEntregaExplotador ? 'COMPLETO' : 'PENDIENTE',
      detalle: entrada.actaEntregaExplotador ? 'Registrada' : 'Sin registrar',
    },
  ]

  // Agrupar por fase
  const fases: FaseEvaluada[] = FASES_EXPEDIENTE.map((fase) => {
    const requisitosFase = requisitos.filter((r) => {
      const claveAFase: Record<string, FaseExpediente> = {
        SOLICITUDES_OFERTA: 'SELECCION_CONTRATISTA',
        COMUNICACIONES_OFERTA: 'SELECCION_CONTRATISTA',
        CONTRATO_EJECUCION: 'CONTRATACION',
        DICTAMENES_TECNICOS: 'CONTRATACION',
        REPRESENTANTES: 'DESIGNACION_INICIO',
        ACTA_INICIO: 'DESIGNACION_INICIO',
        LIBRO_OBRA: 'DESIGNACION_INICIO',
        CERTIFICACIONES: 'EJECUCION',
        ACTAS_REVISION_CERTIFICACION: 'EJECUCION',
        ACTAS_TRABAJOS_OCULTOS: 'EJECUCION',
        ACTAS_PARALIZACION: 'EJECUCION',
        ACTA_TERMINACION_OBRA: 'TERMINACION_ENTREGA',
        ACTA_ENTREGA_EXPLOTADOR: 'TERMINACION_ENTREGA',
      }
      return claveAFase[r.clave] === fase.clave
    })

    const obligatorios = requisitosFase.filter((r) => r.obligatorio)
    const pendientesObligatorios = obligatorios.filter(
      (r) => r.estado !== 'COMPLETO',
    ).length

    let estadoFase: EstadoRequisito = 'PENDIENTE'
    const estados = requisitosFase.map((r) => r.estado)
    if (requisitosFase.length > 0 && estados.every((e) => e === 'COMPLETO')) {
      estadoFase = 'COMPLETO'
    } else if (estados.some((e) => e === 'COMPLETO' || e === 'PARCIAL')) {
      estadoFase = 'PARCIAL'
    }

    return {
      clave: fase.clave,
      numero: fase.numero,
      titulo: fase.titulo,
      descripcion: fase.descripcion,
      legalRef: fase.legalRef,
      requisitos: requisitosFase,
      estado: estadoFase,
      pendientesObligatorios,
    }
  })

  const obligatorios = requisitos.filter((r) => r.obligatorio)
  const obligatoriosCompletos = obligatorios.filter((r) => r.estado === 'COMPLETO').length
  const porcentaje =
    obligatorios.length === 0
      ? 0
      : Math.round((obligatoriosCompletos / obligatorios.length) * 100)

  return {
    fases,
    porcentaje,
    obligatoriosCompletos,
    obligatoriosTotal: obligatorios.length,
    pendientes: obligatorios.filter((r) => r.estado !== 'COMPLETO'),
  }
}

// -------------------------------------------------------------------
// Etiquetas de ofertas y roles (compartidas UI/PDF)
// -------------------------------------------------------------------

export function etiquetaEstadoOferta(estado: string): string {
  switch (estado) {
    case 'ACEPTADA': return 'Aceptada'
    case 'NEGATIVA': return 'Negativa'
    default: return 'En evaluación'
  }
}

export function etiquetaRolRepresentante(rol: string): string {
  switch (rol) {
    case 'INVERSIONISTA': return 'Inversionista'
    case 'CONSTRUCTOR': return 'Constructor'
    default: return rol
  }
}

export function etiquetaEstadoExpediente(estado: string): string {
  switch (estado) {
    case 'ABIERTO': return 'Abierto'
    case 'EN_REVISION': return 'En revisión'
    case 'CERRADO': return 'Cerrado'
    default: return estado
  }
}
