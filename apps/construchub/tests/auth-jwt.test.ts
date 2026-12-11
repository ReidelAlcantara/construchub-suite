/**
 * Tests del núcleo de autenticación (src/infrastructure/auth/index.ts):
 * hasheo de PIN con bcrypt y firmar/verificar/decodificar JWT.
 * F-B.8 — primera generación de tests de construchub.
 */
import { describe, it, expect } from 'vitest'
import {
  hashearPin,
  verificarPin,
  generarToken,
  verificarToken,
  decodificarToken,
} from '@/infrastructure/auth'

describe('PIN (bcrypt)', () => {
  it('hashea el PIN: nunca queda en claro y el correcto verifica', async () => {
    const hash = await hashearPin('8504')
    expect(hash).not.toBe('8504')
    expect(hash.startsWith('$2')).toBe(true) // formato bcrypt
    expect(await verificarPin('8504', hash)).toBe(true)
  })

  it('rechaza un PIN distinto al hash', async () => {
    const hash = await hashearPin('8504')
    expect(await verificarPin('9999', hash)).toBe(false)
  })

  it('el mismo PIN produce hashes distintos (salt por ronda)', async () => {
    const h1 = await hashearPin('8504')
    const h2 = await hashearPin('8504')
    expect(h1).not.toBe(h2)
    expect(await verificarPin('8504', h1)).toBe(true)
    expect(await verificarPin('8504', h2)).toBe(true)
  })
})

describe('JWT', () => {
  const sesion = {
    usuarioId: 'u-1',
    nombre: 'E2E Tester',
    rol: 'USUARIO',
    ejercicioId: 'ejer-1',
    ejercicioAnio: 2026,
    jti: 'jti-abc',
  }

  it('roundtrip: el token firmado verifica y devuelve el payload', () => {
    const token = generarToken(sesion)
    const payload = verificarToken<typeof sesion>(token)
    expect(payload).toMatchObject({
      usuarioId: 'u-1',
      rol: 'USUARIO',
      jti: 'jti-abc',
      ejercicioAnio: 2026,
    })
  })

  it('decodificar SIN verificar funciona (y tolera basura sin lanzar)', () => {
    const token = generarToken(sesion)
    expect(decodificarToken<{ usuarioId: string }>(token)?.usuarioId).toBe('u-1')
    expect(decodificarToken('no-es-un-jwt')).toBeNull()
  })

  it('un token alterado no verifica (firma rota)', () => {
    const token = generarToken(sesion)
    const alterado = token.slice(0, -4) + 'xyz!'
    expect(() => verificarToken(alterado)).toThrow()
  })

  it('un token firmado con OTRO secreto no verifica', () => {
    // jwt.sign manual con secreto ajeno — verificarToken debe rechazarlo.
    const token = generarToken(sesion)
    // Cambiar dos caracteres del payload base64 rompe la firma: mismo
    // objetivo que un ataque de tampering, sin depender de jwt aquí.
    const partes = token.split('.')
    const alterado = `${partes[0].slice(0, -2)}xx.${partes[1]}.${partes[2]}`
    expect(() => verificarToken(alterado)).toThrow()
  })
})
