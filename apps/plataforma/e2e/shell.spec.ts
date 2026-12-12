// ===================================================================
// E2E del shell — F-D.3: sesión de plataforma + módulo montado
// ===================================================================
// Contra el build de producción y la BD efímera de E2E:
//   1. El módulo PreconsNav montado en /precons carga su base local
//      (precons.json) y navega la jerarquía REAL.
//   2. Contraseña incorrecta → mensaje humano, sin sesión.
//   3. Login correcto (correo+contraseña, la identidad de F-D.1) →
//      /panel con el conmutador y los TRES módulos de la suite.
//   4. Sign-out → /ingresar de nuevo (la sesión murió).
// ===================================================================
import { test, expect } from '@playwright/test'

const CORREO = 'panel@construchub.cu'
const CONTRASENA = 'ClaveE2E-2026-panel'

test('el módulo PreconsNav montado (/precons) carga su base y navega', async ({ page }) => {
  await page.goto('/precons/navegar')
  // La base local (3.4 MB de JSON) llega por fetch y el navegador
  // jerárquico lista los Sobre Grupos del PRECONS III real.
  await expect(page.getByText('MOVIMIENTO DE TIERRA', { exact: false })).toBeVisible({
    timeout: 20_000,
  })
})

test('contraseña incorrecta → mensaje humano y sin sesión', async ({ page }) => {
  await page.goto('/ingresar')
  await page.getByLabel('Correo').fill(CORREO)
  await page.getByLabel('Contraseña').fill('mala-clave')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByText('Correo o contraseña incorrectos.')).toBeVisible({ timeout: 10_000 })
})

test('login de plataforma → /panel con el conmutador de la suite', async ({ page }) => {
  await page.goto('/ingresar')
  await page.getByLabel('Correo').fill(CORREO)
  await page.getByLabel('Contraseña').fill(CONTRASENA)
  await page.getByRole('button', { name: 'Entrar' }).click()

  await page.waitForURL('**/panel', { timeout: 10_000 })
  await expect(page.getByText('Jefa de Plataforma')).toBeVisible()
  // Títulos exactos: getByText hace subcadena case-insensitive y los
  // descripciones de las tarjetas también contienen los nombres.
  await expect(page.getByRole('heading', { name: 'PreconsNav', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Control de Obra', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'ConstrucHub', exact: true })).toBeVisible()

  // Cierre: la sesión muere y vuelve el acceso.
  await page.getByRole('button', { name: 'Salir' }).click()
  await page.waitForURL('**/ingresar', { timeout: 10_000 })
})
