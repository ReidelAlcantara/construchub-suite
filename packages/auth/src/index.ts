/**
 * @suite/auth — F-C.4 del plan de fusión (ESQUELETO).
 *
 * Envoltorio de Better Auth (cliente servidor + tipos) listo para
 * F-D.1. Aún NO está cableado a ninguna app.
 *
 * Servidor (Next.js route handler en F-D.1):
 * ```ts
 * import { prismaAdapter } from "better-auth/adapters/prisma";
 * import { crearServidorAuth } from "@suite/auth";
 *
 * const auth = crearServidorAuth({
 *   datos: prismaAdapter(prisma, { provider: "postgres" }), // Neon
 *   secreto: process.env.AUTH_SECRET!,                     // ≥32, sin fallback
 *   urlBase: process.env.BETTER_AUTH_URL,
 * });
 * // app/api/auth/[...all]/route.ts → toNextJsHandler(auth.handler)
 * ```
 *
 * Cliente (SPA o componentes cliente):
 * ```ts
 * import { crearClienteAuth } from "@suite/auth";
 * export const authCliente = crearClienteAuth("https://…");
 * // authCliente.signIn.email({ email, password }) …
 * ```
 *
 * Tipos compartidos: `UsuarioPlataforma`, `SesionPlataforma`.
 *
 * Decisiones que el envoltorio FIJA (ver servidor.ts para el porqué):
 * correo+contraseña, sesión de 7 días, campos `rol`/`activo`, secreto
 * obligatorio ≥32 sin fallback, cookie prefijo `plataforma`. Lo que
 * F-D.1 puede EXTENDER sin tocar el paquete: `camposAdicionales` (p.
 * ej. pinHash de transición con input:false) y `plugins` (2FA).
 */
export {
  crearServidorAuth,
  ERROR_SECRETO,
  DURACION_SESION_SEGUNDOS,
  REFRESCO_SESION_SEGUNDOS,
  PASSWORD_MINIMA,
} from "./servidor";
export type {
  OpcionesServidorAuth,
  InstanciaServidorAuth,
} from "./servidor";
export { crearClienteAuth } from "./cliente";
export type { ClienteAuth } from "./cliente";
export type {
  UsuarioPlataforma,
  SesionPlataforma,
  RolPlataforma,
} from "./tipos";
