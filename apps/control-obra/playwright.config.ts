import { defineConfig, devices } from "@playwright/test";

/**
 * E2E de Control de Obra — F-B.8 (flujo crítico: la importación).
 *
 * App 100 % cliente (Dexie + Vite): no necesita BD externa — el build de
 * producción (`vite build`) se sirve con `vite preview`. El spec crea una
 * obra real por la UI y le importa el fixture de presupuesto de contrato
 * que ya usan los tests unitarios del parser. Puerto 3300 para no chocar.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3300",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm run build && pnpm exec vite preview --port 3300 --strictPort",
    url: "http://localhost:3300",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      ...process.env,
    },
  },
});
