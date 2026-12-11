/**
 * E2E de la sincronización de PreconsNav — el flujo crítico de la app
 * (F-B.8): sin la base actualizada en el navegador no hay nada que
 * consultar.
 *
 * Cubre: la API sirve el diff completo desde cero (validado por el
 * cliente con esValidoDif), y el navegador arranca con IndexedDB vacía,
 * sincroniza contra el servidor y muestra la jerarquía sembrada
 * (Sobre Grupo → Grupo).
 */
import { test, expect } from '@playwright/test'

const SOBRE_GRUPO = 'PLANTA EXTERIOR E2E'
const GRUPO = 'EMPATES DE CABLES AEREOS E2E'

test.describe('sync — el flujo crítico de PreconsNav', () => {
  test('la API sirve un diff completo y bien formado desde cero', async ({
    request,
  }) => {
    const r = await request.get('/api/sync?desde=0')
    expect(r.ok()).toBeTruthy()

    const dif = await r.json()
    // Contrato del diff (mismos nombres que la base local del cliente).
    expect(dif.versionBase).toBeGreaterThanOrEqual(1)
    expect(dif.upserts.sobreGrupos).toEqual(
      expect.arrayContaining([expect.objectContaining({ codigo: '42' })]),
    )
    expect(dif.upserts.grupos).toEqual(
      expect.arrayContaining([expect.objectContaining({ codigo: '426' })]),
    )
    expect(dif.upserts.renglones).toEqual(
      expect.arrayContaining([expect.objectContaining({ codigo: '426083' })]),
    )
  })

  test('la app sincroniza desde el servidor y navega la base', async ({ page }) => {
    await page.goto('/navegar')

    // La portada de carga solo aparece mientras la base se prepara:
    // con la BD sembrada debe desaparecer.
    await expect(page.getByText('Preparando la base PRECONS III…')).toBeHidden({
      timeout: 30_000,
    })

    // El sobre grupo sembrado NO está en el navegador: llegó por /api/sync
    // hasta IndexedDB y lo renderiza el navegador jerárquico.
    await expect(page.getByText(SOBRE_GRUPO)).toBeVisible({ timeout: 15_000 })
    await page.getByText(SOBRE_GRUPO).click()

    // Nivel siguiente de la jerarquía: el grupo del sobre.
    await expect(page.getByText(GRUPO)).toBeVisible({ timeout: 10_000 })
  })
})
