/**
 * E2E de la importación de Control de Obra — el flujo crítico de la app
 * (F-B.8): sin presupuesto importado no hay control de certificaciones
 * ni de excesos; es el punto de entrada de todo el ciclo de la obra.
 *
 * Recorre el camino REAL del usuario: registrar la obra por el
 * formulario → importar el presupuesto de contrato (fixture XLSX real,
 * el mismo de los tests del parser) → confirmar → pantalla de éxito.
 * Todo queda en Dexie (IndexedDB) del navegador: la app es offline-first.
 *
 * F-D.2: rutas de archivo de Next (antes hash #/obras/…).
 */
import { test, expect } from '@playwright/test'

// La app es ESM («type»: "module"): sin __dirname; import.meta.dirname
// (Node ≥ 20.11) apunta al directorio del spec.
const FIXTURE = `${import.meta.dirname}/../tests/fixtures/Presupuesto contrato.xlsx`

test.describe('importación — el flujo crítico de Control de Obra', () => {
  test('registrar una obra e importar su presupuesto de contrato', async ({
    page,
  }) => {
    // --- 1) Registrar la obra (mínimo válido del formulario). ---
    await page.goto('/obras/nueva')
    await page.getByPlaceholder('Ej. Hotel Colony').fill('Obra E2E de importación')
    await page.getByPlaceholder('Ej. Mipyme Los Velazquez').fill('Constructor E2E')
    await page.getByPlaceholder('Ej. CT-2026-014').fill('CT-E2E-001')
    await page.getByRole('button', { name: 'Registrar obra' }).click()

    // Aterriza en el detalle de la obra recién creada: su id vive en la URL.
    await page.waitForURL(/\/obras\/[0-9a-f-]{36}$/)
    const obraId = page.url().split('/obras/')[1].replace(/[?#].*$/, '')
    expect(obraId).toBeTruthy()

    // --- 2) Importar el presupuesto de contrato (tipo preseleccionado). ---
    await page.goto(`/obras/${obraId}/importar/contrato`)
    await page.getByRole('button', { name: 'Continuar →' }).click()

    // Zona de arrastre → el input file oculto recibe el fixture.
    await page.setInputFiles('input[type="file"]', FIXTURE)
    await expect(page.getByText('Archivo analizado')).toBeVisible({ timeout: 30_000 })

    // El preview muestra los datos detectados del Excel (no una pantalla
    // vacía): el parser extrajo renglones e importes reales del archivo.
    await expect(page.getByText('Datos detectados')).toBeVisible()
    await expect(page.getByText(/CUP/).first()).toBeVisible()

    // --- 3) Confirmar e importar. ---
    await page.getByRole('button', { name: 'Confirmar importación' }).click()
    await expect(page.getByText('Importación completada')).toBeVisible({
      timeout: 30_000,
    })
  })
})
