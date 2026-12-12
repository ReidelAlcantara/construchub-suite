import { defineConfig, devices } from "@playwright/test";

/**
 * E2E de ConstrucHub — F-B.8 (flujo crítico: la sesión).
 *
 * Arranca un servidor de producción real (next build + next start) contra
 * la BD de E2E (postgres local en el sandbox / contenedor de servicio en
 * CI). El seed corre aparte (`pnpm run e2e:setup`: migrate deploy + usuario
 * de prueba). Puerto 3100 para no chocar con el dev server (3000).
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  // Una app, un worker: junto al build de Next ya es bastante memoria.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3100",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm run build && pnpm exec next start -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 420_000,
    env: {
      ...process.env,
      // Sin BD detrás, la API de sesión falla cerrada; con ella, el flujo
      // completo. Nunca secretos reales.
      DATABASE_URL:
        process.env.DATABASE_URL ??
        "postgresql://postgres@127.0.0.1:5433/construchub_e2e",
      JWT_SECRET: process.env.JWT_SECRET ?? "secreto-de-prueba-de-la-suite-0123456789ABCDEF",
      // F-D.1: la pila de plataforma encendida también en E2E (el spec
      // del puente la ejercita); dummy ≥32, jamás un secreto real.
      BETTER_AUTH_SECRET:
        process.env.BETTER_AUTH_SECRET ??
        "secreto-plataforma-de-prueba-para-e2e-0123456789",
      CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME ?? "ci",
      CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY ?? "ci",
      CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET ?? "ci",
    },
  },
});
