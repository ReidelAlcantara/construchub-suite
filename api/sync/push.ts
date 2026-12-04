/**
 * API: POST /api/sync/push — recibe operaciones de la cola local (offline-first).
 * Idempotente por opId; LWW por rev. Corre en Vercel (Node) con Neon.
 */
import { neon } from '@neondatabase/serverless'
import type { VercelRequest, VercelResponse } from '@vercel/node'

export const config = { runtime: "nodejs" }

const TABLES: Record<string, string> = {
  obra: 'obras',
  partida: 'partidas',
  suplemento: 'suplementos',
  certificacion: 'certificaciones',
  lineaCert: 'lineas_cert',
  conceptoNormativo: 'conceptos_normativa',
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
}

interface SyncOpIn { opId: string; entity: string; entityId: string; action: string; data?: any; deviceId?: string }

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Método no permitido' })
  }
  const url = process.env.DATABASE_URL
  if (!url) return res.status(500).json({ error: 'DATABASE_URL no configurada' })
  const sql = neon(url)

  const ops: SyncOpIn[] = Array.isArray((req.body as any)?.ops) ? (req.body as any).ops : []
  if (!ops.length) return res.status(200).json({ applied: 0, results: [] })

  const results: Array<{ opId: string; status: 'applied' | 'skipped' | 'error'; detail?: string }> = []

  for (const op of ops) {
    const table = TABLES[op.entity]
    if (!table || !/^[0-9a-f-]{36}$/i.test(op.entityId || '')) {
      results.push({ opId: op.opId, status: 'error', detail: `entidad/id inválido: ${op.entity}` })
      continue
    }
    try {
      if (op.action === 'delete') {
        await sql.query(`DELETE FROM ${table} WHERE id = $1`, [op.entityId])
        await sql.query(
          `INSERT INTO sync_log (op_id, entity, entity_id, action, device_id)
           VALUES ($1, $2, $3::uuid, 'delete', $4) ON CONFLICT (op_id) DO NOTHING`,
          [op.opId, op.entity, op.entityId, op.deviceId ?? null],
        )
        results.push({ opId: op.opId, status: 'applied' })
        continue
      }
      // upsert LWW: solo aplicar si la fila no existe o la rev entrante es mayor
      const d = op.data ?? {}
      const cols = COLS[op.entity]
      const keys = Object.keys(cols).filter((k) => d[k] !== undefined)
      if (!keys.includes('id')) throw new Error('payload sin id')

      const existing = await sql.query(`SELECT rev FROM ${table} WHERE id = $1::uuid`, [d.id])
      if (existing.length > 0 && Number(existing[0].rev ?? 0) >= Number(d.rev ?? 1)) {
        results.push({ opId: op.opId, status: 'skipped', detail: 'rev local más vieja (LWW)' })
        continue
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
      await sql.query(
        `INSERT INTO sync_log (op_id, entity, entity_id, action, device_id)
         VALUES ($1, $2, $3::uuid, 'upsert', $4) ON CONFLICT (op_id) DO NOTHING`,
        [op.opId, op.entity, d.id, op.deviceId ?? null],
      )
      results.push({ opId: op.opId, status: 'applied' })
    } catch (e: any) {
      results.push({ opId: op.opId, status: 'error', detail: String(e?.message || e).slice(0, 300) })
    }
  }

  const applied = results.filter((r) => r.status === 'applied').length
  return res.status(200).json({ applied, results })
}
