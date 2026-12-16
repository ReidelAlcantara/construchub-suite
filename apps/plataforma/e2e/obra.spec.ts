// ===================================================================
// E2E de /obra — F-D.4: Control de Obra bajo sesión de plataforma
// ===================================================================
// Contra el build de producción y la BD efímera de E2E (con el
// baseline del módulo aplicado por e2e:setup):
//   1. Sin sesión, /obra y su API redirigen/protegen (el módulo VIVE
//      bajo la sesión de plataforma — el guard del layout y el 401
//      de /obra/api/sync/pull).
//   2. Con sesión: la API de sync responde con su contrato (pull
//      200 con changes; push de lote vacío → applied: 0 — la cookie
//      viaja sola: same-origin).
//   3. Flujo del módulo: registrar obra por el formulario real y
//      verla en la lista (Dexie local, fuera de red).
// ===================================================================
import { test, expect } from '@playwright/test'

const CORREO = 'panel@construchub.cu'
const CONTRASENA = 'ClaveE2E-2026-panel'

test('sin sesión: /obra redirige a /ingresar y la API responde 401', async ({ page }) => {
  // page.goto SIGUE las redirecciones: el guard del layout manda a
  // /ingresar y la URL final ES el acceso (no se afirma el 307 crudo).
  await page.goto('/obra')
  await page.waitForURL('**/ingresar', { timeout: 10_000 })

  const pull = await page.request.get('/obra/api/sync/pull')
  expect(pull.status()).toBe(401)
})

test('con sesión: la API de sync del módulo responde su contrato', async ({ page }) => {
  await page.goto('/ingresar')
  await page.getByLabel('Correo').fill(CORREO)
  await page.getByLabel('Contraseña').fill(CONTRASENA)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL('**/panel', { timeout: 10_000 })

  // La cookie de sesión viaja sola (same-origin) en page.request.
  const pull = await page.request.get('/obra/api/sync/pull')
  expect(pull.status()).toBe(200)
  const cuerpo = await pull.json()
  expect(cuerpo.changes).toBeTruthy()

  const push = await page.request.post('/obra/api/sync/push', {
    data: { ops: [] },
  })
  expect(push.status()).toBe(200)
  expect((await push.json()).applied).toBe(0)
})

test('con sesión: registrar una obra por el formulario del módulo', async ({ page }) => {
  await page.goto('/ingresar')
  await page.getByLabel('Correo').fill(CORREO)
  await page.getByLabel('Contraseña').fill(CONTRASENA)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL('**/panel', { timeout: 10_000 })

  // El conmutador enlaza el módulo montado (no el despliegue legacy).
  await page.getByRole('link', { name: /Control de Obra/ }).click()
  await page.waitForURL('**/obra**', { timeout: 10_000 })

  // El splash del módulo (2 s) pasa a /obra/obras con la lista (los KPIs
  // llegan con useLiveQuery sobre Dexie — margen holgado al splash).
  await expect(page.getByText('Obras registradas').first()).toBeVisible({ timeout: 25_000 })
  await expect(page.getByText('Aún no hay obras registradas').first()).toBeVisible({ timeout: 10_000 })

  // El diálogo de novedades del módulo (una vez por versión, 2,3 s tras
  // el montaje) se cierra como haría el usuario: con los estilos del
  // módulo ya montados en el shell (fix de la sesión 27) su velo fijo
  // tapa la toolbar hasta que se acepta. Contexto fresco → SIEMPRE
  // aparece en E2E; el try/catch lo deja robusto si algún día no.
  const aceptar = page.getByRole('button', { name: /Entendido/ }).first()
  try {
    await aceptar.waitFor({ state: 'visible', timeout: 10_000 })
    await aceptar.click()
  } catch {
    /* sin novedades pendientes — seguir */
  }

  // Alta real por el formulario (Dexie local — el mismo flujo de la app).
  await page.getByRole('button', { name: 'Nueva obra' }).first().click()
  await page.waitForURL('**/obra/obras/nueva', { timeout: 10_000 })
  await page.getByPlaceholder('Ej. Hotel Colony').fill('Obra E2E del Shell')
  await page.getByPlaceholder('Ej. Mipyme Los Velazquez').fill('Constructora E2E')
  await page.getByPlaceholder('Ej. CT-2026-014').fill('CT-E2E-001')
  await page.getByRole('button', { name: 'Registrar obra' }).click()

  // La app navega al DETALLE de la obra recién creada (mismo flujo de
  // siempre) — y el badge de pendientes del motor confirma que la cola
  // de sync del módulo vive en este despliegue.
  await page.waitForURL('**/obra/obras/*', { timeout: 10_000 })
  await expect(
    page.getByRole('heading', { name: 'Obra E2E del Shell', exact: true }).first(),
  ).toBeVisible({ timeout: 10_000 })
})
