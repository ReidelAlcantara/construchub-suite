// ===================================================================
// E2E de regresión — sesión 39: el wizard de primer uso (onboarding
// de ConstrucHub) debe vivir DENTRO de su contenedor a cualquier
// ancho.
// ===================================================================
// Defecto: en la primera reproducción, la fila de acciones del paso
// final (Atrás + Ver novedades + Explorar la app) no cabía en el
// ancho del diálogo y el botón de la derecha se desbordaba ~151 px
// (a 360 px de viewport). La fila no tenía flex-wrap.
// Fix: flex-wrap en la fila y en el grupo de botones (justify-end).
// Este spec mide los TRES pasos en 6 anchos (360→768) con un solo
// login: el wizard nunca se cierra entre pasos (el flag solo se
// marca al cerrar), así que un reload lo reabre en el paso 1.
// ===================================================================
import { test, expect, type Page } from '@playwright/test'

const CORREO = 'panel@construchub.cu'
const CONTRASENA = 'ClaveE2E-2026-panel'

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
  // Primera vez siempre: el flag de onboarding no existe
  await page.addInitScript(() => localStorage.removeItem('construchub-onboarding-v1'))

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
            obras: 0, objetos: 0, vales: 0, ofertas: 0,
            facturasComerciales: 0, presupuestos: 0,
            certificaciones: 0, certificacionesPagadas: 0,
            certificacionesPendientes: 0,
          },
        },
      })
    }
    return route.fulfill({ status: 200, json: {} })
  })
})

/** Mide un botón contra el rect del diálogo: todo debe quedar dentro. */
async function dentroDelDialogo(page: Page, nombre: string) {
  const dialogo = page.getByRole('dialog')
  const d = await dialogo.evaluate((el) => el.getBoundingClientRect())
  const b = await page.getByRole('button', { name: nombre }).evaluate((el) => el.getBoundingClientRect())
  const der = b.right - d.right
  const izq = d.left - b.left
  console.log(`    «${nombre}» der=${der.toFixed(1)}px izq=${izq.toFixed(1)}px`)
  // 1px de tolerancia por redondeo de subpíxeles
  expect(der).toBeLessThanOrEqual(1)
  expect(izq).toBeLessThanOrEqual(1)
}

test('wizard de primer uso: cada botón vive dentro del contenedor en todos los pasos y anchos', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/ingresar')
  await page.getByLabel('Correo').fill(CORREO)
  await page.getByLabel('Contraseña').fill(CONTRASENA)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.getByRole('link', { name: /ConstrucHub/ }).first().click()
  await expect(page.getByRole('button', { name: 'Siguiente' })).toBeVisible({ timeout: 30_000 })

  for (const ancho of [360, 375, 390, 414, 480, 768]) {
    console.log(`  ancho=${ancho}`)
    await page.setViewportSize({ width: ancho, height: 800 })
    if (ancho !== 360) {
      // El wizard nunca se cerró: el flag sigue sin marcar y el reload
      // lo reabre en el paso 1 para medir de nuevo a este ancho.
      await page.reload()
      await expect(page.getByRole('button', { name: 'Siguiente' })).toBeVisible({ timeout: 30_000 })
    }

    // Paso 1: puntos + Siguiente
    await dentroDelDialogo(page, 'Siguiente')

    // Paso 2: puntos + Atrás + Siguiente
    await page.getByRole('button', { name: 'Siguiente' }).click()
    await dentroDelDialogo(page, 'Atrás')
    await dentroDelDialogo(page, 'Siguiente')

    // Paso 3 (el del defecto): puntos + Atrás + Ver novedades + Explorar la app
    await page.getByRole('button', { name: 'Siguiente' }).click()
    await dentroDelDialogo(page, 'Atrás')
    await dentroDelDialogo(page, 'Ver novedades')
    await dentroDelDialogo(page, 'Explorar la app')
  }
})
