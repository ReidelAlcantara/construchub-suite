/**
 * Cliente de autenticación — F-C.4.
 *
 * Envoltorio de `createAuthClient` de Better Auth (sabor vainilla, sin
 * framework): sirve igual en componentes cliente de Next.js que en el
 * SPA de control-obra, y no arrastra react como dependencia. Quien
 * quiera hooks (`useSession`) usa `better-auth/react` desde su propia
 * app — el cliente comparte el mismo baseURL.
 *
 * NO está cableado a ninguna app (F-D.1/F-D.2 lo consumen).
 */
import { createAuthClient } from "better-auth/client";

/**
 * Crea el cliente de plataforma apuntando al handler del servidor.
 *
 * @param urlBase URL donde vive el handler (p. ej. "https://plataforma…"
 *   en producción). Sin ella usa BETTER_AUTH_URL del entorno — la
 *   convención de Vercel para Better Auth.
 */
export function crearClienteAuth(urlBase?: string) {
  return createAuthClient({
    baseURL: urlBase,
  });
}

/** El cliente tal como lo produce el envoltorio. */
export type ClienteAuth = ReturnType<typeof crearClienteAuth>;
