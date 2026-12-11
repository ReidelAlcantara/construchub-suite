import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

// Vitest de construchub — F-B.8 (primera generación de tests de la app).
// Mismo patrón que preconsnav/control-obra: specs en tests/**, alias @ → src.
// JWT_SECRET: infrastructure/auth exige ≥32 caracteres al importar; los
// tests reciben uno solo para el entorno de prueba (vitest.config.test.env).
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    env: {
      JWT_SECRET: "secreto-de-prueba-de-la-suite-0123456789ABCDEF",
    },
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
});
