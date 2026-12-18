/**
 * Tests de la RUTA /panel/api/plan (FD-12) — hallazgo n.º 1 del
 * informe de integraciones (sesión 33): la ruta llamaba a la sesión
 * con `new Headers()` vacíos y respondía 401 SIEMPRE. La regresión
 * demuestra que ahora las cabeceras de la PETICIÓN viajan hasta
 * getSession (con la cookie de plataforma hay sesión → 200), que sin
 * cookie sigue fail-closed (401) y que la bandera FD-12 la revierte
 * (404) — el mismo perímetro del resto de rutas FD.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  sesion: { user: { id: 'u-1', name: 'Dueño', email: 'd@e.cu', rol: 'DUEÑO' } },
}))

// La sesión existe SOLO si la petición trae la cookie de plataforma:
// así se reproduce el contrato real de Better Auth (la cookie viaja en
// las cabeceras de la petición, no en unas cabeceras vacías).
vi.mock('@/infraestructura/auth', () => ({
  obtenerPlataforma: () => ({
    api: {
      getSession: async ({ headers }: { headers: Headers }) =>
        headers.get('cookie') ? mocks.sesion : null,
    },
  }),
  plataformaConfigurada: () => true,
}))

vi.mock('@/lib/db', () => ({
  obtenerPrisma: () => ({
    user: {
      // Prueba estampada en 2026-11-01: vencida por cálculo en
      // runtime para SIEMPRE (estable ante el paso del tiempo).
      findUnique: async ({ where }: { where: { id: string } }) =>
        where.id === 'u-1'
          ? {
              rol: 'DUEÑO',
              rolesPorModulo: { gestion: 'EDITOR', obra: null, precons: undefined },
              plan: 'PRUEBA_30',
              planPruebaDesde: new Date('2026-11-01T00:00:00Z'),
            }
          : null,
    },
  }),
}))

import { GET } from '@/app/panel/api/plan/route'

const conCookie = () =>
  new Request('https://shell/panel/api/plan', {
    headers: { cookie: 'plataforma.session_token=token-de-prueba' },
  })

const sinCookie = () => new Request('https://shell/panel/api/plan')

describe('GET /panel/api/plan — cabeceras reales de la petición (hallazgo 1)', () => {
  it('con la cookie de plataforma en la petición → 200 con el plan y los roles', async () => {
    const res = await GET(conCookie())
    expect(res.status).toBe(200)
    const cuerpo = await res.json()
    expect(cuerpo.fd).toBe('FD-12')
    expect(cuerpo.rolGlobal).toBe('DUEÑO')
    // Roles por módulo: explícito manda; los demás heredan del global.
    expect(cuerpo.rolesPorModulo).toEqual({
      gestion: 'EDITOR',
      obra: 'ADMIN',
      precons: 'ADMIN',
    })
    // La prueba de 2026-11-01 está vencida POR CÁLCULO (runtime).
    expect(cuerpo.plan).toBe('EXPIRADO')
    expect(cuerpo.vencida).toBe(true)
    expect(cuerpo.diasRestantes).toBe(0)
  })

  it('sin cookie → 401 (fail-closed intacto)', async () => {
    const res = await GET(sinCookie())
    expect(res.status).toBe(401)
    const cuerpo = await res.json()
    expect(cuerpo.error).toBe('No autorizado')
  })

  it('usuario de la sesión que no está en la base → 404', async () => {
    const respaldo = mocks.sesion
    mocks.sesion = { user: { id: 'desconocido' } } as typeof respaldo
    try {
      const res = await GET(conCookie())
      expect(res.status).toBe(404)
    } finally {
      mocks.sesion = respaldo
    }
  })
})

describe('GET /panel/api/plan — bandera FD-12 (reversibilidad del flujo)', () => {
  const previo = process.env.NEXT_PUBLIC_FLAGS_FD

  beforeEach(() => {
    process.env.NEXT_PUBLIC_FLAGS_FD = 'FD-1,FD-2' // FD-12 fuera
  })

  afterEach(() => {
    if (previo === undefined) delete process.env.NEXT_PUBLIC_FLAGS_FD
    else process.env.NEXT_PUBLIC_FLAGS_FD = previo
  })

  it('FD-12 revertido → 404 de flujo revertido, aunque haya cookie', async () => {
    const res = await GET(conCookie())
    expect(res.status).toBe(404)
    const cuerpo = await res.json()
    expect(cuerpo.error).toBe('Flujo de datos deshabilitado en este despliegue')
  })
})
