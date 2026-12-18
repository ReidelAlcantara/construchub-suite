// ===================================================================
// E2E del logo del módulo ConstrucHub montado — sesión 37
// ===================================================================
// Regresión de producción: el Logo del paquete pedía /icons/icon-192.png
// — una ruta de host que sirven el despliegue legacy y el escritorio,
// pero NO el shell: montado en /gestion, splash y header quedaban con
// la imagen rota (404 en cada corrida e2e; logo partido en producción).
// El isotipo ahora pasa por rutaInterna (patrón de assets de F-D.3,
// mismo precedente que los datos de PreconsNav): el shell lo sirve
// bajo /gestion/icons/icon-192.png.
// ===================================================================
import { test, expect, type Page } from '@playwright/test'

const CORREO = 'panel@construchub.cu'
const CONTRASENA = 'ClaveE2E-2026-panel'

async function entrar(page: Page) {
  await page.goto('/ingresar')
  await page.getByLabel('Correo').fill(CORREO)
  await page.getByLabel('Contraseña').fill(CONTRASENA)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL('**/panel', { timeout: 10_000 })
}

test('gestion: el isotipo del módulo carga (200) en el splash y el header', async ({ page }) => {
  await entrar(page)

  // El splash de arranque muestra el isotipo: su respuesta es 200 y
  // el <img> queda decodificado (naturalWidth > 0), no un ícono roto.
  // (next/image sirve el PNG por su optimizador con la URL codificada
  // — %2Fgestion%2Ficons%2F… — por eso el match va decodificado.)
  const respuestaIcono = page.waitForResponse(
    (r) => decodeURIComponent(r.url()).includes('/icons/icon-192.png'),
    { timeout: 20_000 },
  )
  await page.goto('/gestion')
  const res = await respuestaIcono
  expect(res.status()).toBe(200)

  // El header del DashboardShell renderiza el mismo Logo (el módulo
  // arranca con la sesión del puente dual — contrato de gestion.spec).
  await page.route('**/gestion/api/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/api/auth/session')) {
      return route.fulfill({
        status: 200,
        json: {
          sesion: {
            usuarioId: 'usuario-e2e-gestion',
            nombre: 'Jefa de Plataforma',
            rol: 'DUEÑO',
            ejercicioId: 'ejercicio-e2e',
            ejercicioAnio: 2026,
          },
        },
      })
    }
    return route.fulfill({ status: 200, json: [] })
  })
  await page.goto('/gestion')
  await expect(page.getByText('Obras').first()).toBeVisible({ timeout: 25_000 })

  // Sin imagen rota en el header: el isotipo del Logo está decodificado.
  const decodificado = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLImageElement>('img')).every(
      (img) => img.complete && img.naturalWidth > 0,
    ),
  )
  expect(decodificado).toBe(true)
})

test('los iconos PWA del shell y el favicon responden 200 (raíz del host)', async ({ page }) => {
  for (const ruta of [
    '/icon-192.png',
    '/icon-512.png',
    '/icon.svg',
    '/favicon.ico',
    '/favicon-32.png',
    '/apple-touch-icon.png',
    '/maskable-icon.png',
    '/manifest.webmanifest',
  ]) {
    const res = await page.goto(ruta)
    expect(res?.status()).toBe(200)
  }
})

test('el icono de pestaña/instalación se declara con las variantes correctas (sesión 38)', async ({ page }) => {
  await page.goto('/ingresar')

  // apple-touch-icon: la variante OPACA (iOS no respeta transparencia)
  const apple = page.locator('link[rel="apple-touch-icon"]')
  await expect(apple).toHaveCount(1)
  expect(await apple.getAttribute('href')).toBe('/apple-touch-icon.png')

  // El manifest declara el maskable dedicado y el icon.svg "any"
  const res = await page.goto('/manifest.webmanifest')
  const manifest = (await res?.json()) as { icons: { src: string; purpose?: string }[] }
  const propositos = new Map(manifest.icons.map((i) => [i.src, i.purpose ?? 'any']))
  expect(propositos.get('/icon.svg')).toBe('any')
  expect(propositos.get('/icon-192.png')).toBe('any')
  expect(propositos.get('/icon-512.png')).toBe('any')
  expect(propositos.get('/maskable-icon.png')).toBe('maskable')
  // El maskable ya no se solapa en "any maskable" (Android elegía el
  // recorte del diseño redondeado — esquinas transparentes → roto).
  for (const [src, purpose] of propositos) {
    if (src === '/maskable-icon.png') continue
    expect(purpose).not.toContain('maskable')
  }
})
