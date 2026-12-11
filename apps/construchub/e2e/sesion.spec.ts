/**
 * E2E del flujo de sesión de ConstrucHub — el crítico de la app (F-B.8):
 * quien no entra, no trabaja; quien entra con mal PIN, tampoco.
 *
 * Cubre: estado sin sesión, fail-closed ante PIN incorrecto (mensaje
 * uniforme), login completo por la UI real (landing → diálogo → OTP) y el
 * ciclo de vida por API (login → cookie viva → logout la mata).
 */
import { test, expect } from '@playwright/test'

const USUARIO_ID = 'e2e-usuario-fijo'
const USUARIO_NOMBRE = 'E2E Tester'
const PIN = '4321'

test.describe('sesión — el flujo crítico de ConstrucHub', () => {
  test('sin cookie: el middleware bloquea la API con 401 y la landing ofrece el acceso', async ({
    page,
    request,
  }) => {
    // src/middleware.ts monta un proxy fail-closed delante de /api/*: sin
    // cookie de sesión, TODO (incluida /api/auth/session) responde 401 —
    // solo login y usuarios (pantalla de acceso) quedan abiertos.
    const r = await request.get('/api/auth/session')
    expect(r.status()).toBe(401)
    expect((await r.json()).error).toBe('Debe iniciar sesión')

    await page.goto('/')
    await expect(
      page.getByRole('button', { name: 'Acceder a la plataforma' }),
    ).toBeVisible()
  })

  test('PIN incorrecto → 401 con mensaje uniforme (fail-closed, sin revelar nada)', async ({
    request,
  }) => {
    const r = await request.post('/api/auth/login', {
      data: { usuarioId: 'usuario-inexistente', pin: '0000' },
    })
    expect(r.status()).toBe(401)
    expect((await r.json()).error).toBe('Usuario o PIN incorrectos')
  })

  test('login por API: cookie de sesión viva hasta el logout', async ({ page }) => {
    // La API del contexto comparte cookies con el navegador de la página.
    const req = page.context().request

    const login = await req.post('/api/auth/login', {
      data: { usuarioId: USUARIO_ID, pin: PIN },
    })
    expect(login.ok()).toBeTruthy()
    expect((await login.json()).sesion.usuarioId).toBe(USUARIO_ID)

    const viva = await req.get('/api/auth/session')
    expect((await viva.json()).sesion?.usuarioId).toBe(USUARIO_ID)

    const logout = await req.post('/api/auth/logout')
    expect(logout.ok()).toBeTruthy()

    // Sin cookie (logout la borra y revoca la sesión): el middleware
    // vuelve a bloquear con 401.
    const muerta = await req.get('/api/auth/session')
    expect(muerta.status()).toBe(401)
  })

  test('login en la UI: seleccionar usuario → PIN → bienvenida → dashboard', async ({
    page,
  }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Acceder a la plataforma' }).click()

    // Diálogo: lista de usuarios activos (viene de /api/auth/usuarios).
    await expect(page.getByText('Seleccione su usuario')).toBeVisible()
    await page.getByRole('button', { name: new RegExp(USUARIO_NOMBRE) }).click()

    // Paso 2: OTP del PIN. El InputOTP renderiza un solo input real
    // (data-slot="input-otp" va en el propio input): foco + escribir.
    await expect(page.getByText('Ingrese su PIN')).toBeVisible()
    await page.locator('input[data-slot="input-otp"]').click()
    await page.keyboard.type(PIN)
    await page.getByRole('button', { name: /^Acceder$/ }).click()

    // Post-login: pantalla de bienvenida con el nombre del usuario…
    await expect(page.getByText(/Bienvenid/).first()).toBeVisible({
      timeout: 20_000,
    })
    // …y tras ella, el dashboard con sus módulos (Obras / Almacén).
    await expect(
      page.getByRole('button', { name: 'Obras' }).or(page.getByText('Obras')).first(),
    ).toBeVisible({ timeout: 30_000 })
  })
})
