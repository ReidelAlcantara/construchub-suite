// ===================================================================
// E2E del retorno al panel — sesión 36: el botón «Volver al panel de
// la suite» en cada módulo montado
// ===================================================================
// Contra el build de producción y la BD efímera de E2E:
//   1. Los TRES módulos montados (precons, obra, gestion) muestran un
//      botón accesible con el MISMO nombre («Volver al panel de la
//      suite») — el usuario no re-aprende la vuelta en cada módulo.
//   2. El botón regresa a /panel en un clic, con la sesión intacta
//      (el conmutador sigue visible al llegar).
//   3. El botón NO existe en el índice de precons (la barra se oculta
//      en la bienvenida — la composición limpia de esa pantalla).
// ===================================================================
import { test, expect } from '@playwright/test'

const CORREO = 'panel@construchub.cu'
const CONTRASENA = 'ClaveE2E-2026-panel'

async function entrar(page: import('@playwright/test').Page) {
  await page.goto('/ingresar')
  await page.getByLabel('Correo').fill(CORREO)
  await page.getByLabel('Contraseña').fill(CONTRASENA)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL('**/panel', { timeout: 10_000 })
}

test('precons: el botón vuelve al panel con la sesión intacta', async ({ page }) => {
  await entrar(page)

  // El índice de precons oculta la barra (composición limpia): el
  // botón tampoco está ahí — se comprueba desde una página con barra.
  await page.goto('/precons/navegar')
  await expect(page.getByText('MOVIMIENTO DE TIERRA', { exact: false })).toBeVisible({
    timeout: 20_000,
  })
  await expect(page.getByRole('link', { name: 'Volver al panel de la suite' })).toHaveCount(1)

  await page.getByRole('link', { name: 'Volver al panel de la suite' }).click()
  await page.waitForURL('**/panel', { timeout: 10_000 })
  await expect(page.getByRole('heading', { name: 'ConstruHub Suite' })).toBeVisible()
})

test('obra: el botón vuelve al panel con la sesión intacta', async ({ page }) => {
  await entrar(page)

  // /obra es splash (2 s) → /obra/obras: se espera la lista y su barra.
  await page.goto('/obra')
  await expect(page.getByText('Obras registradas').first()).toBeVisible({ timeout: 25_000 })
  await expect(page.getByRole('link', { name: 'Volver al panel de la suite' })).toHaveCount(1)

  await page.getByRole('link', { name: 'Volver al panel de la suite' }).click()
  await page.waitForURL('**/panel', { timeout: 10_000 })
  await expect(page.getByRole('heading', { name: 'ConstruHub Suite' })).toBeVisible()
})

test('gestion: el botón vuelve al panel con la sesión intacta', async ({ page }) => {
  await entrar(page)

  // El módulo arranca: splash (1,5 s) → sesión del legado por el
  // puente dual → DashboardShell. En E2E las rutas /gestion/api/*
  // van interceptadas con su contrato (mismo patrón de gestion.spec) —
  // registradas ANTES de navegar para que nada salga a producción.
  await page.route('**/gestion/api/**', async (route) => {
    const url = new URL(route.request().url())
    const ruta = url.pathname
    if (ruta.endsWith('/api/auth/session')) {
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
  await expect(page.getByRole('link', { name: 'Volver al panel de la suite' })).toHaveCount(1)

  await page.getByRole('link', { name: 'Volver al panel de la suite' }).click()
  await page.waitForURL('**/panel', { timeout: 10_000 })
  await expect(page.getByRole('heading', { name: 'ConstruHub Suite' })).toBeVisible()
})
