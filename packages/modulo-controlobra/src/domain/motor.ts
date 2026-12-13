/**
 * ============================================================================
 * MOTOR DE DOMINIO — Saldos, descuentos automáticos y detección de excesos
 * ============================================================================
 * Regla de negocio central del inversionista:
 *   saldoCantidad(partida) = Σ volúmenes (contrato + suplementos)
 *                          − Σ cantidades certificadas acumuladas
 *
 * Las certificaciones PRECONS presentan cantidades ACUMULADAS (no
 * incrementales). El incremento de esta certificación es:
 *   delta = cantidadAcumLinea − ΣCertificacionesAnteriores(partida)
 *
 * Exceso: certificadoAcumulado > contratadoTotal (por cantidad y valor).
 * ============================================================================
 */
import type {
  Partida, Certificacion, LineaCertificacion, SaldoPartida, ResumenObra,
  Obra, Suplemento, ExcesoPartida, AnalisisCertificacion, OrigenPartida,
  ConceptoNormativo, ComparacionNormativa,
} from '../shared/types'

export const EPS = 1e-6

/** Suma de volúmenes contratados por partida (el propio campo `cantidad`) */
export function contratadoDe(partida: Partida): number {
  return partida.cantidad
}

/**
 * Clave de agrupación canónica: SOLO el código RC/UO.
 * Racional de dominio: el constructor certifica por código de actividad y no
 * siempre repite la etapa/listado del presupuesto; además el mismo código
 * puede aparecer en varios listados (Puente, Ranchon…) o etapas con más
 * volumen. El techo real del inversionista es la SUMA de todo lo contratado
 * y suplementado para ese código en la obra.
 */
export function keyPartida(p: { codigo: string; etapa?: string }): string {
  return p.codigo
}

/**
 * Construye el mapa de partidas certificables de una obra.
 * Colisión: si el mismo código+etapa aparece en varias partidas (p.ej. el
 * presupuesto tiene el RC repetido en brigadas distintas), se SUMAN los
 * volúmenes (criterio conservador del inversionista: el techo es el total
 * presupuestado para esa actividad).
 */
export interface PartidaAgrupada {
  key: string
  codigo: string
  descripcion: string
  um: string
  etapa: string
  orígenes: OrigenPartida[]
  partidaIds: string[]
  contratado: number
  /** Precio unitario de referencia (primera partida del grupo) */
  precioUnitario: number
  /** Suma de importes contratados del grupo */
  importeContratado: number
}

export function agruparPartidas(partidas: Partida[]): Map<string, PartidaAgrupada> {
  const map = new Map<string, PartidaAgrupada>()
  for (const p of partidas) {
    if (p.deleted) continue
    const key = keyPartida(p)
    const existing = map.get(key)
    if (existing) {
      existing.contratado += p.cantidad
      existing.importeContratado += p.importe
      if (!existing.partidaIds.includes(p.id)) existing.partidaIds.push(p.id)
      if (!existing.orígenes.some((o) => JSON.stringify(o) === JSON.stringify(p.origen))) {
        existing.orígenes.push(p.origen)
      }
    } else {
      map.set(key, {
        key, codigo: p.codigo, descripcion: p.descripcion, um: p.um, etapa: p.etapa || '',
        orígenes: [p.origen], partidaIds: [p.id], contratado: p.cantidad,
        precioUnitario: p.precioUnitario, importeContratado: p.importe,
      })
    }
  }
  return map
}

/** Certificado acumulado por partida-agrupada (todas las certificaciones confirmadas) */
export function certificadoAcumulado(
  lineas: LineaCertificacion[],
): Map<string, number> {
  const m = new Map<string, number>()
  for (const l of lineas) {
    if (!l.partidaId) continue
    // La clave se resuelve vía partidaId → se agrupa fuera; aquí devolvemos por partidaId
    m.set(l.partidaId, (m.get(l.partidaId) || 0) + l.cantidad)
  }
  return m
}

/**
 * SALDOS completos de una obra: tabla viva para la UI.
 */
export function calcularSaldos(
  partidas: Partida[],
  lineasCert: LineaCertificacion[],
): SaldoPartida[] {
  // 1. Map partidaId → partida (para resolver líneas certificadas)
  const byId = new Map(partidas.map((p) => [p.id, p]))
  const grupos = agruparPartidas(partidas)
  // partidaId → key de grupo
  const idToKey = new Map(partidas.map((p) => [p.id, keyPartida(p)]))

  // 2. Certificado acumulado por KEY de grupo (suma todas las líneas matcheadas)
  const certPorKey = new Map<string, { cantidad: number; importe: number }>()
  for (const l of lineasCert) {
    if (!l.partidaId) continue
    const partida = byId.get(l.partidaId)
    if (!partida) continue
    const key = idToKey.get(l.partidaId)!
    const acc = certPorKey.get(key) || { cantidad: 0, importe: 0 }
    acc.cantidad += l.cantidad
    acc.importe += l.importe
    certPorKey.set(key, acc)
  }

  // 3. Componer saldos
  const saldos: SaldoPartida[] = []
  for (const g of grupos.values()) {
    const cert = certPorKey.get(g.key) || { cantidad: 0, importe: 0 }
    const saldo = g.contratado - cert.cantidad
    const importeSaldo = g.importeContratado - cert.importe
    const pct = g.contratado > EPS ? (cert.cantidad / g.contratado) * 100 : (cert.cantidad > 0 ? Infinity : 0)
    saldos.push({
      partidaId: g.partidaIds[0],
      codigo: g.codigo,
      descripcion: g.descripcion,
      um: g.um,
      etapa: g.etapa || undefined,
      origen: g.orígenes[0],
      contratado: g.contratado,
      certificadoAcumulado: cert.cantidad,
      saldoCantidad: saldo,
      importeContratado: g.importeContratado,
      importeCertificado: cert.importe,
      importeSaldo,
      pctEjecutado: pct === Infinity ? 9999 : pct,
      excedida: cert.cantidad > g.contratado + EPS,
    })
  }
  saldos.sort((a, b) => a.codigo.localeCompare(b.codigo))
  return saldos
}

/* ------------------------------------------------------------------ */
/* v1.4.0: actividades cerca del techo (alerta temprana)                */
/* ------------------------------------------------------------------ */

/**
 * Umbral (% de ejecución) a partir del cual una actividad se considera
 * «al límite del techo». Lo elige el inversionista como alerta temprana:
 * con ≥90% ejecutado conviene revisar el contrato antes de la próxima
 * certificación (solicitar suplemento o frenar esa actividad).
 */
export const UMBRAL_AL_LIMITE_PCT = 90

/**
 * Actividades CERCA DEL TECHO pero NO excedidas: ejecución ≥ umbral%
 * (90% por defecto) sin superar el 100%. Las excedidas van aparte (ya
 * se reportan en rojo); esta lista es la alerta temprana del inversionista.
 * Orden: mayor % de ejecución primero.
 */
export function detectarCercaDeTecho(saldos: SaldoPartida[], umbral: number = UMBRAL_AL_LIMITE_PCT): SaldoPartida[] {
  return saldos
    .filter((s) => !s.excedida && s.certificadoAcumulado > 0 && s.pctEjecutado >= umbral)
    .sort((a, b) => b.pctEjecutado - a.pctEjecutado || b.importeSaldo - a.importeSaldo)
}

/** Estado legible de una actividad para tablas y exportaciones */
export function estadoActividad(s: SaldoPartida): 'Excedida' | 'Al límite' | 'Saldo' {
  if (s.excedida) return 'Excedida'
  if (s.pctEjecutado >= UMBRAL_AL_LIMITE_PCT && s.certificadoAcumulado > 0) return 'Al límite'
  return 'Saldo'
}

/**
 * RESUMEN de saldos + alertas para el reporte ejecutivo (exportar/imprimir).
 * Concentra lo que el inversionista mira primero: excesos y al límite.
 */
export interface ResumenAlertas {
  excedidas: SaldoPartida[]
  alLimite: SaldoPartida[]
  /** Valor pendiente en las actividades al límite (lo que queda por certificar ahí) */
  pendienteAlLimiteCUP: number
}

export function resumirAlertas(saldos: SaldoPartida[]): ResumenAlertas {
  const excedidas = saldos.filter((s) => s.excedida)
  const alLimite = detectarCercaDeTecho(saldos)
  return {
    excedidas,
    alLimite,
    pendienteAlLimiteCUP: alLimite.reduce((a, s) => a + Math.max(0, s.importeSaldo), 0),
  }
}

/**
 * ANÁLISIS DE EXCESOS de una certificación candidata contra el presupuesto.
 *
 * @param partidas           partidas vigentes de la obra (contrato + suplementos)
 * @param lineasPrevias      líneas de TODAS las certificaciones anteriores
 * @param lineasNuevas       líneas de la certificación que se importa
 *                           (cantidades ACUMULADAS según PRECONS)
 * @param valorTotal         valor TOTAL de la certificación (renglones + suministros)
 * @param valorSuministros   valor de los suministros incluidos
 */
export function analizarCertificacion(
  partidas: Partida[],
  lineasPrevias: LineaCertificacion[],
  lineasNuevas: LineaCertificacion[],
  valorTotal?: number,
  valorSuministros?: number,
): AnalisisCertificacion {
  const grupos = agruparPartidas(partidas)
  const idToKey = new Map(partidas.map((p) => [p.id, keyPartida(p)]))

  // Acumulado previo por key (de certificaciones ya confirmadas)
  const previoPorKey = new Map<string, number>()
  for (const l of lineasPrevias) {
    if (!l.partidaId) continue
    const key = idToKey.get(l.partidaId)
    if (!key) continue
    previoPorKey.set(key, (previoPorKey.get(key) || 0) + l.cantidad)
  }

  const excesos: ExcesoPartida[] = []
  const noEncontradas: AnalisisCertificacion['noEncontradas'] = []
  let valorCertificado = 0

  // Map de las líneas nuevas por partida presupuestada (matching ya hecho por
  // partidaId en el orquestador); las sin match van a "no encontradas".
  // Las líneas de SUMINISTRO (codigoSuministro) no son certificables: se
  // excluyen del análisis por actividad; su valor entra por valorTotal.
  const nuevasPorKey = new Map<string, { cantidad: number; importe: number; descripcion: string; um: string }>()
  for (const l of lineasNuevas) {
    if (l.codigoSuministro) continue // suministro: solo cuenta en valorTotal/valorSuministros
    valorCertificado += l.importe
    if (!l.partidaId) {
      const g2 = noEncontradas.find((n) => n.codigo === l.codigo)
      if (g2) { g2.cantidad += l.cantidad; g2.importe += l.importe }
      else noEncontradas.push({ codigo: l.codigo, descripcion: l.descripcion, cantidad: l.cantidad, importe: l.importe })
      continue
    }
    const key = idToKey.get(l.partidaId)
    if (!key) {
      noEncontradas.push({ codigo: l.codigo, descripcion: l.descripcion, cantidad: l.cantidad, importe: l.importe })
      continue
    }
    const acc = nuevasPorKey.get(key) || { cantidad: 0, importe: 0, descripcion: l.descripcion, um: l.um }
    acc.cantidad += l.cantidad
    acc.importe += l.importe
    nuevasPorKey.set(key, acc)
  }

  for (const [key, nueva] of nuevasPorKey) {
    const g = grupos.get(key)
    if (!g) {
      // La actividad no existe en presupuesto ni suplementos → exceso total
      noEncontradas.push({ codigo: key.split('::')[0], descripcion: nueva.descripcion, cantidad: nueva.cantidad, importe: nueva.importe })
      continue
    }
    const certificadoAcum = (previoPorKey.get(key) || 0) + nueva.cantidad
    if (certificadoAcum > g.contratado + EPS) {
      const excesoCantidad = certificadoAcum - g.contratado
      excesos.push({
        codigo: g.codigo,
        descripcion: g.descripcion,
        um: g.um,
        volumenContratado: g.contratado,
        certificadoAcumulado: certificadoAcum,
        excesoCantidad,
        precioUnitario: g.precioUnitario,
        valorExcesoCUP: excesoCantidad * g.precioUnitario,
        partidaId: g.partidaIds[0],
      })
    }
  }

  // Las no encontradas también cuentan como exceso en valor (no hay techo)
  const valorNoEncontradas = noEncontradas.reduce((a, n) => a + n.importe, 0)
  const valorRenglones = valorCertificado
  const vTotal = valorTotal != null ? valorTotal : valorRenglones
  const vSums = valorSuministros != null ? valorSuministros : Math.max(0, vTotal - valorRenglones)

  return {
    excesos: excesos.sort((a, b) => b.valorExcesoCUP - a.valorExcesoCUP),
    nActividadesExceso: excesos.length + noEncontradas.length,
    valorExcesoCUP: excesos.reduce((a: number, e: ExcesoPartida) => a + e.valorExcesoCUP, 0) + valorNoEncontradas,
    valorCertificadoCUP: valorRenglones,
    valorTotalCUP: vTotal,
    valorSuministrosCUP: vSums,
    nLineas: lineasNuevas.filter((l) => !l.codigoSuministro).length,
    nLineasSuministro: lineasNuevas.filter((l) => l.codigoSuministro).length,
    nNoEncontradas: noEncontradas.length,
    noEncontradas,
  }
}

/**
 * COMPARACIÓN CONTRA LA TABLA NORMATIVA (hoja resumen del constructor).
 * Control clave del inversionista: lo certificado acumulado (renglones +
 * suministros de TODAS las certificaciones incluida la nueva) no puede
 * superar el concepto 17 "Precio del Servicio de Construcción" (ni los
 * parciales si el constructor los detalle).
 */
export function compararNormativa(
  conceptos: ConceptoNormativo[],
  valorCertificadoAcumuladoCUP: number,
): ComparacionNormativa | undefined {
  if (!conceptos.length) return undefined
  // Concepto 17 = Precio del Servicio de Construcción (techo de facturación)
  const c17 = conceptos.find((c) => !c.deleted && c.numero === '17')
  if (!c17) return undefined
  const acumulado = valorCertificadoAcumuladoCUP
  return {
    concepto: c17.numero,
    descripcion: c17.descripcion,
    valorNormativaCUP: c17.importeCUP,
    valorAcumuladoCUP: acumulado,
    diferenciaCUP: acumulado - c17.importeCUP,
    pasado: acumulado > c17.importeCUP + EPS,
  }
}

/** Resumen ejecutivo de una obra para el dashboard */
export function resumirObra(
  obra: Obra,
  partidas: Partida[],
  suplementos: Suplemento[],
  certificaciones: Certificacion[],
  lineasCert: LineaCertificacion[],
  conceptosNormativa?: ConceptoNormativo[],
): ResumenObra {
  const saldos = calcularSaldos(partidas, lineasCert)
  // Presupuesto: renglones + suministros (ambos aportan valor al contrato)
  const presupuestoContrato = partidas
    .filter((p) => !p.deleted && p.origen.tipo === 'contrato')
    .reduce((a, p) => a + p.importe, 0)
  const presupuestoSupl = partidas
    .filter((p) => !p.deleted && p.origen.tipo === 'suplemento')
    .reduce((a, p) => a + p.importe, 0)
  const total = presupuestoContrato + presupuestoSupl
  // Desglose: renglones certificables vs suministros (materiales)
  const presupuestoRenglones = partidas
    .filter((p) => !p.deleted && !p.codigoSuministro)
    .reduce((a, p) => a + p.importe, 0)
  const presupuestoSuministros = partidas
    .filter((p) => !p.deleted && p.codigoSuministro)
    .reduce((a, p) => a + p.importe, 0)
  // Certificado acumulado: monto TOTAL de cada certificación (ren + suministros)
  const certsVivas = certificaciones.filter((c) => !c.deleted)
  const certificado = certsVivas.reduce((a, c) => a + c.montoCUP, 0)
  const certificadoRenglones = certsVivas.reduce((a, c) => a + (c.montoRenglonesCUP ?? 0), 0)
  const certificadoSuministros = Math.max(0, certificado - certificadoRenglones)
  const excedidas = saldos.filter((s) => s.excedida)
  const ultimaCert = [...certsVivas]
    .sort((a, b) => a.fechaRegistro.localeCompare(b.fechaRegistro)).at(-1)

  return {
    obra,
    presupuestoContratoCUP: presupuestoContrato,
    presupuestoSuplementosCUP: presupuestoSupl,
    presupuestoTotalCUP: total,
    presupuestoRenglonesCUP: presupuestoRenglones,
    presupuestoSuministrosCUP: presupuestoSuministros,
    certificadoAcumuladoCUP: certificado,
    certificadoRenglonesCUP: certificadoRenglones,
    certificadoSuministrosCUP: certificadoSuministros,
    saldoPorCertificarCUP: total - certificado,
    pctEjecutado: total > 0 ? (certificado / total) * 100 : 0,
    nPartidas: saldos.length,
    nPartidasExcedidas: excedidas.length,
    nCertificaciones: certsVivas.length,
    valorTotalExcesosCUP: excedidas.reduce((a, s) => {
      // exceso en valor = importeCertificado − importeContratado (si supera)
      const exc = Math.max(0, s.importeCertificado - s.importeContratado)
      return a + exc
    }, 0),
    ultimaCertificacion: ultimaCert
      ? { numero: ultimaCert.numero, periodo: ultimaCert.periodo, fecha: ultimaCert.fechaRegistro }
      : undefined,
    conceptosNormativa: conceptosNormativa?.filter((c) => !c.deleted),
  }
}
