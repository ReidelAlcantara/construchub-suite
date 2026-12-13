// ===================================================================
// E2E del shell — F-D.3: sesión de plataforma + módulo montado
// ===================================================================
// Contra el build de producción y la BD efímera de E2E:
//   1. El índice /precons responde 200 con la bienvenida (no 404:
//      el catch-all requerido dejaba el índice muerto — regresión).
//   2. El módulo PreconsNav montado en /precons carga su base local
//      (precons.json) y navega la jerarquía REAL.
//   3. Contraseña incorrecta → mensaje humano, sin sesión.
//   4. Login correcto (correo+contraseña, la identidad de F-D.1) →
//      /panel con el conmutador y los TRES módulos de la suite.
//   5. Sign-out → /ingresar de nuevo (la sesión murió).
// ===================================================================
import { test, expect } from '@playwright/test'

const CORREO = 'panel@construchub.cu'
const CONTRASENA = 'ClaveE2E-2026-panel'

test('el índice /precons responde 200 con la bienvenida (no 404)', async ({ page }) => {
  // Regresión real: el catch-all requerido [...paginas] no matcheaba
  // la URL sin segmentos y el índice del módulo quedaba en 404 — la
  // raíz (/) redirige aquí para visitantes sin sesión.
  const respuesta = await page.goto('/precons')
  expect(respuesta?.status()).toBe(200)
  await expect(page.getByRole('heading', { name: 'PreconsNav', exact: true })).toBeVisible()
  await expect(page.getByText('This page could not be found.')).toHaveCount(0)
})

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

// ===================================================================
// Regresiones de producción F-D.5(a) — reportadas por el orquestador
// ===================================================================

test('la raíz / lleva al acceso, no vuelca en un módulo (regresión)', async ({ page }) => {
  // Antes: la portada redirigía directo a /precons. Ahora la portada es
  // el panel y su guard manda sin sesión a /ingresar.
  await page.goto('/')
  await page.waitForURL('**/ingresar', { timeout: 10_000 })
})

test('renglones: «Ver» navega dentro del módulo, no a un 404 (regresión)', async ({ page }) => {
  // Antes: el enlace era absoluto (/renglon?codigo=…) y en el shell caía
  // fuera del módulo → 404. Ahora viaja prefijado por la base de montaje.
  await page.goto('/precons/buscar')
  await page.getByLabel('Buscar por código o descripción').fill('011111')
  await page.getByRole('link', { name: /011111/ }).first().click()
  await page.waitForURL('**/precons/renglon?codigo=011111', { timeout: 10_000 })
  await expect(page.getByRole('heading', { name: '011111' })).toBeVisible({
    timeout: 15_000,
  })
})
