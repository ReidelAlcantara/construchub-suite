import { defineConfig, devices } from "@playwright/test";

/**
 * E2E del shell (F-D.3): el módulo PreconsNav montado y la sesión de
 * plataforma contra el build de PRODUCCIÓN con la BD efímera de E2E.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: { baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3400" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm run build && pnpm exec next start -p 3400",
    url: "http://localhost:3400/ingresar",
    reuseExistingServer: true,
    timeout: 600_000,
    env: {
      ...process.env,
      DATABASE_URL:
        process.env.DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/plataforma_e2e",
      BETTER_AUTH_SECRET:
        process.env.BETTER_AUTH_SECRET ?? "secreto-plataforma-de-prueba-para-e2e-0123456789",
      // F-D.4: la corrida hace varios sign-in y colisiona con el 429
      // del limitador de Better Auth (hallazgo del e2e del módulo /obra);
      // solo el servidor de E2E — producción conserva el límite.
      E2E_AUTH_RATE_LIMIT_OFF: "1",
    },
  },
});
