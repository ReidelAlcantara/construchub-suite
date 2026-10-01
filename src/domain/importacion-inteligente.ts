// ===================================================================
// DOMINIO: Importación INTELIGENTE de cronogramas (v1.30.0)
// ===================================================================
// Motor de análisis de hojas de cálculo y texto reconocido (OCR)
// para importar cronogramas YA ELABORADOS con la mínima intervención
// del usuario. Compartido por web y desktop (sin React ni BD).
//
// Qué hace «inteligente» a este importador:
//   1. ELIGE la hoja del libro que parece un cronograma (puntuación
//      por cabeceras reconocidas, fechas y filas con datos).
//   2. ENCUENTRA la fila de cabecera aunque el archivo traiga filas
//      de título encima («CRONOGRAMA DE EJECUCIÓN — OBRA X») e
//      incluso cabeceras partidas en DOS filas («Fecha» / «inicio»).
//   3. MAPEA las columnas combinando el TEXTO de la cabecera
//      (diccionario de sinónimos es/en + tolerancia a errores de
//      tipeo) con el CONTENIDO de las celdas (fechas, porcentajes,
//      duraciones, códigos, importes, nombres largos).
//   4. DETECTA el formato físico-financiero por MESES (actividades
//      en filas, meses en columnas): deriva fechas e importes de la
//      zona de meses (Ene-26, Feb-26…), incluidos años implícitos.
//   5. INFIERE si las fechas son día-primero (25/01, Cuba) o
//      mes-primero (01/25, formato americano) escaneando TODO el
//      archivo, y se autocorrige cuando un componente supera 12.
//   6. OMITE filas de totales y encabezados de grupo («TOTAL»,
//      «1. CIMENTACIÓN» sin datos) y completa lo que falta:
//      inicio + duración → fin · fin − inicio → duración ·
//      fin + duración → inicio.
//   7. LIMPIA el texto que sale del OCR: junta fechas partidas
//      («05/01 / 2026»), corrige confusiones típicas (O→0, I/l→1)
//      solo dentro de tokens numéricos y elimina líneas de marco.
//
// Todo es puro: la misma función sirve para el asistente de Excel,
// el de imagen y los tests. El usuario siempre puede reasignar
// columnas a mano (ajustes) y el análisis se recalcula completo.
// ===================================================================

import {
  type FilaImportada,
  type MapaColumnas,
  parsearFechaFlex,
  parsearNumeroFlex,
  parsearDuracionFlex,
  parsearPorcentajeFlex,
  aFechaDia,
  sumarDiasContables,
  restarDiasContables,
  diasContablesInclusivos,
} from './cronograma-actividades'
import { type ModalidadDiasPlazo, MODALIDAD_DIAS_POR_DEFECTO, hoyNegocio } from './cronograma'

// -------------------------------------------------------------------
// TIPOS PÚBLICOS
// -------------------------------------------------------------------

/** Campos que el importador sabe reconocer en columnas. */
export type CampoColumna =
  | 'codigo'
  | 'nombre'
  | 'inicio'
  | 'fin'
  | 'duracion'
  | 'costo'
  | 'responsable'
  | 'progreso'

/** Cómo se asignó cada campo (para las notas de la UI). */
export type OrigenCampo = 'cabecera' | 'contenido' | 'manual' | 'ninguno'

/** Una fila que el importador decidió no importar, y por qué. */
export interface FilaOmitida {
  indice: number
  nombre: string
  motivo: string
}

/** Nota legible del análisis (tono para pintarla en la UI). */
export interface NotaAnalisis {
  texto: string
  tono: 'ok' | 'info' | 'aviso'
}

/** Una columna cuyo encabezado es un MES (Ene-26, 2026-01…). */
export interface ColumnaMes {
  indice: number
  anio: number
  mes: number // 1-12
  original: string
}

/** Resultado completo de analizar una hoja. */
export interface AnalisisHoja {
  /** Índice de la fila de cabecera dentro de la matriz LIMPIA. */
  indiceEncabezado: number
  encabezados: string[]
  /** Texto de las filas de título por encima de la cabecera. */
  titulo: string | null
  mapa: MapaColumnas
  origenMapa: Record<CampoColumna, OrigenCampo>
  confianza: 'alta' | 'media' | 'baja'
  notas: NotaAnalisis[]
  /** Columnas detectadas como MESES (formato físico-financiero). */
  columnasMes: ColumnaMes[]
  /** true = interpretar fechas ambiguas como DD/MM/AAAA (Cuba). */
  diasPrimero: boolean
  filas: FilaImportada[]
  omitidas: FilaOmitida[]
}

/** Opciones del análisis (re-ejecutar con ajustes de la UI). */
export interface OpcionesAnalisis {
  /** Reasignaciones manuales del usuario: campo → índice (o null). */
  ajustes?: Partial<Record<CampoColumna, number | null>>
  /** Omitir filas de totales/encabezados de grupo (default true). */
  omitirResumen?: boolean
}

/** Una hoja del libro puntuada como candidata a cronograma. */
export interface CandidatoHoja {
  nombre: string
  puntaje: number
  motivo: string
}

// -------------------------------------------------------------------
// NORMALIZACIÓN Y SINÓNIMOS DE CABECERAS
// -------------------------------------------------------------------

const CAMPOS: readonly CampoColumna[] = [
  'nombre',
  'inicio',
  'fin',
  'duracion',
  'costo',
  'progreso',
  'responsable',
  'codigo',
]

/** Diccionario de sinónimos por campo (español + inglés frecuente). */
const SINONIMOS: Record<CampoColumna, readonly string[]> = {
  codigo: [
    'codigo', 'cod', 'no', 'num', 'numero', 'nro', 'id', 'identificador', 'clave',
    'item', 'n', 'orden', 'indice', 'codigo de actividad', 'no de actividad',
    'no de orden', 'codigo actividad', 'no ord',
  ],
  nombre: [
    'actividad', 'actividades', 'tarea', 'tareas', 'descripcion', 'concepto',
    'partida', 'elemento', 'renglon', 'obra', 'nombre', 'detalle', 'trabajo',
    'labor', 'descripcion de la actividad', 'nombre de la actividad',
    'actividad constructiva', 'descripcion del trabajo', 'concepto de obra',
    'actividades constructivas', 'works', 'task', 'description',
  ],
  inicio: [
    'inicio', 'comienzo', 'comienza', 'empieza', 'fecha inicio', 'fecha de inicio',
    'inicio planificado', 'fecha inicial', 'desde', 'start', 'fecha de comienzo',
    'inicio plan', 'comienzo planificado', 'comienzo plan', 'start date',
    'fecha desde', 'begin', 'fecha de partida',
  ],
  fin: [
    'fin', 'final', 'finaliza', 'terminacion', 'culminacion', 'fecha fin',
    'fecha de fin', 'fecha final', 'hasta', 'fin planificado', 'end', 'finish',
    'fecha de terminacion', 'fecha de culminacion', 'entrega', 'vence',
    'vencimiento', 'fin plan', 'end date', 'fecha hasta', 'finalizacion',
    'fecha de finalizacion', 'termina', 'terminacion planificada',
  ],
  duracion: [
    'duracion', 'dias', 'dias de duracion', 'duracion en dias', 'plazo', 'days',
    'duration', 'dur', 'duracion dias', 'dias habiles', 'dias naturales',
    'duracion dias', 'cantidad de dias', 'tiempo', 'duracion planificada',
  ],
  costo: [
    'costo', 'costos', 'importe', 'valor', 'monto', 'presupuesto', 'precio',
    'costo planificado', 'costo total', 'cup', 'financiero', 'monto total',
    'presupuesto en cup', 'costo plan', 'importe total', 'total',
    'plan financiero', 'costo cup', 'costo en cup', 'importe en cup',
    'valor total', 'budget', 'cost', 'importe planificado', 'costo planificado cup',
  ],
  responsable: [
    'responsable', 'ejecutor', 'brigada', 'cuadrilla', 'encargado', 'empresa',
    'entidad ejecutora', 'contratista', 'responsable de ejecucion',
    'ejecutor principal', 'fuerza constructiva', 'proveedor',
  ],
  progreso: [
    'avance', 'avance fisico', 'progreso', 'porciento', 'por ciento', 'ejecutado',
    'ejecucion', 'cumplimiento', 'percent complete', 'avance real',
    'avance de ejecucion', 'ejecucion fisica', 'ejecutado fisico', 'avance actual',
    '%', 'avance %', '% avance', '% de avance', '% ejecutado',
  ],
}

/** Normaliza un texto de cabecera: minúsculas, sin acentos ni signos. */
function normalizarTexto(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s%]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Distancia de Levenshtein acotada (para tolerar errores de tipeo). */
function levenshtein(a: string, b: string, tope: number): number {
  if (Math.abs(a.length - b.length) > tope) return tope + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let min = i
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + costo)
      if (cur[j] < min) min = cur[j]
    }
    if (min > tope) return tope + 1
    prev = cur
  }
  return prev[b.length] ?? tope + 1
}

/**
 * Similitud 0..1 entre un encabezado normalizado y un campo.
 * Rutas: exacta · token completo · contenido · Levenshtein ≤ 2.
 */
function similitudCabecera(h: string, campo: CampoColumna): number {
  let mejor = 0
  const tokensH = h.split(' ')
  for (const sin of SINONIMOS[campo]) {
    if (h === sin) {
      mejor = Math.max(mejor, 1)
      continue
    }
    if (sin.length >= 2 && tokensH.includes(sin)) {
      mejor = Math.max(mejor, 0.8)
      continue
    }
    if (sin.length >= 4 && (h.includes(sin) || (sin.includes(h) && h.length >= 3))) {
      mejor = Math.max(mejor, 0.7)
      continue
    }
    if (h.length >= 5 && sin.length >= 5 && levenshtein(h, sin, 2) <= 2) {
      mejor = Math.max(mejor, 0.55)
    }
  }
  return mejor
}

// -------------------------------------------------------------------
// LIMPIEZA DE LA MATRIZ
// -------------------------------------------------------------------

/** Elimina filas totalmente vacías (y recorta columnas vacías al final). */
export function limpiarMatriz(matriz: unknown[][]): unknown[][] {
  const filas = matriz.filter(
    (f) => f && f.some((c) => c !== null && c !== undefined && String(c).trim() !== ''),
  )
  let ancho = 0
  for (const f of filas) ancho = Math.max(ancho, f?.length ?? 0)
  return filas.map((f) => {
    const fila = Array.from({ length: ancho }, (_, i) => f?.[i] ?? null)
    return fila.map((c) => (c === undefined ? null : c))
  })
}

// -------------------------------------------------------------------
// DETECCIÓN DE LA FILA DE CABECERA
// -------------------------------------------------------------------

/** Puntúa una fila como posible cabecera (sinónimos encontrados). */
function puntajeFilaCabecera(fila: readonly unknown[]): { puntos: number; celdas: number } {
  let puntos = 0
  let celdas = 0
  for (const c of fila) {
    if (c === null || c === undefined || String(c).trim() === '') continue
    celdas++
    const h = normalizarTexto(String(c))
    if (!h) continue
    let mejor = 0
    for (const campo of CAMPOS) mejor = Math.max(mejor, similitudCabecera(h, campo))
    if (mejor >= 0.5) puntos += mejor
  }
  return { puntos: celdas >= 2 ? puntos : 0, celdas }
}

/** Une las celdas no vacías de una fila (para el título del documento). */
function textoDeFila(fila: readonly unknown[]): string {
  return fila
    .map((c) => (c === null || c === undefined ? '' : String(c).trim()))
    .filter((c) => c !== '')
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

interface DeteccionCabecera {
  indice: number
  encabezados: string[]
  titulo: string | null
  dosFilas: boolean
  puntos: number
}

/**
 * Busca la fila de cabecera en las primeras ~20 filas: la que más
 * sinónimos de campo contenga. Soporta cabeceras partidas en dos
 * filas («Fecha» arriba, «inicio/fin» abajo) fusionándolas. Si nada
 * puntúa, cae a la fila 0 con confianza baja.
 */
function detectarCabecera(matriz: unknown[][]): DeteccionCabecera {
  const limite = Math.min(matriz.length, 20)
  let mejorIndice = 0
  let mejorPuntaje = 0
  const puntajes: number[] = []
  for (let i = 0; i < limite; i++) {
    const p = puntajeFilaCabecera(matriz[i] ?? [])
    puntajes.push(p.puntos)
    if (p.puntos > mejorPuntaje) {
      mejorPuntaje = p.puntos
      mejorIndice = i
    }
  }
  if (mejorPuntaje < 1.5) {
    // Sin cabecera reconocible: fila 0 tal cual.
    return {
      indice: 0,
      encabezados: normalizarEncabezados(matriz[0] ?? []),
      titulo: null,
      dosFilas: false,
      puntos: 0,
    }
  }
  // ¿Cabecera partida en dos filas? (la siguiente también puntúa)
  const indiceSiguiente = mejorIndice + 1
  const dosFilas =
    indiceSiguiente < limite && (puntajes[indiceSiguiente] ?? 0) >= 1.5
  let encabezados: string[]
  if (dosFilas) {
    const filaSup = matriz[mejorIndice] ?? []
    const filaInf = matriz[indiceSiguiente] ?? []
    const ancho = Math.max(filaSup.length, filaInf.length)
    encabezados = Array.from({ length: ancho }, (_, j) => {
      const sup = String(filaSup[j] ?? '').trim()
      const inf = String(filaInf[j] ?? '').trim()
      return `${sup} ${inf}`.replace(/\s+/g, ' ').trim() || `Columna ${j + 1}`
    })
  } else {
    encabezados = normalizarEncabezados(matriz[mejorIndice] ?? [])
  }
  const titulo =
    mejorIndice > 0
      ? matriz
          .slice(0, mejorIndice)
          .map(textoDeFila)
          .filter((t) => t !== '')
          .join(' — ')
      : null
  return {
    indice: mejorIndice,
    encabezados,
    titulo: titulo && titulo.length > 140 ? `${titulo.slice(0, 137)}…` : titulo || null,
    dosFilas,
    puntos: mejorPuntaje,
  }
}

/** Encabezados con fallback «Columna N» para celdas vacías. */
function normalizarEncabezados(fila: readonly unknown[]): string[] {
  return fila.map((c, i) => {
    const s = c === null || c === undefined ? '' : String(c).trim()
    return s === '' ? `Columna ${i + 1}` : s
  })
}

// -------------------------------------------------------------------
// PERFIL DE CONTENIDO POR COLUMNA
// -------------------------------------------------------------------

interface PerfilColumna {
  indice: number
  celdas: number
  fechas: number
  porcentajes: number
  duraciones: number
  numeros: number
  grandes: number // numéricos > 1000 (importes)
  pequenos: number // numéricos 1..400 (duraciones probables)
  codigos: number
  textos: number
  textosLargos: number
  monedas: number
}

const RE_CODIGO = /^[A-Za-z]{0,3}\d{0,3}[-.]?\d{1,3}[A-Za-z]?$/i
const RE_PORCENTAJE = /^\d{1,3}([.,]\d+)?\s*%$|^%\s*\d{1,3}([.,]\d+)?$/
const RE_DURACION_TEXTO = /^\d+([.,]\d+)?\s*(d|d[ií]a[s]?|cal(es)?(endario[s]?)?|sem(anas?)?)\b/i

/** Clasifica el contenido de una columna sobre el cuerpo de la hoja. */
function perfilarColumnas(
  cuerpo: unknown[][],
  ancho: number,
  columnasMes: Set<number>,
): PerfilColumna[] {
  const perfiles: PerfilColumna[] = Array.from({ length: ancho }, (_, i) => ({
    indice: i,
    celdas: 0,
    fechas: 0,
    porcentajes: 0,
    duraciones: 0,
    numeros: 0,
    grandes: 0,
    pequenos: 0,
    codigos: 0,
    textos: 0,
    textosLargos: 0,
    monedas: 0,
  }))
  const filasMuestreadas = cuerpo.slice(0, 400)
  for (const fila of filasMuestreadas) {
    for (let j = 0; j < ancho; j++) {
      const p = perfiles[j]
      if (p === undefined) continue
      const c = fila?.[j]
      if (c === null || c === undefined || String(c).trim() === '') continue
      p.celdas++
      if (columnasMes.has(j)) continue // la zona de meses se analiza aparte
      if (c instanceof Date) {
        p.fechas++
        continue
      }
      if (typeof c === 'number') {
        if (Number.isFinite(c)) {
          p.numeros++
          if (c > 1000) p.grandes++
          if (c >= 1 && c <= 400) p.pequenos++
          if (c > 0 && c < 1) p.porcentajes++ // fracción de % (0.35 = 35 %)
        }
        continue
      }
      const s = String(c).trim()
      if (!s) continue
      if (parsearFechaFlex(s) !== null) p.fechas++
      else if (RE_PORCENTAJE.test(s)) p.porcentajes++
      else if (RE_DURACION_TEXTO.test(s)) p.duraciones++
      else if (/(cup|c\.u\.p|\bmn\b|usd|eur|\$|€)/i.test(s) && parsearNumeroFlex(s) !== null) {
        p.monedas++
        p.numeros++
        if ((parsearNumeroFlex(s) ?? 0) > 1000) p.grandes++
      } else if (RE_CODIGO.test(s) && !/\s/.test(s)) p.codigos++
      else if (parsearNumeroFlex(s) !== null) {
        p.numeros++
        const n = parsearNumeroFlex(s) ?? 0
        if (n > 1000) p.grandes++
        if (n >= 1 && n <= 400) p.pequenos++
        if (n > 0 && n < 1) p.porcentajes++ // «0.35» = 35 %
      } else if (/[a-záéíóúñ]/i.test(s)) {
        const letras = (s.match(/[a-záéíóúñ]/gi) ?? []).length
        if (letras >= Math.max(3, s.length * 0.5)) {
          p.textos++
          if (s.length >= 12 || s.split(/\s+/).length >= 3) p.textosLargos++
        }
      }
    }
  }
  return perfiles
}

/** Afinidad 0..1 del contenido de una columna con un campo. */
function afinidadContenido(p: PerfilColumna, campo: CampoColumna): number {
  if (p.celdas === 0) return 0
  const r = (n: number) => n / p.celdas
  switch (campo) {
    case 'nombre':
      return r(p.textosLargos)
    case 'inicio':
    case 'fin':
      return r(p.fechas)
    case 'duracion':
      return Math.max(r(p.duraciones), Math.min(1, r(p.pequenos) * 0.8))
    case 'costo':
      return Math.max(r(p.monedas), Math.min(1, r(p.grandes) * 0.9))
    case 'progreso':
      return r(p.porcentajes)
    case 'responsable':
      return r(p.textos - p.textosLargos)
    case 'codigo':
      return r(p.codigos)
  }
}

// -------------------------------------------------------------------
// DETECCIÓN DE COLUMNAS DE MESES (físico-financiero transpuesto)
// -------------------------------------------------------------------

const PREFIJOS_MES: readonly [string, number][] = [
  ['ene', 1], ['jan', 1], ['feb', 2], ['mar', 3], ['abr', 4], ['apr', 4],
  ['may', 5], ['jun', 6], ['jul', 7], ['ago', 8], ['aug', 8], ['sep', 9],
  ['oct', 10], ['nov', 11], ['dic', 12], ['dec', 12],
]

/** Parsea un encabezado tipo MES: 'Ene 26', 'enero 2026', '2026-01', '01/26'. */
export function parsearMesCabecera(
  celda: unknown,
): { anio: number | null; mes: number } | null {
  if (celda === null || celda === undefined) return null
  if (celda instanceof Date) return { anio: celda.getUTCFullYear(), mes: celda.getUTCMonth() + 1 }
  const s = normalizarTexto(String(celda))
  if (!s) return null
  // '2026-01' / '2026 01'
  let m = /^(\d{4})[\s\/\-](\d{1,2})$/.exec(s)
  if (m) {
    const mes = Number(m[2])
    if (mes >= 1 && mes <= 12) return { anio: Number(m[1]), mes }
    return null
  }
  // '01/26' '01 2026' (mes/año)
  m = /^(\d{1,2})[\s\/\-](\d{2,4})$/.exec(s)
  if (m) {
    const mes = Number(m[1])
    let anio = Number(m[2])
    if (anio < 100) anio += anio > 50 ? 1900 : 2000
    if (mes >= 1 && mes <= 12 && anio > 1990) return { anio, mes }
    return null
  }
  // 'ene 26' 'enero 2026' 'enero' 'jan-26'
  m = /^([a-z]{3,10})(?:\s(\d{2,4}))?$/.exec(s)
  if (m) {
    const nombre = m[1] ?? ''
    const mes = PREFIJOS_MES.find(([pref]) => nombre.startsWith(pref))?.[1]
    if (!mes) return null
    let anio: number | null = null
    if (m[2]) {
      anio = Number(m[2])
      if (anio < 100) anio += anio > 50 ? 1900 : 2000
    }
    return { anio, mes }
  }
  return null
}

/** Mes candidato ANTES de resolver el año implícito (puede ser null). */
interface MesCandidato {
  indice: number
  anio: number | null
  mes: number
  original: string
}

/**
 * Zona de meses: ≥ 3 columnas CONSECUTIVAS cuyo encabezado es un mes.
 * Completa años implícitos ('Ene', 'Feb'…) siguiendo la secuencia
 * (al pasar de Dic a Ene se suma un año). Si ninguna trae año, se
 * parte del año actual y se anota.
 */
function detectarColumnasMes(
  encabezados: readonly string[],
): { columnas: ColumnaMes[]; anioImplicito: boolean } {
  const candidatas: (MesCandidato | null)[] = encabezados.map((h, i) => {
    const mes = parsearMesCabecera(h)
    return mes ? { indice: i, anio: mes.anio, mes: mes.mes, original: String(h) } : null
  })
  // Mejor corrida consecutiva de ≥ 3 meses.
  let mejor: MesCandidato[] = []
  let actual: MesCandidato[] = []
  for (const c of candidatas) {
    if (c && (actual.length === 0 || c.indice === (actual[actual.length - 1]?.indice ?? -9) + 1)) {
      actual.push(c)
    } else {
      if (actual.length > mejor.length) mejor = actual
      actual = c ? [c] : []
    }
  }
  if (actual.length > mejor.length) mejor = actual
  if (mejor.length < 3) return { columnas: [], anioImplicito: false }

  // Años implícitos: propagar desde el primero que traiga año.
  const anioActual = hoyNegocio().getUTCFullYear()
  let anioBase: number | null = null
  for (const c of mejor) {
    if (c.anio !== null) {
      anioBase = c.anio
      break
    }
  }
  const anioImplicito = anioBase === null
  let cursorAnio = anioBase ?? anioActual
  let cursorMes = mejor[0]?.mes ?? 1
  const columnas: ColumnaMes[] = mejor.map((c) => {
    if (c.anio !== null) {
      cursorAnio = c.anio
    } else if (c.mes < cursorMes) {
      cursorAnio += 1
    }
    cursorMes = c.mes
    return { ...c, anio: c.anio ?? cursorAnio }
  })
  return { columnas, anioImplicito }
}

/** Último día del mes (ISO) de {anio, mes}. */
function finDeMes(anio: number, mes: number): string {
  return new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10)
}

// -------------------------------------------------------------------
// INFERENCIA DÍA-PRIMERO DEL ARCHIVO
// -------------------------------------------------------------------

/**
 * Escanea TODAS las fechas textuales X/Y/Z del cuerpo: si hay más
 * evidencias de mes-primero (segundo componente > 12) que de
 * día-primero (primer componente > 12), el archivo es americano.
 * Empate o sin evidencia → día-primero (convención cubana).
 */
function inferirDiaPrimero(cuerpo: unknown[][]): boolean {
  let diaPrimeroEvid = 0
  let mesPrimeroEvid = 0
  for (const fila of cuerpo.slice(0, 400)) {
    for (const c of fila ?? []) {
      if (c === null || c === undefined || typeof c === 'number' || c instanceof Date) continue
      const m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/.exec(String(c).trim())
      if (!m) continue
      const a = Number(m[1])
      const b = Number(m[2])
      if (a > 12 && b <= 12) diaPrimeroEvid++
      else if (b > 12 && a <= 12) mesPrimeroEvid++
    }
  }
  return mesPrimeroEvid <= diaPrimeroEvid
}

// -------------------------------------------------------------------
// MAPEO DE COLUMNAS (cabecera + contenido + ajustes manuales)
// -------------------------------------------------------------------

interface ResultadoMapa {
  mapa: MapaColumnas
  origen: Record<CampoColumna, OrigenCampo>
}

function mapearColumnasInteligente(
  encabezados: readonly string[],
  perfiles: readonly PerfilColumna[],
  ajustes: Partial<Record<CampoColumna, number | null>> | undefined,
): ResultadoMapa {
  const usadas = new Set<number>()
  const asignado: Partial<Record<CampoColumna, number | null>> = {}
  const origen: Record<CampoColumna, OrigenCampo> = {
    codigo: 'ninguno',
    nombre: 'ninguno',
    inicio: 'ninguno',
    fin: 'ninguno',
    duracion: 'ninguno',
    costo: 'ninguno',
    responsable: 'ninguno',
    progreso: 'ninguno',
  }
  const encNorm = encabezados.map((h) => normalizarTexto(String(h)))
  const ancho = encabezados.length

  const poner = (campo: CampoColumna, indice: number | null, orig: OrigenCampo) => {
    asignado[campo] = indice
    origen[campo] = orig
    if (indice !== null && indice >= 0) usadas.add(indice)
  }

  // 1) Ajustes manuales del usuario: respetarlos tal cual.
  for (const campo of CAMPOS) {
    const aj = ajustes?.[campo]
    if (aj !== undefined) poner(campo, aj, 'manual')
  }

  // Columnas «reservadas» por cabecera fuerte (≥ 0.8): solo su campo
  // (o un ajuste manual) puede reclamarlas. Evita que «inicio» robe
  // por contenido la ÚNICA columna de fechas cuando dice «Fin».
  const fuerte = encNorm.map((h) => {
    let mejorCampo: CampoColumna | null = null
    let mejorScore = 0
    for (const c of CAMPOS) {
      const s = similitudCabecera(h, c)
      if (s > mejorScore) {
        mejorScore = s
        mejorCampo = c
      }
    }
    return { campo: mejorCampo, score: mejorScore }
  })

  // 2) Asignación automática en orden de prioridad.
  for (const campo of CAMPOS) {
    if (asignado[campo] !== undefined) continue
    let mejorCol: number | null = null
    let mejorScore = 0
    let mejorPor = 'contenido'
    for (let j = 0; j < ancho; j++) {
      if (usadas.has(j)) continue
      const p = perfiles[j]
      if (!p) continue
      const fuerteCol = fuerte[j]
      if (fuerteCol && fuerteCol.score >= 0.8 && fuerteCol.campo !== campo) continue
      const cab = similitudCabecera(encNorm[j] ?? '', campo)
      const con = afinidadContenido(p, campo)
      let score = cab * 2 + con
      // El fin suele estar a la derecha del inicio (y viceversa).
      if (campo === 'fin' && asignado.inicio !== null && asignado.inicio !== undefined && j > asignado.inicio) score += 0.15
      if (campo === 'inicio' && j === 0) score += 0.05
      if (score > mejorScore) {
        mejorScore = score
        mejorCol = j
        mejorPor = cab >= 0.5 ? 'cabecera' : 'contenido'
      }
    }
    if (mejorCol !== null && mejorScore >= 0.5) {
      poner(campo, mejorCol, mejorPor as OrigenCampo)
    } else if (campo === 'nombre') {
      // Sin señal alguna para el nombre: la columna con más texto
      // largo y, en última instancia, la primera con contenido.
      let colTexto = -1
      let maxTexto = 0
      for (let j = 0; j < ancho; j++) {
        if (usadas.has(j)) continue
        const p = perfiles[j]
        if (!p) continue
        if (p.textosLargos > maxTexto) {
          maxTexto = p.textosLargos
          colTexto = j
        }
      }
      if (colTexto < 0) {
        for (let j = 0; j < ancho; j++) {
          if (usadas.has(j)) continue
          const p = perfiles[j]
          if (p && p.celdas > 0) {
            colTexto = j
            break
          }
        }
      }
      poner('nombre', colTexto >= 0 ? colTexto : null, colTexto >= 0 ? 'contenido' : 'ninguno')
    } else {
      poner(campo, null, 'ninguno')
    }
  }

  const mapa: MapaColumnas = {
    nombre: asignado.nombre ?? 0,
    codigo: asignado.codigo ?? null,
    inicio: asignado.inicio ?? null,
    fin: asignado.fin ?? null,
    duracion: asignado.duracion ?? null,
    costo: asignado.costo ?? null,
    responsable: asignado.responsable ?? null,
    progreso: asignado.progreso ?? null,
    valido: (asignado.nombre ?? null) !== null,
  }
  return { mapa, origen }
}

// -------------------------------------------------------------------
// CONSTRUCCIÓN DE FILAS
// -------------------------------------------------------------------

const RE_TOTALES = /^(gran\s+)?(total(es)?|sub\s*-?\s*total|suma)\b/i
const RE_HITO = /\bhito\b|hito[:\s]/i

/** Celda como string recortado ('' si vacía). */
function celdaStr(fila: readonly unknown[], i: number | null): string {
  if (i === null || i === undefined || i < 0) return ''
  const c = fila[i]
  return c === null || c === undefined ? '' : String(c).trim()
}

/** Celda numérica o null. */
function celdaNum(fila: readonly unknown[], i: number | null): number | null {
  if (i === null || i === undefined || i < 0) return null
  return parsearNumeroFlex(fila[i])
}

/** true si la celda es una marca de «este mes sí» (X, ✓, *…). */
function esMarca(s: string): boolean {
  return /^[xX✓√*•\-—–]$/.test(s.trim())
}

/** true si la celda es (o parece) una FECHA — no usar como número. */
function esCeldaFecha(c: unknown, diasPrimero: boolean): boolean {
  return c !== null && c !== undefined && c !== '' && parsearFechaFlex(c, diasPrimero) !== null
}

/**
 * Extrae UNA fila del cuerpo aplicando el mapa, la zona de meses,
 * hitos, completado de fechas y detección de resúmenes.
 */
function extraerFila(
  fila: readonly unknown[],
  mapa: MapaColumnas,
  columnasMes: readonly ColumnaMes[],
  diasPrimero: boolean,
  modalidad: ModalidadDiasPlazo,
): FilaImportada {
  const nombre = celdaStr(fila, mapa.nombre)
  const celdaCosto = mapa.costo !== null ? fila[mapa.costo] : null
  const celdaDur = mapa.duracion !== null ? fila[mapa.duracion] : null
  const celdaProg = mapa.progreso !== null ? fila[mapa.progreso] : null
  const f: FilaImportada = {
    codigo: celdaStr(fila, mapa.codigo) || null,
    nombre,
    fechaInicio: mapa.inicio !== null ? parsearFechaFlex(fila[mapa.inicio], diasPrimero) : null,
    fechaFin: mapa.fin !== null ? parsearFechaFlex(fila[mapa.fin], diasPrimero) : null,
    // Guarda: una celda que es fecha NO cuenta como número (una
    // fecha mal mapeada a costo daría «5012026»).
    duracionDias:
      celdaDur !== null && celdaDur !== undefined && !esCeldaFecha(celdaDur, diasPrimero)
        ? parsearDuracionFlex(celdaDur, modalidad)
        : null,
    costoPlanificado:
      celdaCosto !== null && celdaCosto !== undefined && !esCeldaFecha(celdaCosto, diasPrimero)
        ? parsearNumeroFlex(celdaCosto)
        : null,
    responsable: celdaStr(fila, mapa.responsable) || null,
    progreso:
      celdaProg !== null && celdaProg !== undefined && !esCeldaFecha(celdaProg, diasPrimero)
        ? parsearPorcentajeFlex(celdaProg)
        : null,
  }

  // --- Zona de meses (físico-financiero transpuesto) ---
  if (columnasMes.length >= 3) {
    let primera = -1
    let ultima = -1
    let suma = 0
    let nValores = 0
    let conDecimales = false
    let conMarca = false
    let conPorcentaje = false
    for (const col of columnasMes) {
      const c = fila[col.indice]
      const s = c === null || c === undefined ? '' : String(c).trim()
      if (s === '') continue
      if (/%/.test(s)) conPorcentaje = true
      const v = parsearNumeroFlex(c)
      if (v !== null) {
        if (nValores === 0) primera = col.indice
        ultima = col.indice
        suma += v
        nValores++
        if (!Number.isInteger(v)) conDecimales = true
      } else if (esMarca(s)) {
        if (nValores === 0 && !conMarca) primera = col.indice
        ultima = col.indice
        conMarca = true
      }
    }
    if (primera >= 0) {
      const cIni = columnasMes.find((c) => c.indice === primera)
      const cFin = columnasMes.find((c) => c.indice === ultima)
      if (cIni && cFin) {
        // Solo pisar fechas si el mapa no las trajo (o traía solo mes).
        if (!f.fechaInicio) f.fechaInicio = `${cIni.anio}-${String(cIni.mes).padStart(2, '0')}-01`
        if (!f.fechaFin) f.fechaFin = finDeMes(cFin.anio, cFin.mes)
        // Importes: si TODOS los valores son ≤ 100 y hay decimales (o
        // la suma no supera 100), son porcientos del plan físico, no
        // CUP: no se inventa un costo. Si parecen importes: sumar.
        const parecenImportes =
          nValores > 0 &&
          !conPorcentaje &&
          !(suma <= 100.5 && (conDecimales || conMarca || nValores > 1))
        if (parecenImportes && f.costoPlanificado === null && suma > 0) {
          f.costoPlanificado = Math.round(suma * 100) / 100
        }
      }
    }
  }

  // --- Hito ---
  if (RE_HITO.test(f.nombre) || f.duracionDias === 0) {
    f.esHito = true
    f.duracionDias = 0
  }

  // --- Completar lo que falta ---
  let completo = ''
  if (!f.esHito && f.fechaInicio && f.fechaFin) {
    if (f.fechaFin < f.fechaInicio) {
      const tmp = f.fechaFin
      f.fechaFin = f.fechaInicio
      f.fechaInicio = tmp
      f.advertencia = 'Fechas invertidas: se reordenaron.'
    }
    if (f.duracionDias === null) {
      const d = diasContablesInclusivos(aFechaDia(f.fechaInicio)!, aFechaDia(f.fechaFin)!, modalidad)
      if (d > 0) {
        f.duracionDias = d
        completo = 'duración calculada de las fechas'
      }
    }
  }
  if (!f.esHito && f.fechaInicio && !f.fechaFin && f.duracionDias && f.duracionDias > 0) {
    const fin = sumarDiasContables(aFechaDia(f.fechaInicio)!, f.duracionDias - 1, modalidad)
    f.fechaFin = fin.toISOString().slice(0, 10)
    completo = 'fecha de fin calculada de inicio + duración'
  }
  if (!f.esHito && !f.fechaInicio && f.fechaFin && f.duracionDias && f.duracionDias > 0) {
    const inicio = restarDiasContables(aFechaDia(f.fechaFin)!, f.duracionDias - 1, modalidad)
    f.fechaInicio = inicio.toISOString().slice(0, 10)
    completo = 'fecha de inicio calculada de fin − duración'
  }
  if (completo) {
    f.advertencia = f.advertencia ? `${f.advertencia} ${completo}.` : `${completo[0]?.toUpperCase()}${completo.slice(1)}.`
  }
  return f
}

/** ¿Fila de resumen/encabezado de grupo que conviene omitir? */
function motivoOmitida(f: FilaImportada): string | null {
  if (!f.nombre) return 'fila vacía o sin nombre de actividad'
  if (RE_TOTALES.test(f.nombre)) return 'fila de totales'
  const sinPlan =
    !f.fechaInicio && !f.fechaFin && !f.duracionDias && f.costoPlanificado === null
  if (sinPlan) {
    const letras = (f.nombre.match(/[a-záéíóúñ]/gi) ?? []).length
    const esMayus = letras >= 4 && f.nombre === f.nombre.toUpperCase()
    const codigoGrupo = /^(?:[ivxlc]+|\d+)[.:]?$/.test((f.codigo ?? '').trim())
    if (esMayus || f.nombre.endsWith(':') || codigoGrupo) {
      return 'encabezado de grupo (sin fechas ni importe)'
    }
  }
  return null
}

// -------------------------------------------------------------------
// ANÁLISIS DE HOJA (pipeline completo)
// -------------------------------------------------------------------

/**
 * Analiza UNA hoja (matriz cruda de SheetJS u otra fuente) y produce
 * filas listas para importar, el mapa de columnas, notas legibles y
 * las filas omitidas. Es la función que usa el asistente de Excel;
 * re-ejecutable con ajustes manuales del usuario.
 */
export function analizarHoja(
  matrizCruda: unknown[][],
  modalidad: ModalidadDiasPlazo = MODALIDAD_DIAS_POR_DEFECTO,
  opciones: OpcionesAnalisis = {},
): AnalisisHoja {
  const omitirResumen = opciones.omitirResumen !== false
  const matriz = limpiarMatriz(matrizCruda)
  const notas: NotaAnalisis[] = []
  const vacio: AnalisisHoja = {
    indiceEncabezado: 0,
    encabezados: [],
    titulo: null,
    mapa: { nombre: 0, codigo: null, inicio: null, fin: null, duracion: null, costo: null, responsable: null, progreso: null, valido: false },
    origenMapa: {
      codigo: 'ninguno', nombre: 'ninguno', inicio: 'ninguno', fin: 'ninguno',
      duracion: 'ninguno', costo: 'ninguno', responsable: 'ninguno', progreso: 'ninguno',
    },
    confianza: 'baja',
    notas: [{ texto: 'La hoja está vacía o no tiene filas con datos.', tono: 'aviso' }],
    columnasMes: [],
    diasPrimero: true,
    filas: [],
    omitidas: [],
  }
  if (matriz.length === 0) return vacio

  // 1) Cabecera (con títulos encima y posible doble fila).
  const deteccion = detectarCabecera(matriz)
  const ancho = deteccion.encabezados.length
  if (deteccion.indice > 0 && deteccion.titulo) {
    notas.push({
      texto: `Se ignoraron ${deteccion.indice} ${deteccion.indice === 1 ? 'fila' : 'filas'} de título («${deteccion.titulo}»); la cabecera está en la fila ${deteccion.indice + 1}.`,
      tono: 'info',
    })
  } else {
    notas.push({ texto: `Cabecera en la fila 1.`, tono: 'info' })
  }
  if (deteccion.dosFilas) {
    notas.push({ texto: 'Cabecera partida en dos filas: se fusionaron (p. ej. «Fecha inicio»).', tono: 'info' })
  }

  // 2) Cuerpo y zona de meses.
  const cuerpo = matriz.slice(deteccion.indice + (deteccion.dosFilas ? 2 : 1))
  if (cuerpo.length === 0) {
    vacio.encabezados = deteccion.encabezados
    vacio.notas.push({ texto: 'La hoja solo tiene cabecera: no hay filas de actividades.', tono: 'aviso' })
    return vacio
  }
  const { columnas: columnasMes, anioImplicito } = detectarColumnasMes(deteccion.encabezados)
  const indicesMes = new Set(columnasMes.map((c) => c.indice))
  if (columnasMes.length >= 3) {
    const primera = columnasMes[0]
    const ultima = columnasMes[columnasMes.length - 1]
    notas.push({
      texto: `Formato por MESES detectado (${columnasMes.length} columnas, ${primera?.original}…${ultima?.original}): las fechas se derivan del primer y último mes con valores${anioImplicito ? ' (año inferido del actual)' : ''}.`,
      tono: 'ok',
    })
  }

  // 3) Día-primero / mes-primero.
  const diasPrimero = inferirDiaPrimero(cuerpo)
  notas.push({
    texto: diasPrimero
      ? 'Fechas interpretadas como día/mes/año (DD/MM/AAAA — convención cubana).'
      : 'Fechas interpretadas como mes/día/año (MM/DD/AAAA — formato americano detectado).',
    tono: 'info',
  })

  // 4) Mapeo de columnas (cabecera + contenido + ajustes).
  const perfiles = perfilarColumnas(cuerpo, ancho, indicesMes)
  const { mapa, origen } = mapearColumnasInteligente(deteccion.encabezados, perfiles, opciones.ajustes)
  const ETIQUETA_CAMPO: Record<CampoColumna, string> = {
    codigo: 'Código',
    nombre: 'Actividad',
    inicio: 'Inicio',
    fin: 'Fin',
    duracion: 'Duración',
    costo: 'Costo',
    responsable: 'Responsable',
    progreso: 'Avance %',
  }
  for (const campo of CAMPOS) {
    const idx = (mapa as unknown as Record<string, number | null>)[campo]
    if (idx === null || idx === undefined) continue
    const cabecera = deteccion.encabezados[idx] ?? `Columna ${idx + 1}`
    notas.push({
      texto: `«${cabecera}» → ${ETIQUETA_CAMPO[campo]} (por ${origen[campo]}).`,
      tono: origen[campo] === 'cabecera' ? 'ok' : 'info',
    })
  }
  const camposPorCabecera = CAMPOS.filter((c) => origen[c] === 'cabecera').length

  // 5) Filas.
  const filas: FilaImportada[] = []
  const omitidas: FilaOmitida[] = []
  let completadas = 0
  for (let i = 0; i < cuerpo.length; i++) {
    const fila = extraerFila(cuerpo[i] ?? [], mapa, columnasMes, diasPrimero, modalidad)
    if (/inicio \+ duración|duración de las fechas|fin − duración/.test(fila.advertencia ?? '')) completadas++
    const motivo = motivoOmitida(fila)
    if (motivo) {
      if (omitirResumen || !fila.nombre) {
        omitidas.push({ indice: i + deteccion.indice + 2, nombre: fila.nombre || '(vacía)', motivo })
        continue
      }
      fila.advertencia = fila.advertencia ? `${fila.advertencia} ${motivo}.` : `${motivo[0]?.toUpperCase()}${motivo.slice(1)}.`
    }
    if (!fila.nombre && !fila.codigo) continue
    if (!fila.nombre && fila.codigo) fila.nombre = fila.codigo
    filas.push(fila)
  }

  // 6) Confianza.
  const conFechas = (mapa.inicio !== null || mapa.fin !== null || columnasMes.length >= 3)
  const confianza: AnalisisHoja['confianza'] =
    camposPorCabecera >= 3 && origen.nombre === 'cabecera'
      ? 'alta'
      : origen.nombre !== 'ninguno' && conFechas
        ? 'media'
        : 'baja'

  if (completadas > 0) {
    notas.push({
      texto: `${completadas} ${completadas === 1 ? 'fila completada' : 'filas completadas'} automáticamente (fechas ↔ duración).`,
      tono: 'ok',
    })
  }
  if (omitidas.length > 0) {
    notas.push({
      texto: `${omitidas.length} ${omitidas.length === 1 ? 'fila omitida' : 'filas omitidas'} (totales, encabezados de grupo o vacías).`,
      tono: 'info',
    })
  }

  return {
    indiceEncabezado: deteccion.indice,
    encabezados: deteccion.encabezados,
    titulo: deteccion.titulo,
    mapa,
    origenMapa: origen,
    confianza,
    notas,
    columnasMes,
    diasPrimero,
    filas,
    omitidas,
  }
}

// -------------------------------------------------------------------
// PUNTUACIÓN DE HOJAS DEL LIBRO
// -------------------------------------------------------------------

/**
 * Puntúa todas las hojas del libro y las ordena por parecido a un
 * cronograma (cabeceras reconocidas, cantidad de fechas, filas con
 * datos, nombre de la hoja). La primera es la que se analiza por
 * defecto; la UI ofrece cambiarla.
 */
export function puntuarHojas(
  hojas: readonly { nombre: string; matriz: unknown[][] }[],
): CandidatoHoja[] {
  const candidatos: CandidatoHoja[] = hojas.map((h) => {
    const matriz = limpiarMatriz(h.matriz)
    let puntaje = 0
    let motivo = ''
    if (matriz.length === 0) {
      return { nombre: h.nombre, puntaje: 0, motivo: 'hoja vacía' }
    }
    const deteccion = detectarCabecera(matriz)
    puntaje += Math.min(40, deteccion.puntos * 10)
    let fechas = 0
    let filasDatos = 0
    for (const fila of matriz) {
      let filaConDatos = false
      for (const c of fila ?? []) {
        if (c === null || c === undefined) continue
        if (c instanceof Date) fechas++
        else if (typeof c === 'string' && parsearFechaFlex(c) !== null) fechas++
        if (String(c).trim() !== '') filaConDatos = true
      }
      if (filaConDatos) filasDatos++
    }
    puntaje += Math.min(30, fechas * 1.5)
    puntaje += Math.min(20, filasDatos * 0.4)
    const nombreNorm = normalizarTexto(h.nombre)
    if (/cronogram|programa|plan|gantt|actividad|obra|schedule/.test(nombreNorm)) puntaje += 12
    if (/portada|resumen|instrucc|nota|config|par[aá]metro|leyenda/.test(nombreNorm)) puntaje -= 18
    puntaje = Math.max(0, Math.min(100, Math.round(puntaje)))
    motivo = `cabecera ${deteccion.puntos >= 1.5 ? 'reconocida' : 'sin reconocer'}, ${fechas} ${fechas === 1 ? 'fecha' : 'fechas'}, ${filasDatos} ${filasDatos === 1 ? 'fila' : 'filas'}`
    return { nombre: h.nombre, puntaje, motivo }
  })
  return candidatos.sort((a, b) => b.puntaje - a.puntaje)
}

// -------------------------------------------------------------------
// LIMPIEZA DE TEXTO OCR (imagen → texto → filas)
// -------------------------------------------------------------------

/** Caracteres que el OCR confunde con dígitos dentro de tokens numéricos. */
const CONFUSIONES_OCR: Readonly<Record<string, string>> = {
  O: '0',
  o: '0',
  Q: '0',
  l: '1',
  I: '1',
  '|': '1',
  '¦': '1',
}

/** ¿El token es «numérico» (cifras, fechas, importes, %)? */
function esTokenCifrado(t: string): boolean {
  if (!t || /\s/.test(t)) return false
  if (!/\d/.test(t)) return false
  let utiles = 0
  for (const ch of t) {
    if (/[0-9/.\-,%\s]/.test(ch) || ch in CONFUSIONES_OCR) utiles++
  }
  return utiles / t.length >= 0.6
}

/** Corrige confusiones de caracteres SOLO dentro de un token cifrado. */
function arreglarCifraOCR(t: string): string {
  return t
    .split('')
    .map((ch) => CONFUSIONES_OCR[ch] ?? ch)
    .join('')
}

/** ¿Línea de marco/tabla sin contenido real? */
function esLineaBasura(linea: string): boolean {
  const s = linea.trim()
  if (!s) return true
  if (/^[-=_~+·.:;,\s|]+$/.test(s)) return true
  // Bordes detectados como filas de «IIII» o «1111» con separadores.
  if (/^[\sIl1|¦:;.\-_—=·]+$/.test(s)) return true
  return false
}

/**
 * ¿Línea de CABECERA de tabla («No. Actividad Inicio Fin…»)? La
 * mitad o más de sus tokens son sinónimos de campo conocidos y no
 * lleva fechas. Se elimina del texto OCR para que no se importe
 * como una actividad fantasma.
 */
function esLineaCabecera(linea: string): boolean {
  const s = linea.trim()
  if (!s) return false
  if (/\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}/.test(s)) return false // trae fechas → no es cabecera
  if (/\d/.test(s) && /\d\s*%/.test(s)) return false
  const tokens = s.split(/[\s|,;·]+/).map((t) => normalizarTexto(t)).filter(Boolean)
  if (tokens.length < 3 || tokens.length > 12) return false
  let sinonimos = 0
  for (const t of tokens) {
    let es = false
    for (const campo of CAMPOS) {
      if (SINONIMOS[campo].includes(t)) {
        es = true
        break
      }
    }
    if (es) sinonimos++
  }
  return sinonimos >= 3 && sinonimos / tokens.length >= 0.5
}

/** ¿Título en mayúsculas sin cifras (cabecera del documento)? */
function esLineaTitulo(linea: string): boolean {
  const s = linea.trim()
  if (!s || /\d/.test(s)) return false
  const letras = (s.match(/[a-záéíóúñ]/gi) ?? []).length
  if (letras < 6) return false
  const mayusculas = (s.match(/[A-ZÁÉÍÓÚÑ]/g) ?? []).length
  return mayusculas === letras && s.split(/\s+/).length >= 2
}

/**
 * Limpia el texto crudo que devuelve el OCR para que el parser
 * flexible (parsearFilasTexto) lo entienda mejor:
 *   - junta fechas e importes partidos («05/01 / 2026», «1 234,56»);
 *   - corrige O→0 e I/l→1 solo en tokens numéricos;
 *   - «50 %» → «50%»;
 *   - elimina líneas de marco y espacios duplicados.
 */
export function mejorarTextoOCR(texto: string): string {
  const lineas: string[] = []
  for (const bruta of texto.split(/\r?\n/)) {
    let l = bruta
      .replace(/[\u201c\u201d\u2018\u2019\u00b7\u2022\u2026]/g, ' ')
      .replace(/(\d)\s*([/\-.,])\s*(\d)/g, '$1$2$3')
      .replace(/(\d)\s+%/g, '$1%')
    // Tokens: corregir solo los numéricos.
    l = l
      .split(/(\s+)/)
      .map((tok) => (esTokenCifrado(tok) ? arreglarCifraOCR(tok) : tok))
      .join('')
    l = l.replace(/ {2,}/g, ' ')
    if (!esLineaBasura(l) && !esLineaTitulo(l) && !esLineaCabecera(l)) lineas.push(l)
  }
  return lineas.join('\n')
}
