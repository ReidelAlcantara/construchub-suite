/**
 * CLASIFICACIÓN DE LÍNEAS DE CERTIFICACIÓN — desglose para revisión.
 *
 * Contexto (petición del propietario): al importar una certificación el
 * wizard muestra contratadas/excedidas y las «actividades no
 * presupuestadas» (sin contrato) en una lista mínima — pero DESPUÉS de
 * importar no había forma de revisarlas. Los datos ya viven en Dexie
 * (líneas con partidaId=null), así que este módulo las organiza para
 * la vista de detalle y para el consolidado de toda la obra.
 *
 * La unidad de control es la ACTIVIDAD (código RC), igual que en el
 * motor: el techo es la suma de volúmenes contratados+suplementados del
 * código en toda la obra (agruparPartidas) y lo certificado es el
 * acumulado de TODAS las certificaciones. Por eso el desglose agrupa
 * las líneas de la certificación por código (un mismo RC puede aparecer
 * en varios listados del Excel) — así los conteos coinciden con el
 * análisis congelado (nActividadesExceso, noEncontradas) y el exceso
 * nunca se cuenta doble.
 *
 * Categorías de una actividad en una certificación:
 *  - «noContratada»: renglón RC/UO sin partida presupuestada
 *    (partidaId=null) — se certificó algo que NO está en contrato ni
 *    suplementos: riesgo directo para el inversionista.
 *  - «excedida»: acumulado certificado del código (todas las certs,
 *    incluida esta) supera el techo contratado.
 *  - «contratada»: matcheada y dentro del techo.
 * Los suministros (filas de material) van aparte, línea a línea: no
 * son certificables solos y no descuentan techo.
 */
import type { Certificacion, LineaCertificacion, Partida } from '../shared/types'
import { agruparPartidas, keyPartida } from './motor'

export type CategoriaActividad = 'contratada' | 'excedida' | 'noContratada'

/** Una actividad (código RC) dentro de una certificación, con su rol. */
export interface ActividadCert {
  categoria: CategoriaActividad
  codigo: string
  descripcion: string
  um: string
  /** Cantidad certificada de esta actividad EN ESTA certificación */
  cantidad: number
  precioUnitario: number
  /** Importe de la actividad en esta certificación (CUP) */
  importe: number
  /** Techo contratado del código (contrato+suplementos) — matcheadas */
  contratado?: number
  /** Acumulado certificado del código en TODAS las certs (incluida esta) */
  certificadoAcumulado?: number
  /** Exceso de cantidad sobre el techo — solo «excedida» */
  excesoCantidad?: number
  /** Nº de líneas del código agrupadas en esta entrada */
  nLineas: number
}

export interface DesgloseCertificacion {
  contratadas: ActividadCert[]
  excedidas: ActividadCert[]
  noContratadas: ActividadCert[]
  /** Suministros (materiales) — línea a línea, sin agrupar */
  suministros: { linea: LineaCertificacion }[]
  /** Suma de importes de las actividades no contratadas (CUP) */
  valorNoContratadasCUP: number
  /** Valor del exceso de las actividades excedidas (CUP) */
  valorExcedidasCUP: number
}

/** Ceil saneado para comparaciones de punto flotante (cantidades PRECONS). */
const EPS = 1e-9

/**
 * Desglose de UNA certificación contra el presupuesto: agrupa las
 * líneas del cert por código y clasifica cada actividad.
 * `todasLasLineas` son las líneas de todas las certificaciones de la
 * obra (para el acumulado por código); se filtran al cert pasado.
 */
export function clasificarLineasCert(
  partidas: Partida[],
  todasLasLineas: LineaCertificacion[],
  cert: Pick<Certificacion, 'id'>,
): DesgloseCertificacion {
  // Techos por código: solo renglones certificables (los suministros no
  // inflan el techo) — misma regla del motor.
  const renglones = partidas.filter((p) => !p.codigoSuministro)
  const grupos = agruparPartidas(renglones)
  const techoPorKey = new Map<string, number>()
  for (const [key, g] of grupos) techoPorKey.set(key, g.contratado)

  // Acumulado certificado por key en TODAS las certs (renglones; los
  // suministros y las no encontradas no descuentan techo).
  const acumPorKey = new Map<string, number>()
  for (const l of todasLasLineas) {
    if (l.codigoSuministro || !l.partidaId) continue
    acumPorKey.set(keyPartida(l), (acumPorKey.get(keyPartida(l)) ?? 0) + l.cantidad)
  }

  // Agrupar las líneas de ESTA certificación por código (la unidad de
  // control es la actividad, no la fila del Excel).
  const porKey = new Map<string, { descripcion: string; um: string; cantidad: number; importe: number; precioUnitario: number; nLineas: number }>()
  const desglose: DesgloseCertificacion = {
    contratadas: [], excedidas: [], noContratadas: [], suministros: [],
    valorNoContratadasCUP: 0, valorExcedidasCUP: 0,
  }
  for (const l of todasLasLineas) {
    if (l.certificacionId !== cert.id) continue
    if (l.codigoSuministro) {
      desglose.suministros.push({ linea: l })
      continue
    }
    const key = keyPartida(l)
    const acc = porKey.get(key) ?? {
      descripcion: l.descripcion, um: l.um,
      cantidad: 0, importe: 0, precioUnitario: l.precioUnitario, nLineas: 0,
    }
    acc.cantidad += l.cantidad
    acc.importe += l.importe
    // el precio de la primera línea es el de referencia del grupo
    if (acc.nLineas === 0) acc.precioUnitario = l.precioUnitario
    acc.nLineas += 1
    porKey.set(key, acc)
  }

  for (const [key, a] of porKey) {
    const techo = techoPorKey.get(key)
    const base = {
      codigo: key.split('::')[0], descripcion: a.descripcion, um: a.um,
      cantidad: a.cantidad, precioUnitario: a.precioUnitario,
      importe: a.importe, nLineas: a.nLineas,
    }
    if (techo == null) {
      // Sin partida presupuestada: no hay techo, todo es riesgo.
      desglose.noContratadas.push({ ...base, categoria: 'noContratada' })
      desglose.valorNoContratadasCUP += a.importe
      continue
    }
    const acum = acumPorKey.get(key) ?? 0
    if (acum - techo > EPS) {
      // El exceso de la actividad: lo que el acumulado supera el techo,
      // acotado a lo certificado en ESTA cert (si el exceso empezó en
      // certs anteriores, toda esta certificación es exceso).
      const exceso = Math.min(a.cantidad, acum - techo)
      desglose.excedidas.push({
        ...base, categoria: 'excedida',
        contratado: techo, certificadoAcumulado: acum, excesoCantidad: exceso,
      })
      desglose.valorExcedidasCUP += exceso * a.precioUnitario
    } else {
      desglose.contratadas.push({
        ...base, categoria: 'contratada',
        contratado: techo, certificadoAcumulado: acum,
      })
    }
  }
  // Orden estable y útil: mayor importe primero dentro de cada grupo.
  const porImporte = (x: ActividadCert, y: ActividadCert) => y.importe - x.importe
  desglose.contratadas.sort(porImporte)
  desglose.excedidas.sort((x, y) => (y.excesoCantidad ?? 0) * y.precioUnitario - (x.excesoCantidad ?? 0) * x.precioUnitario)
  desglose.noContratadas.sort(porImporte)
  return desglose
}

/**
 * CONSOLIDADO DE ACTIVIDADES NO CONTRATADAS de toda la obra: agrupa por
 * código las líneas sin partida de TODAS las certificaciones, con el
 * total acumulado y en qué certificaciones apareció cada código.
 * Ordenado por importe total descendente (el mayor riesgo primero).
 */
export interface NoContratadaConsolidada {
  codigo: string
  descripcion: string
  um: string
  /** Cantidad total certificada sin contrato (todas las certs) */
  cantidad: number
  precioUnitario: number
  /** Importe total sin contrato (CUP) */
  importe: number
  /** Nº de certificaciones donde aparece el código */
  nCertificaciones: number
  /** Números de certificación donde aparece (ordenados) */
  certificaciones: number[]
}

export function consolidarNoContratadas(
  certs: Certificacion[],
  todasLasLineas: LineaCertificacion[],
): NoContratadaConsolidada[] {
  const numeroPorId = new Map(certs.map((c) => [c.id, c.numero]))
  const porCodigo = new Map<string, NoContratadaConsolidada & { certs: Set<number> }>()
  for (const l of todasLasLineas) {
    if (l.partidaId || l.codigoSuministro) continue
    let acc = porCodigo.get(l.codigo)
    if (!acc) {
      acc = {
        codigo: l.codigo, descripcion: l.descripcion, um: l.um,
        cantidad: 0, precioUnitario: l.precioUnitario, importe: 0,
        nCertificaciones: 0, certificaciones: [], certs: new Set(),
      }
      porCodigo.set(l.codigo, acc)
    }
    acc.cantidad += l.cantidad
    acc.importe += l.importe
    acc.certs.add(numeroPorId.get(l.certificacionId) ?? 0)
  }
  return [...porCodigo.values()]
    .map(({ certs: set, ...fila }) => ({
      ...fila,
      nCertificaciones: set.size,
      certificaciones: [...set].sort((a, b) => a - b),
    }))
    .sort((a, b) => b.importe - a.importe)
}
