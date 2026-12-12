// ===================================================================
// VITEST — Control de Obra (F-D.2: el config de Vite se jubiló)
// ===================================================================
// La suite no cambia: specs en tests/**, alias @ → src, entorno node.
import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
});
