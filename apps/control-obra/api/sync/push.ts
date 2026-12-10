/**
 * API: POST /api/sync/push — recibe operaciones de la cola local (offline-first).
 * Idempotente por opId; LWW por rev; soft-delete para propagar borrados.
 * Corre en Vercel (Node) con Neon.
 *
 * Reglas (v1.2.1, fix cola interminable al eliminar obras):
 *   1. Las ops se procesan ordenadas por jerarquía FK: deletes hijos→padres,
 *      upserts padres→hijos. Así un borrado nunca deja huérfanos y ningún
 *      insert llega sin su padre.
 *   2. Idempotencia real: si el opId ya está en sync_log, se responde
 *      'skipped' sin tocar la BD (antes se re-ejecutaba el DELETE).
 *   3. Delete = soft-delete (deleted=1, rev+1, updated_at=now) para que el
 *      pull lo propague a otros dispositivos (antes era hard DELETE y el
 *      borrado nunca salía del dispositivo que lo hizo).
 *   4. Upsert huérfano (su obra/certificación padre está eliminada en el
 *      servidor): se descarta como 'skipped' en vez de fallar por FK para
 *      siempre. Típico al eliminar una obra: la obra se borra primero y los
 *      upserts de sus partidas que venían detrás ya no tienen padre.
 *   5. lineas_cert no tiene columna rev: el check LWW se salta para ella
 *      (antes fallaba SIEMPRE con 'column "rev" does not exist' y las líneas
 *      de certificación nunca llegaron a sincronizar).
 *
 * Seguridad (F-0.1 del plan de fusión construchub-suite):
 *   el endpoint exige el secreto de servicio en la cabecera 'x-sync-secret'
 *   (SYNC_SERVICE_SECRET en el servidor, VITE_SYNC_SECRET horneada en el
 *   cliente). Sin la variable configurada responde 503 (fail-closed) y no
 *   toca la base de datos. Mitigación mínima hasta la sesión de plataforma
 *   (F-D.1).
 */
import { neon } from '@neondatabase/serverless'
import { timingSafeEqual } from 'crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'

export const config = { runtime: "nodejs" }

const TABLES: Record<string, string> = {
  obra: 'obras',
  partida: 'partidas',
  suplemento: 'suplementos',
  certificacion: 'certificaciones',
  lineaCert: 'lineas_cert',
  conceptoNormativo: 'conceptos_normativa',
  configItem: 'config_items',
}

/** Tablas SIN columna rev (LWW no aplica) */
const SIN_REV = new Set(['lineaCert'])

/** Padre FK de cada entidad: entidad → [tabla padre, columna fk] */
const PADRE: Record<string, [string, string] | null> = {
  obra: null,
  configItem: null,
  partida: ['obras', 'obra_id'],
  suplemento: ['obras', 'obra_id'],
  conceptoNormativo: ['obras', 'obra_id'],
  certificacion: ['obras', 'obra_id'],
  lineaCert: ['certificaciones', 'certificacion_id'],
}

/** Orden de aplicación por jerarquía FK (idéntico al cliente src/sync/orden.ts) */
const FK_RANK: Record<string, number> = { obra: 0, configItem: 0, partida: 1, suplemento: 1, conceptoNormativo: 1, certificacion: 2, lineaCert: 3 }

interface SyncOpIn { opId: string; entity: string; entityId: string; action: string; data?: any; deviceId?: string }

/**
 * Autorización de servicio (F-0.1): compara la cabecera 'x-sync-secret' con
 * SYNC_SERVICE_SECRET usando comparación en tiempo constante. Falla cerrado.
 */
function autorizado(req: VercelRequest): boolean {
  const secreto = process.env.SYNC_SERVICE_SECRET
  if (!secreto) return false
  const crudo = req.headers['x-sync-secret']
  const recibido = Array.isArray(crudo) ? String(crudo[0]) : String(crudo ?? '')
  if (!recibido || recibido.length !== secreto.length) return false
  try {
    return timingSafeEqual(Buffer.from(recibido), Buffer.from(secreto))
  } catch {
    return false
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Método no permitido' })
  }
  if (!process.env.SYNC_SERVICE_SECRET) {
    return res.status(503).json({ error: 'SYNC_SERVICE_SECRET no configurada: sincronización inhabilitada (fail-closed)' })
  }
  if (!autorizado(req)) {
    return res.status(401).json({ error: 'No autorizado' })
  }
  const url = process.env.DATABASE_URL
  if (!url) return res.status(500).json({ error: 'DATABASE_URL no configurada' })
  const sql = neon(url)

  let ops: SyncOpIn[] = Array.isArray((req.body as any)?.ops) ? (req.body as any).ops : []
  if (!ops.length) return res.status(200).json({ applied: 0, results: [] })

  // Orden FK: deletes hijos→padres, upserts padres→hijos (estable dentro de cada grupo)
  const rank = (o: SyncOpIn) => FK_RANK[o.entity] ?? 9
  const deletes = ops.filter((o) => o.action === 'delete').sort((a, b) => rank(b) - rank(a))
  const upserts = ops.filter((o) => o.action !== 'delete').sort((a, b) => rank(a) - rank(b))
  ops = [...deletes, ...upserts]

  const results: Array<{ opId: string; status: 'applied' | 'skipped' | 'error'; detail?: string }> = []
  /** ids eliminados YA en este lote (todas las entidades): sus upserts rezagados se descartan */
  const borradas = new Set<string>()

  for (const op of ops) {
    const table = TABLES[op.entity]
    if (!table || !/^[0-9a-f-]{36}$/i.test(op.entityId || '')) {
      results.push({ opId: op.opId, status: 'error', detail: `entidad/id inválido: ${op.entity}` })
      continue
    }
    try {
      // --- idempotencia real: ¿ya se aplicó esta op? ---
      const ya = await sql`SELECT 1 FROM sync_log WHERE op_id = ${op.opId} LIMIT 1`
      if (ya.length > 0) {
        results.push({ opId: op.opId, status: 'skipped', detail: 'ya aplicada (idempotencia)' })
        continue
      }

      if (op.action === 'delete') {
        // lineas_cert no tiene deleted/rev: purge físico de sus filas
        if (SIN_REV.has(op.entity)) {
          await sql.query(`DELETE FROM ${table} WHERE id = $1::uuid`, [op.entityId])
        } else {
          // soft-delete: la fila queda marcada para que el pull la propague.
          // Si la fila no existe (creada y borrada offline, upsert aún en cola),
          // el UPDATE afecta 0 filas: se registra igual y su upsert rezagado
          // se descartará al ver el padre eliminado.
          await sql.query(`UPDATE ${table} SET deleted = 1, rev = rev + 1, updated_at = now() WHERE id = $1::uuid`, [op.entityId])
          if (op.entity === 'obra') {
            // purga física de líneas de certificaciones huérfanas de la obra
            await sql.query(`DELETE FROM lineas_cert WHERE obra_id = $1::uuid`, [op.entityId])
          }
          if (op.entity === 'certificacion') {
            await sql.query(`DELETE FROM lineas_cert WHERE certificacion_id = $1::uuid`, [op.entityId])
          }
        }
        await sql`
          INSERT INTO sync_log (op_id, entity, entity_id, action, device_id)
          VALUES (${op.opId}, ${op.entity}, ${op.entityId}::uuid, 'delete', ${op.deviceId ?? null})`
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
        const [ptable, pcol] = padre
        const fkVal = pcol === 'obra_id' ? d.obraId : d.certificacionId
        if (fkVal && /^[0-9a-f-]{36}$/i.test(fkVal)) {
          if (borradas.has(fkVal)) {
            results.push({ opId: op.opId, status: 'skipped', detail: 'padre eliminado en este lote: op huérfana descartada' })
            continue
          }
          const p = await sql.query(`SELECT deleted FROM ${ptable} WHERE id = $1::uuid LIMIT 1`, [fkVal])
          if (p.length === 0 || Number(p[0].deleted ?? 0) === 1) {
            results.push({ opId: op.opId, status: 'skipped', detail: `${ptable} padre eliminado/inexistente: op huérfana descartada` })
            continue
          }
        }
      }
      // ¿la propia fila fue eliminada en este lote (o antes)? su upsert rezagado sobra
      if (borradas.has(d.id)) {
        results.push({ opId: op.opId, status: 'skipped', detail: 'entidad eliminada en este lote: upsert descartado' })
        continue
      }

      const cols = COLS[op.entity]
      const keys = Object.keys(cols).filter((k) => d[k] !== undefined)

      if (!SIN_REV.has(op.entity)) {
        const existing = await sql.query(`SELECT rev FROM ${table} WHERE id = $1::uuid`, [d.id])
        if (existing.length > 0 && Number(existing[0].rev ?? 0) >= Number(d.rev ?? 1)) {
          // registrar como aplicada para no reevaluarla en cada push
          await sql`
            INSERT INTO sync_log (op_id, entity, entity_id, action, device_id)
            VALUES (${op.opId}, ${op.entity}, ${d.id}::uuid, 'upsert', ${op.deviceId ?? null})`
          results.push({ opId: op.opId, status: 'skipped', detail: 'rev local más vieja (LWW)' })
          continue
        }
      }

      const colNames = keys.map((k) => cols[k])
      const values = keys.map((k) => {
        const v = d[k]
        // objetos (origen, analisis) → jsonb
        if (k === 'origen' || k === 'analisis') return v == null ? null : JSON.stringify(v)
        return v ?? null
      })
      const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ')
      const setPairs = colNames.filter((c) => c !== 'id').map((c) => `"${c}" = excluded."${c}"`).join(', ')
      const q = `INSERT INTO ${table} (${colNames.map((c) => `"${c}"`).join(', ')}) VALUES (${placeholders}) ON CONFLICT (id) DO UPDATE SET ${setPairs}`
      await sql.query(q, values)
      await sql`
        INSERT INTO sync_log (op_id, entity, entity_id, action, device_id)
        VALUES (${op.opId}, ${op.entity}, ${d.id}::uuid, 'upsert', ${op.deviceId ?? null})`
      results.push({ opId: op.opId, status: 'applied' })
    } catch (e: any) {
      results.push({ opId: op.opId, status: 'error', detail: String(e?.message || e).slice(0, 300) })
    }
  }

  const applied = results.filter((r) => r.status === 'applied').length
  return res.status(200).json({ applied, results })
}

// Mapeo campo-camel → columna-snake por entidad
const COLS: Record<string, Record<string, string>> = {
  obra: {
    id: 'id', nombre: 'nombre', codigoObra: 'codigo_obra', constructor: 'constructor',
    numeroContrato: 'numero_contrato', objetoObra: 'objeto_obra', ubicacion: 'ubicacion',
    inversionista: 'inversionista', fechaContrato: 'fecha_contrato',
    montoContratoCUP: 'monto_contrato_cup', montoSuplementosCUP: 'monto_suplementos_cup',
    createdAt: 'created_at', updatedAt: 'updated_at', rev: 'rev', deleted: 'deleted',
  },
  partida: {
    id: 'id', obraId: 'obra_id', codigo: 'codigo', codigoSuministro: 'codigo_suministro',
    descripcion: 'descripcion', um: 'um', cantidad: 'cantidad', precioUnitario: 'precio_unitario',
    importe: 'importe', etapa: 'etapa', brigada: 'brigada', listado: 'listado',
    origen: 'origen', createdAt: 'created_at', updatedAt: 'updated_at', rev: 'rev', deleted: 'deleted',
  },
  suplemento: {
    id: 'id', obraId: 'obra_id', numero: 'numero', descripcion: 'descripcion', fecha: 'fecha',
    montoCUP: 'monto_cup', montoRenglonesCUP: 'monto_renglones_cup', nListados: 'n_listados',
    createdAt: 'created_at', updatedAt: 'updated_at', rev: 'rev', deleted: 'deleted',
  },
  certificacion: {
    id: 'id', obraId: 'obra_id', numero: 'numero', periodo: 'periodo', fecha: 'fecha',
    fechaRegistro: 'fecha_registro', montoCUP: 'monto_cup', montoRenglonesCUP: 'monto_renglones_cup',
    analisis: 'analisis',
    createdAt: 'created_at', updatedAt: 'updated_at', rev: 'rev', deleted: 'deleted',
  },
  lineaCert: {
    id: 'id', certificacionId: 'certificacion_id', obraId: 'obra_id', partidaId: 'partida_id',
    codigo: 'codigo', codigoSuministro: 'codigo_suministro', descripcion: 'descripcion', um: 'um',
    cantidad: 'cantidad', precioUnitario: 'precio_unitario', importe: 'importe', etapa: 'etapa',
    createdAt: 'created_at',
  },
  conceptoNormativo: {
    id: 'id', obraId: 'obra_id', origenDocumento: 'origen_documento', numero: 'numero',
    descripcion: 'descripcion', importeCUP: 'importe_cup',
    createdAt: 'created_at', updatedAt: 'updated_at', rev: 'rev', deleted: 'deleted',
  },
  configItem: {
    id: 'id', tipo: 'tipo', valor: 'valor', descripcion: 'descripcion',
    createdAt: 'created_at', updatedAt: 'updated_at', rev: 'rev', deleted: 'deleted',
  },
}
