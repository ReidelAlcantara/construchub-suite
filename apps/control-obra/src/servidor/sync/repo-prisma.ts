/**
 * Repositorio Prisma de sincronización (F-B.6) — implementa RepoSync sobre
 * el cliente generado por Prisma 7 (src/servidor/sync/db.ts). Sustituye el SQL crudo
 * dinámico del push/pull anterior consultando por modelo tipado; el
 * comportamiento observable (orden FK, idempotencia por op_id, LWW por rev,
 * soft-delete, purga física de líneas, límites del pull) es EXACTAMENTE el
 * que fijan las reglas de src/servidor/sync/logica.ts y sus pruebas de paridad.
 */
import type { PrismaClient } from '../../generated/prisma/client'
import type { CambiosModelo, RepoSync } from '@suite/modulo-controlobra/servidor'

/* ------------------------------------------------------------------ */
/* Conversión de payloads camelCase (cliente) → datos Prisma          */
/* ------------------------------------------------------------------ */
// Semántica heredada del SQL crudo con columnas filtradas:
//   - campo ausente (undefined) → NO se toca en UPDATE y toma el DEFAULT
//     del esquema en INSERT (mismo comportamiento que omitir la columna);
//   - campo null explícito → se escribe NULL (columna nullable);
//   - ISODate → Date; rev → BigInt; el resto pasa tal cual (Prisma acepta
//     number en Decimal y valida enteros).

type Payload = Record<string, any>

const indefinido = (v: any) => v === undefined

function opc<T>(v: T | undefined | null, conv?: (x: any) => any): any {
  if (indefinido(v)) return undefined
  if (v === null) return null
  return conv ? conv(v) : v
}
const aFecha = (v: any) => new Date(v as string)
const aRev = (v: any) => BigInt(v as number | string)

/** datos de upsert: create completo, update sin tocar la PK */
function datos(data: Payload): { create: Payload; update: Payload } {
  const { id: _id, ...resto } = data
  return { create: data, update: resto }
}

const datosObra = (d: Payload): Payload => ({
  id: d.id,
  nombre: d.nombre,
  constructora: d.constructor,
  codigoObra: opc(d.codigoObra),
  numeroContrato: d.numeroContrato,
  objetoObra: opc(d.objetoObra),
  ubicacion: opc(d.ubicacion),
  inversionista: opc(d.inversionista),
  fechaContrato: opc(d.fechaContrato, aFecha),
  montoContratoCup: opc(d.montoContratoCUP),
  montoSuplementosCup: opc(d.montoSuplementosCUP),
  createdAt: opc(d.createdAt, aFecha),
  updatedAt: opc(d.updatedAt, aFecha),
  rev: opc(d.rev, aRev),
  deleted: opc(d.deleted),
})

const datosPartida = (d: Payload): Payload => ({
  id: d.id,
  obraId: d.obraId,
  codigo: d.codigo,
  codigoSuministro: opc(d.codigoSuministro),
  descripcion: d.descripcion,
  um: d.um,
  cantidad: opc(d.cantidad),
  precioUnitario: opc(d.precioUnitario),
  importe: opc(d.importe),
  etapa: opc(d.etapa),
  brigada: opc(d.brigada),
  listado: opc(d.listado),
  origen: opc(d.origen),
  createdAt: opc(d.createdAt, aFecha),
  updatedAt: opc(d.updatedAt, aFecha),
  rev: opc(d.rev, aRev),
  deleted: opc(d.deleted),
})

const datosSuplemento = (d: Payload): Payload => ({
  id: d.id,
  obraId: d.obraId,
  numero: opc(d.numero),
  descripcion: d.descripcion,
  fecha: opc(d.fecha, aFecha),
  montoCup: opc(d.montoCUP),
  montoRenglonesCup: opc(d.montoRenglonesCUP),
  nListados: opc(d.nListados),
  createdAt: opc(d.createdAt, aFecha),
  updatedAt: opc(d.updatedAt, aFecha),
  rev: opc(d.rev, aRev),
  deleted: opc(d.deleted),
})

const datosCertificacion = (d: Payload): Payload => ({
  id: d.id,
  obraId: d.obraId,
  numero: opc(d.numero),
  periodo: d.periodo,
  fecha: opc(d.fecha, aFecha),
  fechaRegistro: opc(d.fechaRegistro, aFecha),
  montoCup: opc(d.montoCUP),
  montoRenglonesCup: opc(d.montoRenglonesCUP),
  analisis: opc(d.analisis),
  createdAt: opc(d.createdAt, aFecha),
  updatedAt: opc(d.updatedAt, aFecha),
  rev: opc(d.rev, aRev),
  deleted: opc(d.deleted),
})

const datosLineaCert = (d: Payload): Payload => ({
  id: d.id,
  certificacionId: d.certificacionId,
  obraId: d.obraId,
  partidaId: opc(d.partidaId),
  codigo: d.codigo,
  codigoSuministro: opc(d.codigoSuministro),
  descripcion: d.descripcion,
  um: opc(d.um),
  cantidad: opc(d.cantidad),
  precioUnitario: opc(d.precioUnitario),
  importe: opc(d.importe),
  etapa: opc(d.etapa),
  createdAt: opc(d.createdAt, aFecha),
})

const datosConceptoNormativo = (d: Payload): Payload => ({
  id: d.id,
  obraId: d.obraId,
  origenDocumento: d.origenDocumento,
  numero: d.numero,
  descripcion: d.descripcion,
  importeCup: opc(d.importeCUP),
  createdAt: opc(d.createdAt, aFecha),
  updatedAt: opc(d.updatedAt, aFecha),
  rev: opc(d.rev, aRev),
  deleted: opc(d.deleted),
})

const datosConfigItem = (d: Payload): Payload => ({
  id: d.id,
  tipo: d.tipo,
  valor: d.valor,
  descripcion: opc(d.descripcion),
  createdAt: opc(d.createdAt, aFecha),
  updatedAt: opc(d.updatedAt, aFecha),
  rev: opc(d.rev, aRev),
  deleted: opc(d.deleted),
})

const MAPEADORES: Record<string, (d: Payload) => Payload> = {
  obra: datosObra,
  partida: datosPartida,
  suplemento: datosSuplemento,
  certificacion: datosCertificacion,
  lineaCert: datosLineaCert,
  conceptoNormativo: datosConceptoNormativo,
  configItem: datosConfigItem,
}

/* ------------------------------------------------------------------ */
/* Repositorio                                                         */
/* ------------------------------------------------------------------ */

/** Fabrica el RepoSync sobre el cliente Prisma dado. */
export function crearRepoPrisma(db: PrismaClient): RepoSync {
  return {
    async yaAplicada(opId) {
      const fila = await db.syncLog.findUnique({ where: { opId }, select: { opId: true } })
      return fila != null
    },

    async registrarLog(op) {
      await db.syncLog.create({
        data: {
          opId: op.opId,
          entity: op.entity,
          entityId: op.entityId,
          action: op.action,
          deviceId: op.deviceId ?? null,
        },
      })
    },

    async revActual(entity, id) {
      let rev: bigint | null | undefined
      switch (entity) {
        case 'obra': rev = (await db.obra.findUnique({ where: { id }, select: { rev: true } }))?.rev; break
        case 'partida': rev = (await db.partida.findUnique({ where: { id }, select: { rev: true } }))?.rev; break
        case 'suplemento': rev = (await db.suplemento.findUnique({ where: { id }, select: { rev: true } }))?.rev; break
        case 'certificacion': rev = (await db.certificacion.findUnique({ where: { id }, select: { rev: true } }))?.rev; break
        case 'conceptoNormativo': rev = (await db.conceptoNormativo.findUnique({ where: { id }, select: { rev: true } }))?.rev; break
        case 'configItem': rev = (await db.configItem.findUnique({ where: { id }, select: { rev: true } }))?.rev; break
        default: return null
      }
      return rev == null ? null : Number(rev)
    },

    async padreVivo(tablaPadre, id) {
      if (tablaPadre === 'certificaciones') {
        const fila = await db.certificacion.findUnique({ where: { id }, select: { deleted: true } })
        return fila != null && fila.deleted === 0
      }
      const fila = await db.obra.findUnique({ where: { id }, select: { deleted: true } })
      return fila != null && fila.deleted === 0
    },

    async upsert(entity, d) {
      const mapear = MAPEADORES[entity]
      if (!mapear) throw new Error(`entidad sin mapeador: ${entity}`)
      const { create, update } = datos(mapear(d))
      switch (entity) {
        case 'obra': await db.obra.upsert({ where: { id: d.id }, create: create as any, update: update as any }); break
        case 'partida': await db.partida.upsert({ where: { id: d.id }, create: create as any, update: update as any }); break
        case 'suplemento': await db.suplemento.upsert({ where: { id: d.id }, create: create as any, update: update as any }); break
        case 'certificacion': await db.certificacion.upsert({ where: { id: d.id }, create: create as any, update: update as any }); break
        case 'lineaCert': await db.lineaCertificacion.upsert({ where: { id: d.id }, create: create as any, update: update as any }); break
        case 'conceptoNormativo': await db.conceptoNormativo.upsert({ where: { id: d.id }, create: create as any, update: update as any }); break
        case 'configItem': await db.configItem.upsert({ where: { id: d.id }, create: create as any, update: update as any }); break
        default: throw new Error(`entidad inválida: ${entity}`)
      }
    },

    async softDelete(entity, id) {
      const ahora = new Date()
      const data = { deleted: 1, rev: { increment: 1 }, updatedAt: ahora }
      switch (entity) {
        case 'obra': await db.obra.updateMany({ where: { id }, data }); break
        case 'partida': await db.partida.updateMany({ where: { id }, data }); break
        case 'suplemento': await db.suplemento.updateMany({ where: { id }, data }); break
        case 'certificacion': await db.certificacion.updateMany({ where: { id }, data }); break
        case 'conceptoNormativo': await db.conceptoNormativo.updateMany({ where: { id }, data }); break
        case 'configItem': await db.configItem.updateMany({ where: { id }, data }); break
        default: throw new Error(`entidad sin soft-delete: ${entity}`)
      }
    },

    async purgarLineasPorObra(obraId) {
      await db.lineaCertificacion.deleteMany({ where: { obraId } })
    },

    async purgarLineasPorCertificacion(certificacionId) {
      await db.lineaCertificacion.deleteMany({ where: { certificacionId } })
    },

    async purgarLinea(id) {
      await db.lineaCertificacion.deleteMany({ where: { id } })
    },

    async cambiosDesde(since): Promise<CambiosModelo> {
      // Mismos filtros que el SQL crudo: updated_at > since (incluye las
      // borradas — así el borrado se propaga), líneas solo de certificaciones
      // vivas modificadas, y los LIMIT de protección.
      const [obras, partidas, suplementos, certificaciones, lineas, conceptosNormativa, configItems] =
        await Promise.all([
          db.obra.findMany({ where: { updatedAt: { gt: since } } }),
          db.partida.findMany({ where: { updatedAt: { gt: since } }, take: 5000 }),
          db.suplemento.findMany({ where: { updatedAt: { gt: since } } }),
          db.certificacion.findMany({ where: { updatedAt: { gt: since } } }),
          db.lineaCertificacion.findMany({
            where: { certificacion: { updatedAt: { gt: since }, deleted: 0 } },
            take: 20000,
          }),
          db.conceptoNormativo.findMany({ where: { updatedAt: { gt: since } } }),
          db.configItem.findMany({ where: { updatedAt: { gt: since } } }),
        ])
      return { obras, partidas, suplementos, certificaciones, lineas, conceptosNormativa, configItems }
    },
  }
}
