// ===================================================================
// E2E de /gestion — F-D.5(c): ConstrucHub montado en el shell
// ===================================================================
// Contra el build de producción y la BD efímera de E2E (e2e:setup):
//   1. Sin sesión de plataforma, /gestion redirige a /ingresar (el
//      guard del layout — el módulo VIVE bajo la sesión del shell).
//   2. Con sesión: el conmutador enlaza el módulo MONTADO (cutover:
//      la tarjeta de ConstrucHub apunta a /gestion, no al despliegue
//      externo) y la página del módulo arranca: splash → sesión del
//      legado (pila dual de F-D.1, resuelta por el proxy) → dashboard.
//   3. Las 103 rutas API del módulo viajan bajo /gestion/api/*: en E2E
//      se interceptan TODAS con su MISMO contrato (nada sale a
//      producción — el proxy las llevaría al despliegue real).
// ===================================================================
import { test, expect } from '@playwright/test'

const CORREO = 'panel@construchub.cu'
const CONTRASENA = 'ClaveE2E-2026-panel'

// Sesión del legado (la que /api/auth/session devuelve por el puente
// dual de F-D.1 — el contrato del viewmodel del módulo).
const SESION_LEGADO = {
  sesion: {
    usuarioId: 'usuario-e2e-gestion',
    nombre: 'Jefa de Plataforma',
    rol: 'DUEÑO' as const,
    ejercicioId: 'ejercicio-e2e',
    ejercicioAnio: 2026,
  },
}

test.beforeEach(async ({ page }) => {
  await page.route('**/gestion/api/**', async (route) => {
    const url = new URL(route.request().url())
    const ruta = url.pathname
    if (ruta.endsWith('/api/auth/session')) {
      return route.fulfill({ status: 200, json: SESION_LEGADO })
    }
    if (ruta.endsWith('/api/auth/usuarios')) {
      return route.fulfill({ status: 200, json: { usuarios: [] } })
    }
    if (ruta.endsWith('/api/ejercicios')) {
      return route.fulfill({ status: 200, json: { ejercicios: [] } })
    }
    if (ruta.endsWith('/api/notificaciones')) {
      return route.fulfill({ status: 200, json: { notificaciones: [] } })
    }
    if (ruta.endsWith('/api/dashboard')) {
      return route.fulfill({
        status: 200,
        json: {
          totales: {
            obras: 0,
            objetos: 0,
            vales: 0,
            ofertas: 0,
            facturasComerciales: 0,
            presupuestos: 0,
            certificaciones: 0,
            certificacionesPagadas: 0,
            facturasServicio: 0,
            usuarios: 0,
          },
        },
      })
    }
    // Contrato genérico para el resto de las 103 rutas.
    return route.fulfill({ status: 200, json: [] })
  })
})

test('sin sesión: /gestion redirige a /ingresar', async ({ page }) => {
  await page.goto('/gestion')
  await page.waitForURL('**/ingresar', { timeout: 10_000 })
})

test('con sesión: el conmutador enlaza el módulo montado y arranca el dashboard', async ({ page }) => {
  await page.goto('/ingresar')
  await page.getByLabel('Correo').fill(CORREO)
  await page.getByLabel('Contraseña').fill(CONTRASENA)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL('**/panel', { timeout: 10_000 })

  // Cutover del conmutador (F-D.5(c)): la tarjeta de ConstrucHub abre
  // el módulo MONTADO — href interno /gestion, ya no el despliegue.
  const tarjeta = page.getByRole('link', { name: /ConstrucHub/ })
  await expect(tarjeta).toHaveAttribute('href', '/gestion')
  await tarjeta.click()
  await page.waitForURL('**/gestion', { timeout: 10_000 })

  // El módulo arranca: splash (1,5 s) → sesión del legado por el proxy
  // → DashboardShell: el usuario de la sesión y el dock del módulo.
  await expect(page.getByText('Jefa de Plataforma').first()).toBeVisible({ timeout: 25_000 })
  await expect(page.getByText('Obras').first()).toBeVisible({ timeout: 10_000 })
})
