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
  AnalisisCertificacion, Certificacion, ImportPreview, LineaCertificacion,
  Obra, Partida, Suplemento, TipoDocumento, UUID,
} from '@/shared/types'
import { analizarCertificacion, keyPartida } from '@/domain/motor'
import type { PresupuestoParseado } from '@/importador/parser'

/* ------------------------------------------------------------------ */
/* Contrato                                                            */
/* ------------------------------------------------------------------ */

export async function importarContrato(obraId: UUID, p: PresupuestoParseado): Promise<{ nPartidas: number; monto: number }> {
  const renglones = p.bloques.flatMap((b) => b.renglones)
  if (!renglones.length) throw new Error('El archivo no contiene renglones para importar.')
  const yaHay = await db.partidas.where('obraId').equals(obraId).filter((x) => x.origen.tipo === 'contrato' && !x.deleted).count()
  if (yaHay > 0) throw new Error('Esta obra ya tiene un presupuesto de contrato importado. Elimínelo antes de reimportar.')

  const ts = nowISO()
  const partidas: Partida[] = renglones.map((r) => ({
    id: uuid(),
    obraId,
    codigo: r.codigo,
    codigoSuministro: r.codigoSuministro,
    descripcion: r.descripcion,
    um: r.um,
    cantidad: r.cantidad,
    precioUnitario: r.precioUnitario,
    importe: r.importe,
    etapa: r.etapa || undefined,
    brigada: r.brigada || undefined,
    listado: r.listado || undefined,
    origen: { tipo: 'contrato' },
    createdAt: ts,
    updatedAt: ts,
    rev: 1,
    deleted: 0,
  }))
  await db.transaction('rw', db.partidas, db.obras, async () => {
    await db.partidas.bulkPut(partidas)
    const obra = await db.obras.get(obraId)
    if (obra) {
      obra.montoContratoCUP = partidas.filter((x) => !x.codigoSuministro).reduce((a, x) => a + x.importe, 0)
      obra.updatedAt = ts
      obra.rev++
      await db.obras.put(obra)
    }
  })
  const monto = partidas.filter((x) => !x.codigoSuministro).reduce((a, x) => a + x.importe, 0)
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
  const suplemento: Suplemento = {
    id: suplId, obraId, numero, descripcion,
    fecha: p.cabecera.fecha || ts,
    montoCUP: renglones.filter((r) => !r.codigoSuministro).reduce((a, r) => a + r.importe, 0),
    nListados: p.bloques.length,
    createdAt: ts, updatedAt: ts, rev: 1, deleted: 0,
  }
  const partidas: Partida[] = renglones.map((r) => ({
    id: uuid(),
    obraId,
    codigo: r.codigo,
    codigoSuministro: r.codigoSuministro,
    descripcion: r.descripcion,
    um: r.um,
    cantidad: r.cantidad,
    precioUnitario: r.precioUnitario,
    importe: r.importe,
    etapa: r.etapa || undefined,
    brigada: r.brigada || undefined,
    listado: r.listado || undefined,
    origen: { tipo: 'suplemento', suplementoId: suplId, numeroSuplemento: numero },
    createdAt: ts, updatedAt: ts, rev: 1, deleted: 0,
  }))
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
 * Analiza (sin guardar) una certificación: preview de excesos.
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

  const lineasNuevas: LineaCertificacion[] = p.bloques.flatMap((b) =>
    b.renglones
      .filter((r) => !r.codigoSuministro)
      .map((r) => {
        const match = matchPartida(idxExacto, porCodigo, r.codigo, r.etapa)
        return {
          id: uuid(), certificacionId: 'preview', obraId,
          partidaId: match?.id ?? null,
          codigo: r.codigo, descripcion: r.descripcion, um: r.um,
          cantidad: r.cantidad, precioUnitario: r.precioUnitario, importe: r.importe,
          etapa: r.etapa || undefined, createdAt: nowISO(),
        } satisfies LineaCertificacion
      }),
  )
  // El análisis usa el matching por partidaId (agrupa códigos repetidos)
  return analizarCertificacion(renglonesCert, lineasPrevias, lineasNuevas)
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
    montoCUP: analisis.valorCertificadoCUP,
    analisis, createdAt: ts, updatedAt: ts, rev: 1, deleted: 0,
  }
  const renglones = p.bloques.flatMap((b) => b.renglones.filter((r) => !r.codigoSuministro))
  const partidas = (await db.partidas.where('obraId').equals(obraId).toArray()).filter((x) => !x.deleted && !x.codigoSuministro)
  const idxExacto = new Map<string, Partida>()
  const porCodigo = new Map<string, Partida[]>()
  for (const p2 of partidas) {
    idxExacto.set(keyPartida(p2), p2)
    const arr = porCodigo.get(p2.codigo) || []
    arr.push(p2)
    porCodigo.set(p2.codigo, arr)
  }

  const lineas: LineaCertificacion[] = renglones.map((r) => {
    const match = matchPartida(idxExacto, porCodigo, r.codigo, r.etapa)
    return {
      id: uuid(), certificacionId: certId, obraId,
      partidaId: match?.id ?? null,
      codigo: r.codigo, descripcion: r.descripcion, um: r.um,
      cantidad: r.cantidad, precioUnitario: r.precioUnitario, importe: r.importe,
      etapa: r.etapa || undefined, createdAt: ts,
    }
  })
  await db.transaction('rw', db.certificaciones, db.lineasCert, async () => {
    await db.certificaciones.put(cert)
    await db.lineasCert.bulkPut(lineas)
  })
  return { certificacionId: certId, analisis, nLineas: lineas.length, nNoEncontradas: analisis.nNoEncontradas }
}

/* ------------------------------------------------------------------ */
/* Eliminación (revertir una certificación devuelve los saldos)         */
/* ------------------------------------------------------------------ */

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
