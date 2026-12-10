/**
 * Tests del orden de la cola de sincronización por jerarquía FK
 * (fix v1.2.1: cola interminable al eliminar una obra).
 */
import { describe, it, expect } from 'vitest'
import { ordenarOps, FK_RANK } from '@/sync/orden'

const mk = (entity: string, action: 'upsert' | 'delete', queuedAt = 0) => ({ entity, action, queuedAt })

describe('orden de la cola por jerarquía FK', () => {
  it('todos los deletes van antes que los upserts', () => {
    const ops = [mk('partida', 'upsert'), mk('obra', 'delete'), mk('lineaCert', 'upsert')]
    const out = ordenarOps(ops)
    expect(out[0].action).toBe('delete')
    expect(out.filter((o) => o.action === 'delete')).toHaveLength(1)
    expect(out[0].entity).toBe('obra')
  })

  it('deletes: hijos antes que padres (lineaCert → cert → partida/supl → obra)', () => {
    const ops = [mk('obra', 'delete'), mk('partida', 'delete'), mk('lineaCert', 'delete'), mk('certificacion', 'delete')]
    const out = ordenarOps(ops)
    expect(out.map((o) => o.entity)).toEqual(['lineaCert', 'certificacion', 'partida', 'obra'])
  })

  it('upserts: padres antes que hijos (obra → partida/supl → cert → lineaCert)', () => {
    const ops = [mk('lineaCert', 'upsert'), mk('certificacion', 'upsert'), mk('partida', 'upsert'), mk('obra', 'upsert')]
    const out = ordenarOps(ops)
    expect(out.map((o) => o.entity)).toEqual(['obra', 'partida', 'certificacion', 'lineaCert'])
  })

  it('al borrar una obra con 93 ops mezcladas, el delete de la obra sale primero', () => {
    // réplica del caso real: 1 delete de obra + upserts de partidas/líneas/certs
    const ops = [
      ...Array.from({ length: 40 }, () => mk('partida', 'upsert')),
      ...Array.from({ length: 30 }, () => mk('lineaCert', 'upsert')),
      ...Array.from({ length: 22 }, () => mk('certificacion', 'upsert')),
      mk('obra', 'delete'),
    ]
    const out = ordenarOps(ops)
    expect(out[0].entity).toBe('obra')
    expect(out[0].action).toBe('delete')
    // y detrás, los upserts ordenados por jerarquía
    expect(out[1].entity).toBe('partida')
    expect(out[out.length - 1].entity).toBe('lineaCert')
  })

  it('a igual jerarquía conserva el orden de encolado (FIFO)', () => {
    const ops = [mk('partida', 'upsert', 30), mk('partida', 'upsert', 10), mk('partida', 'upsert', 20)]
    const out = ordenarOps(ops)
    expect(out.map((o) => o.queuedAt)).toEqual([10, 20, 30])
  })

  it('FK_RANK cubre todas las entidades del sync', () => {
    for (const e of ['obra', 'partida', 'suplemento', 'certificacion', 'lineaCert', 'conceptoNormativo']) {
      expect(FK_RANK[e]).toBeDefined()
    }
  })

  it('no muta el array original', () => {
    const ops = [mk('obra', 'upsert'), mk('partida', 'upsert')]
    const copia = [...ops]
    ordenarOps(ops)
    expect(ops).toEqual(copia)
  })
})

/* v1.3.0: configItem (catálogo) en la jerarquía de sync */

describe('orden de la cola con configItem (v1.3.0)', () => {
  it('FK_RANK cubre configItem', () => {
    expect(FK_RANK['configItem']).toBeDefined()
  })

  it('configItem y obra comparten jerarquía (sin padre FK)', () => {
    expect(FK_RANK['configItem']).toBe(FK_RANK['obra'])
  })

  it('los upserts de configItem van antes que los de partidas', () => {
    const ops = [mk('partida', 'upsert'), mk('configItem', 'upsert'), mk('obra', 'upsert')]
    const out = ordenarOps(ops)
    // orden estable por jerarquía: obra/configItem (0) antes que partida (1)
    expect(out.findIndex((o) => o.entity === 'partida')).toBeGreaterThan(
      Math.max(out.findIndex((o) => o.entity === 'obra'), out.findIndex((o) => o.entity === 'configItem')),
    )
  })
})
