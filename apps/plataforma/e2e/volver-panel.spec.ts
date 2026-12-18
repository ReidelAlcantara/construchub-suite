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
//
// Contexto fresco = diálogos de primer uso: cada módulo muestra el
// suyo UNA vez por versión/por navegador (novedades de obra al entrar
// a la lista, onboarding de gestion al montar el dashboard) y hay que
// cerrarlos como haría el usuario ANTES de tocar la toolbar — mismo
// patrón de los specs existentes (obra.spec cierra «Entendido»).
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

/** Cierra el diálogo de novedades de Control de Obra (una vez por versión). */
async function cerrarNovedadesObra(page: Page) {
  const aceptar = page.getByRole('button', { name: /Entendido/ }).first()
  try {
    await aceptar.waitFor({ state: 'visible', timeout: 10_000 })
    await aceptar.click()
  } catch {
    // robusto si el diálogo no llega a aparecer
  }
}

/** Cierra el onboarding de primer uso de ConstrucHub (3 pasos). */
async function cerrarOnboardingGestion(page: Page) {
  try {
    for (let i = 0; i < 2; i++) {
      const siguiente = page.getByRole('button', { name: /Siguiente/ }).first()
      await siguiente.waitFor({ state: 'visible', timeout: 8_000 })
      await siguiente.click()
    }
    const explorar = page.getByRole('button', { name: /Explorar la app/ }).first()
    await explorar.waitFor({ state: 'visible', timeout: 8_000 })
    await explorar.click()
  } catch {
    // robusto si el onboarding no llega a aparecer (ya visto)
  }
}

test('precons: el botón vuelve al panel con la sesión intacta', async ({ page }) => {
  await entrar(page)

  // El índice de precons oculta la barra (composición limpia): el
  // botón se comprueba desde una página con barra.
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

  // /obra es splash (2 s) → /obra/obras: se espera la lista, se cierra
  // el diálogo de novedades de la versión y queda la toolbar libre.
  await page.goto('/obra')
  await expect(page.getByText('Obras registradas').first()).toBeVisible({ timeout: 25_000 })
  await cerrarNovedadesObra(page)
  await expect(page.getByRole('link', { name: 'Volver al panel de la suite' })).toHaveCount(1)

  await page.getByRole('link', { name: 'Volver al panel de la suite' }).click()
  await page.waitForURL('**/panel', { timeout: 10_000 })
  await expect(page.getByRole('heading', { name: 'ConstruHub Suite' })).toBeVisible()
})

test('gestion: el botón vuelve al panel con la sesión intacta', async ({ page }) => {
  await entrar(page)

  // El módulo arranca: splash (1,5 s) → sesión del legado por el
  // puente dual → DashboardShell. En E2E las rutas /gestion/api/*
  // van interceptadas con su contrato (patrón de gestion.spec) —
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
    if (ruta.endsWith('/api/ejercicios')) {
      return route.fulfill({ status: 200, json: [] })
    }
    return route.fulfill({ status: 200, json: [] })
  })
  await page.goto('/gestion')
  await expect(page.getByText('Obras').first()).toBeVisible({ timeout: 25_000 })
  // El onboarding de primer uso (modal Radix) marca aria-hidden todo
  // el resto de la página: se cierra como haría el usuario y el botón
  // vuelve al árbol de accesibilidad.
  await cerrarOnboardingGestion(page)
  await expect(page.getByRole('link', { name: 'Volver al panel de la suite' })).toHaveCount(1)

  await page.getByRole('link', { name: 'Volver al panel de la suite' }).click()
  await page.waitForURL('**/panel', { timeout: 10_000 })
  await expect(page.getByRole('heading', { name: 'ConstruHub Suite' })).toBeVisible()
})
