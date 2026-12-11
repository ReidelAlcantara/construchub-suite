/**
 * ============================================================================
 * NÚCLEO DE SINCRONIZACIÓN (servidor, puro) — F-B.6
 * ============================================================================
 * Lógica LWW del push y consultas del pull, sin tocar ningún driver: todo el
 * acceso a datos pasa por la interfaz RepoSync (implementada sobre Prisma 7
 * en repo-prisma.ts, y por un repositorio en memoria en las pruebas de
 * paridad de tests/push-servidor.test.ts y tests/pull-servidor.test.ts).
 *
 * Reglas del push (contrato intacto desde la v1.2.1 — sql crudo):
 *   1. Las ops se procesan ordenadas por jerarquía FK: deletes hijos→padres,
 *      upserts padres→hijos. Así un borrado nunca deja huérfanos y ningún
 *      insert llega sin su padre. (Idéntico al cliente src/sync/orden.ts.)
 *   2. Idempotencia real por opId (sync_log): una op ya registrada se
 *      responde 'skipped' sin tocar la BD.
 *   3. Delete = soft-delete (deleted=1, rev+1, updated_at=now) para que el
 *      pull lo propague a otros dispositivos.
 *   4. Upsert huérfano (obra/certificación padre eliminada): se descarta como
 *      'skipped' en vez de fallar por FK para siempre.
 *   5. lineas_cert no tiene rev: el check LWW se salta para ella; su delete
 *      es purga física.
 *   6. Upsert LWW: solo aplica si la fila no existe o la rev entrante es
 *      mayor; una rev vieja se registra en sync_log como aplicada para no
 *      reevaluarla en cada push ('skipped: rev local más vieja').
 *
 * Formato del pull (contrato de red intacto): filas snake_case con ISO en
 * timestamps y números JS en numéricos — exactamente lo que devolvía el
 * SELECT * del driver neon; el cliente (src/sync/engine.ts) mapea con esos
 * nombres y NO se toca.
 */

/* ------------------------------------------------------------------ */
/* Entidades y metadatos (doble defensa con src/sync/orden.ts)         */
/* ------------------------------------------------------------------ */

export type Entidad =
  | 'obra' | 'partida' | 'suplemento' | 'certificacion'
  | 'lineaCert' | 'conceptoNormativo' | 'configItem'

export interface SyncOpIn {
  opId: string
  entity: string
  entityId: string
  action: string
  data?: any
  deviceId?: string
}

export interface ResultadoOp {
  opId: string
  status: 'applied' | 'skipped' | 'error'
  detail?: string
}

/** Tablas SIN columna rev (LWW no aplica) */
export const SIN_REV = new Set<string>(['lineaCert'])

/** Padre FK de cada entidad: entidad → tabla padre + columna fk del payload */
export const PADRE: Record<string, [string, string] | null> = {
  obra: null,
  configItem: null,
  partida: ['obras', 'obraId'],
  suplemento: ['obras', 'obraId'],
  conceptoNormativo: ['obras', 'obraId'],
  certificacion: ['obras', 'obraId'],
  lineaCert: ['certificaciones', 'certificacionId'],
}

/** Orden de aplicación por jerarquía FK (idéntico al cliente src/sync/orden.ts) */
export const FK_RANK: Record<string, number> = {
  obra: 0, configItem: 0, partida: 1, suplemento: 1,
  conceptoNormativo: 1, certificacion: 2, lineaCert: 3,
}

/** Validación de UUID del payload (mismo criterio laxo del SQL crudo) */
export const UUID_RE = /^[0-9a-f-]{36}$/i

/* ------------------------------------------------------------------ */
/* Repositorio: todo el acceso a datos detrás de esta interfaz        */
/* ------------------------------------------------------------------ */

export interface RepoSync {
  /** ¿Ya se aplicó esta op antes? (sync_log.op_id) */
  yaAplicada(opId: string): Promise<boolean>
  /** Registra la op en sync_log (auditoría + idempotencia) */
  registrarLog(op: { opId: string; entity: string; entityId: string; action: string; deviceId?: string | null }): Promise<void>
  /** rev actual de una fila (null = no existe). Solo entidades con rev. */
  revActual(entity: string, id: string): Promise<number | null>
  /** ¿El padre FK existe y está vivo (deleted=0)? */
  padreVivo(tablaPadre: string, id: string): Promise<boolean>
  /** Upsert LWW ya decidido: aplica la fila completa tal cual. */
  upsert(entity: string, data: any): Promise<void>
  /** Soft-delete: deleted=1, rev+1, updated_at=now (0 filas = op registrada igual). */
  softDelete(entity: string, id: string): Promise<void>
  /** Purga física de líneas de certificación por obra */
  purgarLineasPorObra(obraId: string): Promise<void>
  /** Purga física de líneas de certificación por certificación */
  purgarLineasPorCertificacion(certificacionId: string): Promise<void>
  /** Purga física de UNA línea (delete de lineaCert) */
  purgarLinea(id: string): Promise<void>
  /** Cambios del pull: filas con forma de modelo (camelCase) desde `since` */
  cambiosDesde(since: Date): Promise<CambiosModelo>
}

/* ------------------------------------------------------------------ */
/* PUSH                                                               */
/* ------------------------------------------------------------------ */

/**
 * Procesa un lote de ops de sincronización. Pura respecto al driver:
 * toda la BD vive en `repo`. Devuelve el resultado por op y el conteo de
 * aplicadas — el mismo contrato { applied, results } del endpoint.
 */
export async function procesarPush(
  opsIn: SyncOpIn[],
  repo: RepoSync,
): Promise<{ applied: number; results: ResultadoOp[] }> {
  const results: ResultadoOp[] = []

  // Orden FK: deletes hijos→padres, upserts padres→hijos (estable en cada grupo)
  const rank = (o: SyncOpIn) => FK_RANK[o.entity] ?? 9
  const deletes = opsIn.filter((o) => o.action === 'delete').sort((a, b) => rank(b) - rank(a))
  const upserts = opsIn.filter((o) => o.action !== 'delete').sort((a, b) => rank(a) - rank(b))
  const ops = [...deletes, ...upserts]

  /** ids eliminados YA en este lote (todas las entidades): sus upserts rezagados se descartan */
  const borradas = new Set<string>()

  for (const op of ops) {
    if (!PADRE.hasOwnProperty(op.entity) || !UUID_RE.test(op.entityId || '')) {
      results.push({ opId: op.opId, status: 'error', detail: `entidad/id inválido: ${op.entity}` })
      continue
    }
    try {
      // --- idempotencia real: ¿ya se aplicó esta op? ---
      if (await repo.yaAplicada(op.opId)) {
        results.push({ opId: op.opId, status: 'skipped', detail: 'ya aplicada (idempotencia)' })
        continue
      }

      if (op.action === 'delete') {
        if (SIN_REV.has(op.entity)) {
          // lineas_cert no tiene deleted/rev: purge físico de sus filas
          await repo.purgarLinea(op.entityId)
        } else {
          // soft-delete: la fila queda marcada para que el pull la propague.
          // Si la fila no existe (creada y borrada offline, upsert aún en cola),
          // el UPDATE afecta 0 filas: se registra igual y su upsert rezagado
          // se descartará al ver el padre eliminado.
          await repo.softDelete(op.entity, op.entityId)
          if (op.entity === 'obra') {
            // purga física de líneas de certificaciones huérfanas de la obra
            await repo.purgarLineasPorObra(op.entityId)
          }
          if (op.entity === 'certificacion') {
            await repo.purgarLineasPorCertificacion(op.entityId)
          }
        }
        await repo.registrarLog({ opId: op.opId, entity: op.entity, entityId: op.entityId, action: 'delete', deviceId: op.deviceId ?? null })
        borradas.add(op.entityId)
        results.push({ opId: op.opId, status: 'applied' })
        continue
      }

      // upsert LWW: solo aplicar si la fila no existe o la rev entrante es mayor
      const d = op.data ?? {}
      if (!d.id) throw new Error('payload sin id')

      // --- descartar huérfanos: ¿el padre existe y está vivo? ---
      const padre = PADRE[op.entity]
      if (padre) {
        const [ptable, pkey] = padre
        const fkVal = pkey === 'obraId' ? d.obraId : d.certificacionId
        if (fkVal && UUID_RE.test(fkVal)) {
          if (borradas.has(fkVal)) {
            results.push({ opId: op.opId, status: 'skipped', detail: 'padre eliminado en este lote: op huérfana descartada' })
            continue
          }
          if (!(await repo.padreVivo(ptable, fkVal))) {
            results.push({ opId: op.opId, status: 'skipped', detail: `${ptable} padre eliminado/inexistente: op huérfana descartada` })
            continue
          }
        }
      }
      // ¿la propia fila fue eliminada en este lote? su upsert rezagado sobra
      if (borradas.has(d.id)) {
        results.push({ opId: op.opId, status: 'skipped', detail: 'entidad eliminada en este lote: upsert descartado' })
        continue
      }

      if (!SIN_REV.has(op.entity)) {
        const revServidor = await repo.revActual(op.entity, d.id)
        if (revServidor !== null && revServidor >= Number(d.rev ?? 1)) {
          // registrar como aplicada para no reevaluarla en cada push
          await repo.registrarLog({ opId: op.opId, entity: op.entity, entityId: d.id, action: 'upsert', deviceId: op.deviceId ?? null })
          results.push({ opId: op.opId, status: 'skipped', detail: 'rev local más vieja (LWW)' })
          continue
        }
      }

      await repo.upsert(op.entity, d)
      await repo.registrarLog({ opId: op.opId, entity: op.entity, entityId: d.id, action: 'upsert', deviceId: op.deviceId ?? null })
      results.push({ opId: op.opId, status: 'applied' })
    } catch (e: any) {
      results.push({ opId: op.opId, status: 'error', detail: String(e?.message || e).slice(0, 300) })
    }
  }

  const applied = results.filter((r) => r.status === 'applied').length
  return { applied, results }
}

/* ------------------------------------------------------------------ */
/* PULL — filas de modelo → formato de red snake_case (contrato)      */
/* ------------------------------------------------------------------ */

/** Escalares sueltos: Prisma devuelve Decimal/BigInt, el driver neon devolvía number */
type EscalarNum = number | string | bigint | { valueOf(): number }
type EscalarFecha = Date | string | null | undefined

export interface FilaModelo {
  [columna: string]: EscalarNum | EscalarFecha | boolean | object | null | undefined
}

export interface CambiosModelo {
  obras: FilaModelo[]
  partidas: FilaModelo[]
  suplementos: FilaModelo[]
  certificaciones: FilaModelo[]
  lineas: FilaModelo[]
  conceptosNormativa: FilaModelo[]
  configItems: FilaModelo[]
}

export interface CambiosFila {
  obras: any[]
  partidas: any[]
  suplementos: any[]
  certificaciones: any[]
  lineas: any[]
  conceptosNormativa: any[]
  configItems: any[]
}

const aNumero = (v: EscalarNum | null | undefined): number | null =>
  v == null ? null : Number(v)
const aFechaISO = (v: EscalarFecha): string | null =>
  v == null ? null : v instanceof Date ? v.toISOString() : new Date(v).toISOString()
const aNumeroNoNulo = (v: EscalarNum): number => Number(v)

/** obras → fila snake_case del contrato del pull (SELECT * del driver neon) */
export function filaObra(o: FilaModelo): any {
  return {
    id: o.id,
    nombre: o.nombre,
    codigo_obra: o.codigoObra ?? null,
    // o.constructora (campo Prisma con @map("constructor")): leer «constructor»
    // del objeto devolvería Object.prototype.constructor — el trap del rename
    constructor: o.constructora ?? null,
    numero_contrato: o.numeroContrato,
    objeto_obra: o.objetoObra ?? null,
    ubicacion: o.ubicacion ?? null,
    inversionista: o.inversionista ?? null,
    fecha_contrato: aFechaISO(o.fechaContrato as EscalarFecha),
    monto_contrato_cup: aNumeroNoNulo(o.montoContratoCup as EscalarNum),
    monto_suplementos_cup: aNumeroNoNulo(o.montoSuplementosCup as EscalarNum),
    created_at: aFechaISO(o.createdAt as EscalarFecha),
    updated_at: aFechaISO(o.updatedAt as EscalarFecha),
    rev: aNumeroNoNulo(o.rev as EscalarNum),
    deleted: aNumeroNoNulo(o.deleted as EscalarNum),
  }
}

export function filaPartida(p: FilaModelo): any {
  return {
    id: p.id,
    obra_id: p.obraId,
    codigo: p.codigo,
    codigo_suministro: p.codigoSuministro ?? null,
    descripcion: p.descripcion,
    um: p.um,
    cantidad: aNumeroNoNulo(p.cantidad as EscalarNum),
    precio_unitario: aNumeroNoNulo(p.precioUnitario as EscalarNum),
    importe: aNumeroNoNulo(p.importe as EscalarNum),
    etapa: p.etapa ?? null,
    brigada: p.brigada ?? null,
    listado: p.listado ?? null,
    origen: p.origen ?? null,
    created_at: aFechaISO(p.createdAt as EscalarFecha),
    updated_at: aFechaISO(p.updatedAt as EscalarFecha),
    rev: aNumeroNoNulo(p.rev as EscalarNum),
    deleted: aNumeroNoNulo(p.deleted as EscalarNum),
  }
}

export function filaSuplemento(s: FilaModelo): any {
  return {
    id: s.id,
    obra_id: s.obraId,
    numero: aNumeroNoNulo(s.numero as EscalarNum),
    descripcion: s.descripcion,
    fecha: aFechaISO(s.fecha as EscalarFecha),
    monto_cup: aNumeroNoNulo(s.montoCup as EscalarNum),
    monto_renglones_cup: aNumeroNoNulo(s.montoRenglonesCup as EscalarNum),
    n_listados: aNumeroNoNulo(s.nListados as EscalarNum),
    created_at: aFechaISO(s.createdAt as EscalarFecha),
    updated_at: aFechaISO(s.updatedAt as EscalarFecha),
    rev: aNumeroNoNulo(s.rev as EscalarNum),
    deleted: aNumeroNoNulo(s.deleted as EscalarNum),
  }
}

export function filaCertificacion(c: FilaModelo): any {
  return {
    id: c.id,
    obra_id: c.obraId,
    numero: aNumeroNoNulo(c.numero as EscalarNum),
    periodo: c.periodo,
    fecha: aFechaISO(c.fecha as EscalarFecha),
    fecha_registro: aFechaISO(c.fechaRegistro as EscalarFecha),
    monto_cup: aNumeroNoNulo(c.montoCup as EscalarNum),
    monto_renglones_cup: aNumeroNoNulo(c.montoRenglonesCup as EscalarNum),
    analisis: c.analisis ?? null,
    created_at: aFechaISO(c.createdAt as EscalarFecha),
    updated_at: aFechaISO(c.updatedAt as EscalarFecha),
    rev: aNumeroNoNulo(c.rev as EscalarNum),
    deleted: aNumeroNoNulo(c.deleted as EscalarNum),
  }
}

export function filaLinea(l: FilaModelo): any {
  return {
    id: l.id,
    certificacion_id: l.certificacionId,
    obra_id: l.obraId,
    partida_id: l.partidaId ?? null,
    codigo: l.codigo,
    codigo_suministro: l.codigoSuministro ?? null,
    descripcion: l.descripcion,
    um: l.um ?? null,
    cantidad: aNumeroNoNulo(l.cantidad as EscalarNum),
    precio_unitario: aNumeroNoNulo(l.precioUnitario as EscalarNum),
    importe: aNumeroNoNulo(l.importe as EscalarNum),
    etapa: l.etapa ?? null,
    created_at: aFechaISO(l.createdAt as EscalarFecha),
  }
}

export function filaConceptoNormativo(n: FilaModelo): any {
  return {
    id: n.id,
    obra_id: n.obraId,
    origen_documento: n.origenDocumento,
    numero: n.numero,
    descripcion: n.descripcion,
    importe_cup: aNumeroNoNulo(n.importeCup as EscalarNum),
    created_at: aFechaISO(n.createdAt as EscalarFecha),
    updated_at: aFechaISO(n.updatedAt as EscalarFecha),
    rev: aNumeroNoNulo(n.rev as EscalarNum),
    deleted: aNumeroNoNulo(n.deleted as EscalarNum),
  }
}

export function filaConfigItem(ci: FilaModelo): any {
  return {
    id: ci.id,
    tipo: ci.tipo,
    valor: ci.valor,
    descripcion: ci.descripcion ?? null,
    created_at: aFechaISO(ci.createdAt as EscalarFecha),
    updated_at: aFechaISO(ci.updatedAt as EscalarFecha),
    rev: aNumeroNoNulo(ci.rev as EscalarNum),
    deleted: aNumeroNoNulo(ci.deleted as EscalarNum),
  }
}

/**
 * Consulta los cambios del pull y los serializa al formato de red
 * (snake_case + ISO + números). Los límites (partidas 5000, líneas 20000)
 * y el filtro de líneas por certificación viva son responsabilidad del repo,
 * igual que el SQL crudo original.
 */
export async function consultarPull(repo: RepoSync, since: Date): Promise<CambiosFila> {
  const cambios = await repo.cambiosDesde(since)
  return {
    obras: cambios.obras.map(filaObra),
    partidas: cambios.partidas.map(filaPartida),
    suplementos: cambios.suplementos.map(filaSuplemento),
    certificaciones: cambios.certificaciones.map(filaCertificacion),
    lineas: cambios.lineas.map(filaLinea),
    conceptosNormativa: cambios.conceptosNormativa.map(filaConceptoNormativo),
    configItems: cambios.configItems.map(filaConfigItem),
  }
}
