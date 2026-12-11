import { defineConfig, devices } from "@playwright/test";

/**
 * E2E de PreconsNav — F-B.8 (flujo crítico: la sincronización).
 *
 * Arranca un servidor de producción real (next build + next start) contra
 * la BD de E2E con una base PRECONS mínima sembrada (`pnpm run e2e:setup`:
 * db push + seed). El cliente arranca con IndexedDB vacía: la prueba es
 * que la sincronización desde el servidor hasta la UI funcione de punta a
 * punta. Puerto 3200 para no chocar con los demás.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3200",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm run build && pnpm exec next start -p 3200",
    url: "http://localhost:3200",
    reuseExistingServer: !process.env.CI,
    timeout: 420_000,
    env: {
      ...process.env,
      DATABASE_URL:
        process.env.DATABASE_URL ??
        "postgresql://postgres@127.0.0.1:5433/preconsnav_e2e",
    },
  },
});
