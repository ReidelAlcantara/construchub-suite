#!/usr/bin/env node
/**
 * Build estático para la app de escritorio (Tauri, F3).
 *
 * Ejecuta `next build` con NEXT_OUTPUT=export (ver next.config.mjs), que
 * produce el sitio estático completo en `out/` — el frontendDist que empaqueta
 * Tauri. Multiplataforma (Linux/Windows): fija la variable de entorno sin
 * depender de la sintaxis del shell del sistema.
 *
 * Nota: durante el build se renombra src/app/api → src/app/_api (carpeta
 * "privada" que Next ignora) porque las API routes de sincronización
 * pertenecen al build web (Vercel): el escritorio es un paquete estático y su
 * sincronización consulta la web de producción (ver src/lib/sync.ts). La
 * carpeta se restaura siempre, aun si el build falla.
 */
import { spawnSync } from "node:child_process";
import { existsSync, renameSync } from "node:fs";
import { join } from "node:path";

const RUTA_API = join(process.cwd(), "src", "app", "api");
const RUTA_PRIVADA = join(process.cwd(), "src", "app", "_api");
let escondidaPorMi = false;

try {
  if (existsSync(RUTA_API)) {
    renameSync(RUTA_API, RUTA_PRIVADA);
    escondidaPorMi = true;
  }
  const resultado = spawnSync("npx", ["next", "build"], {
    stdio: "inherit",
    env: { ...process.env, NEXT_OUTPUT: "export" },
    shell: process.platform === "win32",
  });
  process.exitCode = resultado.status ?? 1;
} finally {
  // Restaurar SIEMPRE la carpeta de API (aunque el build haya fallado)
  if (escondidaPorMi && existsSync(RUTA_PRIVADA) && !existsSync(RUTA_API)) {
    renameSync(RUTA_PRIVADA, RUTA_API);
  }
}
