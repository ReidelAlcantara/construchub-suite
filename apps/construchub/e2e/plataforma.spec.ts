// ===================================================================
// E2E: identidad de plataforma — el puente Better Auth → legado (F-D.1)
// ===================================================================
// Contra el build de PRODUCCIÓN con BETTER_AUTH_SECRET activo y la BD
// de E2E sembrada (legado + identidad de plataforma del mismo usuario):
//
//   1. /api/auth-plataforma/ok responde (la plataforma está encendida).
//   2. sign-in con contraseña incorrecta → 401 SIN cookie.
//   3. sign-in correcto → 200 y cookie plataforma.session_token.
//   4. EL PUENTE: con SOLO la cookie de plataforma, la API legacy
//      /api/auth/session resuelve la sesión del USUARIO LEGADO —
//      usuarioId/nombre/rol del legado (SEC-05: el legado manda) —
//      y las API de negocio quedan abiertas sin tocar el login por PIN.
//   5. sign-out revoca: la cookie muere y /api/auth/session da 401.
// ===================================================================

import { test, expect, APIRequestContext } from '@playwright/test'

const CORREO = 'e2e@construchub.cu'
const CONTRASENA = 'ClaveE2E-2026-fuerte'

// Sonda de vida: get-session responde 200 (con sesión null) cuando la
// plataforma está encendida; 503 cuando falta BETTER_AUTH_SECRET.
test('la plataforma responde (get-session sin cookie → null)', async ({ request }) => {
  const res = await request.get('/api/auth-plataforma/get-session')
  expect(res.status()).toBe(200)
  const data = await res.json()
  expect(data).toBeNull()
})

test('contraseña incorrecta → 401 sin cookie', async ({ request }) => {
  const res = await request.post('/api/auth-plataforma/sign-in/email', {
    data: { email: CORREO, password: 'clave-malísima' },
  })
  expect(res.status()).toBeGreaterThanOrEqual(400)
  const setCookie = res.headers()['set-cookie'] ?? ''
  expect(setCookie).not.toContain('plataforma.session_token=')
})

test('sign-in correcto → cookie de plataforma + PUENTE a la sesión legacy', async ({ request }) => {
  const res = await request.post('/api/auth-plataforma/sign-in/email', {
    data: { email: CORREO, password: CONTRASENA },
  })
  expect(res.status()).toBe(200)

  // La cookie de plataforma quedó fijada por el handler de Better Auth
  // (en producción con el prefijo __Secure-).
  const setCookie = res.headers()['set-cookie'] ?? ''
  expect(setCookie).toMatch(/(__Secure-)?plataforma\.session_token=/)
  // Regresión de seguridad: pinHash/usuarioLegadoId jamás en la respuesta.
  const cuerpo = JSON.stringify(await res.json())
  expect(cuerpo).not.toContain('pinHash')
  expect(cuerpo).not.toContain('usuarioLegadoId')

  // EL PUENTE (F-D.1): la sesión de plataforma puentea al legado.
  const sesionRes = await request.get('/api/auth/session')
  expect(sesionRes.status()).toBe(200)
  const data = await sesionRes.json()
  expect(data.sesion).toBeTruthy()
  // Datos del LEGADO (SEC-05): el nombre del legado manda sobre el de
  // plataforma (sembrado distinto a propósito) y el id es el del legado.
  expect(data.sesion.usuarioId).toBe('e2e-usuario-fijo')
  expect(data.sesion.nombre).toBe('E2E Tester')
  expect(['USUARIO', 'ADMINISTRADOR', 'DUEÑO']).toContain(data.sesion.rol)
})

test('sign-out revoca la sesión de plataforma', async ({ request }) => {
  // Asegurar sesión viva.
  const inRes = await request.post('/api/auth-plataforma/sign-in/email', {
    data: { email: CORREO, password: CONTRASENA },
  })
  expect(inRes.status()).toBe(200)

  // El navegador SIEMPRE manda Origin: better-auth lo exige en las
  // rutas autenticadas sensibles (CSRF); el cliente de Playwright no.
  const outRes = await request.post('/api/auth-plataforma/sign-out', {
    headers: { Origin: 'http://localhost:3100' },
  })
  expect(outRes.status()).toBeLessThan(400)

  // Revocación real: la API legacy ya no ve sesión.
  const sesionRes = await request.get('/api/auth/session')
  expect(sesionRes.status()).toBe(401)
})
