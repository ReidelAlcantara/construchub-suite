/**
 * ============================================================================
 * ORQUESTADOR DE IMPORTACIÓN — aplica un parse a la BD local
 * ============================================================================
 * Flujos:
 *   importarContrato(obraId, parse)      → crea partidas origen=contrato
 *   importarSuplemento(obraId, parse)    → crea partidas origen=suplemento
 *   importarCertificacion(obraId, parse) → analiza excesos ANTES de guardar,
 *                                          luego descuenta y congela snapshot
 * ============================================================================
 */
import { db, uuid, nowISO } from '@/db'
import type {
  AnalisisCertificacion, Certificacion, ComparacionNormativa, ConceptoNormativo,
  ImportPreview, LineaCertificacion, Obra, Partida, Suplemento, TipoDocumento, UUID,
} from '@/shared/types'
import { analizarCertificacion, compararNormativa, keyPartida } from '@/domain/motor'
import type { NormativaParseada, PresupuestoParseado } from '@/importador/parser'

/**
 * Construye una Partida desde una fila parseada. Los SUMINISTROS se guardan
 * con cantidad 0 para que NO inflen los techos de certificación (regla: solo
 * los renglones RC/UO son certificables) pero conservando su importe, que sí
 * forma parte del valor del contrato.
 */
function aPartida(obraId: UUID, r: PresupuestoParseado['bloques'][number]['renglones'][number], origen: Partida['origen'], ts: string): Partida {
  const esSum = !!r.codigoSuministro
  return {
    id: uuid(),
    obraId,
    codigo: r.codigo,
    codigoSuministro: r.codigoSuministro,
    descripcion: r.descripcion,
    um: r.um,
    cantidad: esSum ? 0 : r.cantidad,
    precioUnitario: r.precioUnitario,
    importe: r.importe,
    etapa: r.etapa || undefined,
    brigada: r.brigada || undefined,
    listado: r.listado || undefined,
    origen,
    createdAt: ts,
    updatedAt: ts,
    rev: 1,
    deleted: 0,
  }
}

/* ------------------------------------------------------------------ */
/* Contrato                                                            */
/* ------------------------------------------------------------------ */

export async function importarContrato(obraId: UUID, p: PresupuestoParseado): Promise<{ nPartidas: number; monto: number }> {
  const renglones = p.bloques.flatMap((b) => b.renglones)
  if (!renglones.length) throw new Error('El archivo no contiene renglones para importar.')
  const yaHay = await db.partidas.where('obraId').equals(obraId).filter((x) => x.origen.tipo === 'contrato' && !x.deleted).count()
  if (yaHay > 0) throw new Error('Esta obra ya tiene un presupuesto de contrato importado. Elimínelo antes de reimportar.')

  const ts = nowISO()
  // partidas: renglones certificables (cantidad real) + suministros (cantidad 0)
  const partidas = renglones.map((r) => aPartida(obraId, r, { tipo: 'contrato' }, ts))
  // monto del contrato: TODO lo importado (renglones + suministros)
  const monto = partidas.reduce((a, x) => a + x.importe, 0)
  await db.transaction('rw', db.partidas, db.obras, async () => {
    await db.partidas.bulkPut(partidas)
    const obra = await db.obras.get(obraId)
    if (obra) {
      obra.montoContratoCUP = monto
      obra.updatedAt = ts
      obra.rev++
      await db.obras.put(obra)
    }
  })
  return { nPartidas: partidas.length, monto }
}

/* ------------------------------------------------------------------ */
/* Suplemento                                                          */
/* ------------------------------------------------------------------ */

export async function importarSuplemento(
  obraId: UUID,
  p: PresupuestoParseado,
  numero: number,
  descripcion: string,
): Promise<{ suplementoId: UUID; nPartidas: number; monto: number }> {
  const renglones = p.bloques.flatMap((b) => b.renglones)
  if (!renglones.length) throw new Error('El archivo no contiene renglones para importar.')
  const existentes = await db.suplementos.where('obraId').equals(obraId).toArray()
  if (existentes.some((s) => s.numero === numero && !s.deleted)) {
    throw new Error(`Ya existe el suplemento No. ${numero} en esta obra.`)
  }

  const ts = nowISO()
  const suplId = uuid()
  const partidas = renglones.map((r) => aPartida(obraId, r, { tipo: 'suplemento', suplementoId: suplId, numeroSuplemento: numero }, ts))
  // monto TOTAL (ren + suministros) y desglose de renglones
  const montoTotal = partidas.reduce((a, x) => a + x.importe, 0)
  const montoRenglones = partidas.filter((x) => !x.codigoSuministro).reduce((a, x) => a + x.importe, 0)
  const suplemento: Suplemento = {
    id: suplId, obraId, numero, descripcion,
    fecha: p.cabecera.fecha || ts,
    montoCUP: montoTotal,
    montoRenglonesCUP: montoRenglones,
    nListados: p.bloques.length,
    createdAt: ts, updatedAt: ts, rev: 1, deleted: 0,
  }
  await db.transaction('rw', db.suplementos, db.partidas, db.obras, async () => {
    await db.suplementos.put(suplemento)
    await db.partidas.bulkPut(partidas)
    const obra = await db.obras.get(obraId)
    if (obra) {
      obra.montoSuplementosCUP += suplemento.montoCUP
      obra.updatedAt = ts
      obra.rev++
      await db.obras.put(obra)
    }
  })
  return { suplementoId: suplId, nPartidas: partidas.length, monto: suplemento.montoCUP }
}

/* ------------------------------------------------------------------ */
/* Certificación (el corazón del control del inversionista)             */
/* ------------------------------------------------------------------ */

export interface ResultadoCertificacion {
  certificacionId: UUID
  analisis: AnalisisCertificacion
  nLineas: number
  /** Las líneas con partidaId=null son actividades no presupuestadas */
  nNoEncontradas: number
}

/**
 * Matching de una línea certificada contra partidas presupuestadas.
 * La clave canónica es el CÓDIGO RC (ver keyPartida en motor.ts): el techo por
 * actividad es la suma de todos los volúmenes con ese código en la obra.
 */
export function matchPartida(
  _idxExacto: Map<string, Partida>,
  porCodigo: Map<string, Partida[]>,
  codigo: string,
  _etapa: string | undefined,
): Partida | null {
  const porCod = porCodigo.get(codigo)
  // Cualquier partida del código sirve: el motor agrupa por keyPartida (código)
  // y suma los volúmenes contratados de todo el grupo.
  return porCod?.[0] ?? null
}

/**
 * Analiza (sin guardar) una certificación: preview de excesos + normativa.
 */
export async function previsualizarCertificacion(
  obraId: UUID,
  p: PresupuestoParseado,
): Promise<AnalisisCertificacion> {
  const partidas = (await db.partidas.where('obraId').equals(obraId).toArray()).filter((x) => !x.deleted)
  // Solo renglones certificables (los suministros anidados no se certifican solos)
  const renglonesCert = partidas.filter((x) => !x.codigoSuministro)
  const certAnteriores = (await db.certificaciones.where('obraId').equals(obraId).toArray())
    .filter((c) => !c.deleted).map((c) => c.id)
  const lineasPrevias: LineaCertificacion[] = certAnteriores.length
    ? (await db.lineasCert.where('certificacionId').anyOf(certAnteriores).toArray())
    : []

  // Índices de matching
  const idxExacto = new Map<string, Partida>()
  const porCodigo = new Map<string, Partida[]>()
  for (const p2 of renglonesCert) {
    idxExacto.set(keyPartida(p2), p2)
    const arr = porCodigo.get(p2.codigo) || []
    arr.push(p2)
    porCodigo.set(p2.codigo, arr)
  }

  // TODAS las filas del certificado: renglones (matcheados) + suministros
  const lineasNuevas: LineaCertificacion[] = p.bloques.flatMap((b) =>
    b.renglones.map((r) => {
      const match = !r.codigoSuministro
        ? matchPartida(idxExacto, porCodigo, r.codigo, r.etapa)
        : null // los suministros no matchean partidas certificables
      return {
        id: uuid(), certificacionId: 'preview', obraId,
        partidaId: match?.id ?? null,
        codigo: r.codigo, codigoSuministro: r.codigoSuministro,
        descripcion: r.descripcion, um: r.um,
        cantidad: r.cantidad, precioUnitario: r.precioUnitario, importe: r.importe,
        etapa: r.etapa || undefined, createdAt: nowISO(),
      } satisfies LineaCertificacion
    }),
  )
  const valorTotal = lineasNuevas.reduce((a, l) => a + l.importe, 0)
  const valorSums = lineasNuevas.filter((l) => l.codigoSuministro).reduce((a, l) => a + l.importe, 0)
  const analisis = analizarCertificacion(renglonesCert, lineasPrevias, lineasNuevas, valorTotal, valorSums)

  // Comparación contra la tabla normativa (concepto 17) con acumulado histórico
  const conceptos = (await db.conceptosNormativa.where('obraId').equals(obraId).toArray()).filter((c) => !c.deleted)
  if (conceptos.length) {
    const certificadoPrevioTotal = (await db.certificaciones.where('obraId').equals(obraId).toArray())
      .filter((c) => !c.deleted).reduce((a, c) => a + c.montoCUP, 0)
    analisis.normativa = compararNormativa(conceptos, certificadoPrevioTotal + analisis.valorTotalCUP)
  }
  return analisis
}

/**
 * Confirma la importación de la certificación: guarda, descuenta y congela.
 */
export async function importarCertificacion(
  obraId: UUID,
  p: PresupuestoParseado,
  numero: number,
  periodo: string,
  analisis: AnalisisCertificacion,
): Promise<ResultadoCertificacion> {
  const existentes = await db.certificaciones.where('obraId').equals(obraId).toArray()
  if (existentes.some((c) => c.numero === numero && !c.deleted)) {
    throw new Error(`Ya existe la certificación No. ${numero} en esta obra.`)
  }
  const ts = nowISO()
  const certId = uuid()
  const cert: Certificacion = {
    id: certId, obraId, numero, periodo,
    fecha: p.cabecera.fecha || ts, fechaRegistro: ts,
    montoCUP: analisis.valorTotalCUP,
    montoRenglonesCUP: analisis.valorCertificadoCUP,
    analisis, createdAt: ts, updatedAt: ts, rev: 1, deleted: 0,
  }
  // TODAS las líneas: renglones matcheados + suministros (para el desglose)
  const filas = p.bloques.flatMap((b) => b.renglones)
  const partidas = (await db.partidas.where('obraId').equals(obraId).toArray()).filter((x) => !x.deleted && !x.codigoSuministro)
  const idxExacto = new Map<string, Partida>()
  const porCodigo = new Map<string, Partida[]>()
  for (const p2 of partidas) {
    idxExacto.set(keyPartida(p2), p2)
    const arr = porCodigo.get(p2.codigo) || []
    arr.push(p2)
    porCodigo.set(p2.codigo, arr)
  }

  const lineas: LineaCertificacion[] = filas.map((r) => {
    const match = !r.codigoSuministro ? matchPartida(idxExacto, porCodigo, r.codigo, r.etapa) : null
    return {
      id: uuid(), certificacionId: certId, obraId,
      partidaId: match?.id ?? null,
      codigo: r.codigo, codigoSuministro: r.codigoSuministro,
      descripcion: r.descripcion, um: r.um,
      cantidad: r.cantidad, precioUnitario: r.precioUnitario, importe: r.importe,
      etapa: r.etapa || undefined, createdAt: ts,
    }
  })
  await db.transaction('rw', db.certificaciones, db.lineasCert, async () => {
    await db.certificaciones.put(cert)
    await db.lineasCert.bulkPut(lineas)
  })
  return {
    certificacionId: certId, analisis, nLineas: lineas.length,
    nNoEncontradas: analisis.nNoEncontradas,
  }
}

/* ------------------------------------------------------------------ */
/* Tabla normativa (hoja resumen de conceptos)                          */
/* ------------------------------------------------------------------ */

export async function importarNormativa(
  obraId: UUID,
  n: NormativaParseada,
  origen: ConceptoNormativo['origenDocumento'],
): Promise<{ nConceptos: number; montoServicioCUP?: number }> {
  if (!n.conceptos.length) throw new Error('La tabla normativa no contiene conceptos.')
  const ts = nowISO()
  const conceptos: ConceptoNormativo[] = n.conceptos.map((c) => ({
    id: uuid(), obraId, origenDocumento: origen,
    numero: c.numero, descripcion: c.descripcion, importeCUP: c.importe,
    createdAt: ts, updatedAt: ts, rev: 1, deleted: 0,
  }))
  await db.conceptosNormativa.bulkPut(conceptos)
  const c17 = conceptos.find((c) => c.numero === '17')
  return { nConceptos: conceptos.length, montoServicioCUP: c17?.importeCUP }
}

export async function eliminarNormativa(obraId: UUID, origen: ConceptoNormativo['origenDocumento']): Promise<void> {
  const ts = nowISO()
  const rows = await db.conceptosNormativa.where('obraId').equals(obraId).toArray()
  const propios = rows.filter((c) => c.origenDocumento === origen)
  for (const c of propios) {
    c.deleted = 1; c.updatedAt = ts; c.rev++
    await db.conceptosNormativa.put(c)
  }
}

/* ------------------------------------------------------------------ */
/* Edición de metadatos                                                */
/* ------------------------------------------------------------------ */

/** Edita los datos de cabecera de una obra (nombre, constructor, etc.) */
export async function editarObra(
  obraId: UUID,
  cambios: Partial<Pick<Obra, 'nombre' | 'codigoObra' | 'constructor' | 'numeroContrato' | 'objetoObra' | 'ubicacion' | 'inversionista' | 'fechaContrato'>>,
): Promise<Obra> {
  const obra = await db.obras.get(obraId)
  if (!obra) throw new Error('Obra no encontrada.')
  const ts = nowISO()
  const editada: Obra = { ...obra, ...cambios, updatedAt: ts, rev: obra.rev + 1 }
  await db.obras.put(editada)
  return editada
}

/** Edita nº/descripción/fecha de un suplemento */
export async function editarSuplemento(
  suplId: UUID,
  cambios: Partial<Pick<Suplemento, 'numero' | 'descripcion' | 'fecha'>>,
): Promise<Suplemento> {
  const s = await db.suplementos.get(suplId)
  if (!s) throw new Error('Suplemento no encontrado.')
  if (cambios.numero != null) {
    const hermanos = (await db.suplementos.where('obraId').equals(s.obraId).toArray())
      .filter((x) => !x.deleted && x.id !== suplId)
    if (hermanos.some((x) => x.numero === cambios.numero)) {
      throw new Error(`Ya existe el suplemento No. ${cambios.numero} en esta obra.`)
    }
  }
  const ts = nowISO()
  const editado: Suplemento = { ...s, ...cambios, updatedAt: ts, rev: s.rev + 1 }
  await db.suplementos.put(editado)
  return editado
}

/** Edita nº/periodo de una certificación */
export async function editarCertificacion(
  certId: UUID,
  cambios: Partial<Pick<Certificacion, 'numero' | 'periodo'>>,
): Promise<Certificacion> {
  const c = await db.certificaciones.get(certId)
  if (!c) throw new Error('Certificación no encontrada.')
  if (cambios.numero != null) {
    const hermanas = (await db.certificaciones.where('obraId').equals(c.obraId).toArray())
      .filter((x) => !x.deleted && x.id !== certId)
    if (hermanas.some((x) => x.numero === cambios.numero)) {
      throw new Error(`Ya existe la certificación No. ${cambios.numero} en esta obra.`)
    }
  }
  const ts = nowISO()
  const editada: Certificacion = { ...c, ...cambios, updatedAt: ts, rev: c.rev + 1 }
  await db.certificaciones.put(editada)
  return editada
}

/* ------------------------------------------------------------------ */
/* Reanálisis retroactivo de certificaciones                           */
/* ------------------------------------------------------------------ */

/**
 * REANÁLISIS RETROACTIVO (regla del propietario): una certificación
 * presentada ANTES de uno o más suplementos debe igualmente descontarse y
 * verificarse contra esos suplementos, aunque hayan llegado después.
 *
 * El techo de cada código RC es la suma de contrato + TODOS los suplementos
 * vivos, sin importar el orden de llegada. Los saldos vivos ya lo hacen así
 * (motor puro); esta función re-congela el snapshot `analisis` de cada
 * certificación contra el presupuesto VIGENTE para que:
 *   - los excesos calculados con un suplemento tardío desaparezcan/aparezcan,
 *   - las líneas que antes no matcheaban ninguna partida (el código llegó
 *     con un suplemento posterior) se re-matcheen,
 *   - la comparación normativa use el acumulado real.
 *
 * Se invoca tras: importar/eliminar suplemento, importar/eliminar normativa,
 * eliminar certificación y al importar el contrato.
 * Devuelve certs cuyo análisis cambió y líneas re-matcheadas (para encolar sync).
 */
export interface ResultadoReanalisis {
  certs: Certificacion[]
  lineasRematcheadas: LineaCertificacion[]
}

export async function reanalizarCertificacionesObra(obraId: UUID): Promise<ResultadoReanalisis> {
  const partidas = (await db.partidas.where('obraId').equals(obraId).toArray()).filter((x) => !x.deleted)
  const renglonesCert = partidas.filter((x) => !x.codigoSuministro)
  const certs = (await db.certificaciones.where('obraId').equals(obraId).toArray())
    .filter((c) => !c.deleted)
    .sort((a, b) => a.fechaRegistro.localeCompare(b.fechaRegistro) || a.numero - b.numero)
  if (!certs.length) return { certs: [], lineasRematcheadas: [] }

  // Índices de matching actuales (para re-matchear líneas huérfanas)
  const idxExacto = new Map<string, Partida>()
  const porCodigo = new Map<string, Partida[]>()
  for (const p2 of renglonesCert) {
    idxExacto.set(keyPartida(p2), p2)
    const arr = porCodigo.get(p2.codigo) || []
    arr.push(p2)
    porCodigo.set(p2.codigo, arr)
  }

  const certIds = certs.map((c) => c.id)
  const lineasTodas = await db.lineasCert.where('certificacionId').anyOf(certIds).toArray()
  const porCert = new Map<string, LineaCertificacion[]>()
  for (const l of lineasTodas) {
    const arr = porCert.get(l.certificacionId) || []
    arr.push(l)
    porCert.set(l.certificacionId, arr)
  }

  const conceptos = (await db.conceptosNormativa.where('obraId').equals(obraId).toArray()).filter((c) => !c.deleted)

  const actualizadas: Certificacion[] = []
  const lineasRematcheadas: LineaCertificacion[] = []
  let previas: LineaCertificacion[] = []
  let valorPrevioAcum = 0
  const ts = nowISO()

  for (const c of certs) {
    const lineas = porCert.get(c.id) || []

    // 1. Re-matchear líneas huérfanas: el código pudo llegar con un
    //    suplemento posterior a la certificación.
    let rematch = false
    for (const l of lineas) {
      if (!l.partidaId && !l.codigoSuministro) {
        const m = matchPartida(idxExacto, porCodigo, l.codigo, l.etapa)
        if (m) { l.partidaId = m.id; rematch = true; lineasRematcheadas.push(l) }
      }
    }
    if (rematch) await db.lineasCert.bulkPut(lineas)

    // 2. Recalcular el análisis contra el presupuesto VIGENTE
    const valorTotal = lineas.reduce((a, l) => a + l.importe, 0)
    const valorSums = lineas.filter((l) => l.codigoSuministro).reduce((a, l) => a + l.importe, 0)
    const analisis = analizarCertificacion(renglonesCert, previas, lineas, valorTotal, valorSums)
    if (conceptos.length) {
      analisis.normativa = compararNormativa(conceptos, valorPrevioAcum + analisis.valorTotalCUP)
    }

    const cambio = JSON.stringify(analisis) !== JSON.stringify(c.analisis)
      || c.montoCUP !== analisis.valorTotalCUP
      || c.montoRenglonesCUP !== analisis.valorCertificadoCUP

    if (cambio) {
      const actualizada: Certificacion = {
        ...c,
        analisis,
        montoCUP: analisis.valorTotalCUP,
        montoRenglonesCUP: analisis.valorCertificadoCUP,
        updatedAt: ts,
        rev: c.rev + 1,
      }
      await db.certificaciones.put(actualizada)
      actualizadas.push(actualizada)
    }
    previas = previas.concat(lineas)
    valorPrevioAcum += analisis.valorTotalCUP
  }
  return { certs: actualizadas, lineasRematcheadas }
}

/* ------------------------------------------------------------------ */
/* Eliminación (soft-delete + sync)                                    */
/* ------------------------------------------------------------------ */

/**
 * Elimina una obra COMPLETA: obra, partidas, suplementos, certificaciones,
 * líneas y conceptos normativos (soft-delete + encolado para sync).
 * Devuelve los ids encolados por entidad para el push.
 */
export async function eliminarObra(obraId: UUID): Promise<void> {
  const ts = nowISO()
  const bump = async <T extends { id: string; deleted: 0 | 1; updatedAt: string; rev: number }>(t: any, rows: T[]) => {
    for (const r of rows) {
      r.deleted = 1; r.updatedAt = ts; r.rev++
      await t.put(r)
    }
  }
  const partidas = (await db.partidas.where('obraId').equals(obraId).toArray()).filter((x) => !x.deleted)
  const suplementos = (await db.suplementos.where('obraId').equals(obraId).toArray()).filter((x) => !x.deleted)
  const certs = (await db.certificaciones.where('obraId').equals(obraId).toArray()).filter((x) => !x.deleted)
  const conceptos = (await db.conceptosNormativa.where('obraId').equals(obraId).toArray()).filter((x) => !x.deleted)
  const certIds = certs.map((c) => c.id)
  const lineas = certIds.length
    ? (await db.lineasCert.where('certificacionId').anyOf(certIds).toArray()).filter((x) => x.obraId === obraId)
    : []
  const obra = await db.obras.get(obraId)

  await db.transaction('rw', [db.obras, db.partidas, db.suplementos, db.certificaciones, db.lineasCert, db.conceptosNormativa], async () => {
    if (obra) { obra.deleted = 1; obra.updatedAt = ts; obra.rev++; await db.obras.put(obra) }
    await bump(db.partidas, partidas)
    await bump(db.suplementos, suplementos)
    await bump(db.certificaciones, certs)
    await bump(db.conceptosNormativa, conceptos)
    await db.lineasCert.bulkDelete(lineas.map((l) => l.id))
  })
}

/**
 * Elimina un suplemento y sus partidas (devuelve los volúmenes al presupuesto).
 */
export async function eliminarSuplemento(suplId: UUID): Promise<{ obraId: UUID; partidaIds: UUID[] }> {
  const s = await db.suplementos.get(suplId)
  if (!s) throw new Error('Suplemento no encontrado.')
  const ts = nowISO()
  const partidas = (await db.partidas.where('obraId').equals(s.obraId).toArray())
    .filter((x) => !x.deleted && x.origen.tipo === 'suplemento' && x.origen.suplementoId === suplId)
  // ¿Hay certificaciones que consumieron partidas de este suplemento? Avisar
  // (el inversionista decide: normalmente se elimina ANTES de certificar contra él)
  const ts2 = nowISO()
  await db.transaction('rw', db.suplementos, db.partidas, db.obras, async () => {
    s.deleted = 1; s.updatedAt = ts; s.rev++
    await db.suplementos.put(s)
    for (const p of partidas) {
      p.deleted = 1; p.updatedAt = ts2; p.rev++
      await db.partidas.put(p)
    }
    const obra = await db.obras.get(s.obraId)
    if (obra) {
      obra.montoSuplementosCUP = Math.max(0, obra.montoSuplementosCUP - s.montoCUP)
      obra.updatedAt = ts
      obra.rev++
      await db.obras.put(obra)
    }
  })
  return { obraId: s.obraId, partidaIds: partidas.map((p) => p.id) }
}

export async function eliminarCertificacion(obraId: UUID, certId: UUID): Promise<void> {
  const ts = nowISO()
  await db.transaction('rw', db.certificaciones, db.lineasCert, async () => {
    const cert = await db.certificaciones.get(certId)
    if (cert) {
      cert.deleted = 1
      cert.updatedAt = ts
      cert.rev++
      await db.certificaciones.put(cert)
    }
    const lineas = await db.lineasCert.where('certificacionId').equals(certId).toArray()
    await db.lineasCert.bulkDelete(lineas.map((l) => l.id))
  })
}
