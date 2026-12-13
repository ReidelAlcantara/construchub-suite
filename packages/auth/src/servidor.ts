/**
 * Servidor de autenticación de la plataforma — F-C.4.
 *
 * Envoltorio de Better Auth que fija las DECISIONES de la suite para
 * que las tres apps compartan una sola identidad (F-D.1):
 *
 *   · correo + contraseña como credencial de plataforma (ConstrucHub
 *     migra desde PIN+JWT; el PIN de transición entra por
 *     `camposAdicionales` en F-D.1, no aquí)
 *   · sesión de 7 días — la misma duración que el JWT actual de
 *     ConstrucHub, para que la migración no cambie lo que el usuario
 *     percibe
 *   · campos de usuario de plataforma: `rol` (dado de alta en el
 *     formulario) y `activo` (solo servidor, para el cierre suave de
 *     cuentas); extensibles sin tocar el paquete
 *   · secreto OBLIGATORIO de ≥32 caracteres, sin fallback — la misma
 *     regla que JWT_SECRET de ConstrucHub: sin secreto no arranca
 *   · cookie con prefijo `plataforma` (los tres dominios legacy van a
 *     convivir en la transición de F-D.3; el prefijo propio evita
 *     colisiones con cualquier sesión vieja)
 *
 * NO está cableado a ninguna app (eso es F-D.1). El adaptador de datos
 * lo aporta quien llama: `prismaAdapter(prisma, { provider: "postgres" })`
 * sobre Neon en F-D.1, `memoryAdapter(...)` en los tests.
 */
import { betterAuth, type BetterAuthOptions } from "better-auth";

/** La sesión dura 7 días (paridad con el JWT de ConstrucHub hoy). */
export const DURACION_SESION_SEGUNDOS = 60 * 60 * 24 * 7;
/** Se refresca la cookie de sesión una vez al día. */
export const REFRESCO_SESION_SEGUNDOS = 60 * 60 * 24;
/** Contraseña mínima de plataforma (Better Auth exige 8 por defecto). */
export const PASSWORD_MINIMA = 8;
/** Ruta base por defecto del handler de Better Auth. */
export const RUTA_BASE_DEFECTO = "/api/auth";

export interface OpcionesServidorAuth {
  /** Adaptador de datos de Better Auth ya resuelto:
   * `prismaAdapter(prisma, { provider: "postgres" })` en F-D.1
   * (Neon), `memoryAdapter({ user: [], session: [], account: [],
   * verification: [] })` en pruebas. */
  datos: BetterAuthOptions["database"];
  /** Secreto de firma. Obligatorio, ≥32 caracteres, SIN fallback. */
  secreto: string;
  /** URL pública donde vive el handler (producción/Vercel). Sin ella
   * Better Auth deriva el origen de cada petición y los redirects son
   * frágiles — F-D.1 la pasa siempre. */
  urlBase?: string;
  /** Orígenes de confianza adicionales (el conmutador de módulos de
   * F-D.3 vive en otro dominio durante la transición). */
  origenesDeConfianza?: string[];
  /** Campos de usuario extra para F-D.1 (p. ej. pinHash de transición,
   * con `input: false` — solo servidor). Se funden con los de
   * plataforma. */
  camposAdicionales?: NonNullable<
    NonNullable<BetterAuthOptions["user"]>["additionalFields"]
  >;
  /** Plugins de Better Auth (F-D.1: twoFactor opcional…). */
  plugins?: BetterAuthOptions["plugins"];
  /** Ruta base donde vive el handler (`basePath` de Better Auth). Por
   * defecto `/api/auth`; F-D.1 la publica en `/api/auth-plataforma` para
   * no colisionar con el login legacy por PIN (`/api/auth/*`) durante
   * la transición de F-D.3. */
  rutaBase?: string;
  /** Límitador de peticiones de Better Auth (protección de fuerza
   * bruta). Por defecto SE DEJA EL DE LA LIBRERÍA (global + el más
   * estrecho de sign-in/email: ~3 intentos por ventana por IP).
   * `false` lo APAGA — solo para servidores de prueba (E2E de
   * Playwright, que hace varios sign-in por corrida y colisiona con
   * el 429; hallazgo de F-D.4 en el primer e2e del módulo montado).
   * Producción NUNCA lo apaga. */
  limitador?: false | { window?: number; max?: number };
}

/** Mensaje de la regla de secreto (regla heredada de JWT_SECRET). */
export const ERROR_SECRETO =
  "El secreto de la plataforma es obligatorio y de al menos 32 caracteres " +
  "(no hay fallback): genera uno con `openssl rand -base64 32`";

/**
 * Crea la instancia de servidor de Better Auth con las decisiones de
 * plataforma de la suite. El resultado expone `.handler` (para el route
 * handler de Next.js: `export const { GET, POST } = toNextJsHandler(
 * auth.handler)` en F-D.1) y `.api` (para llamar server-side sin HTTP).
 */
export function crearServidorAuth(opciones: OpcionesServidorAuth) {
  if (!opciones.secreto || opciones.secreto.length < 32) {
    throw new Error(ERROR_SECRETO);
  }

  return betterAuth({
    database: opciones.datos,
    secret: opciones.secreto,
    baseURL: opciones.urlBase,
    trustedOrigins: opciones.origenesDeConfianza,
    plugins: opciones.plugins,
    // F-D.1: el namespace del handler bajo el que la app lo publica
    // (la cookie viaja igual; solo cambia el prefijo de los endpoints).
    basePath: opciones.rutaBase ?? RUTA_BASE_DEFECTO,
    // F-D.4: el límitador de la librería por defecto (producción);
    // `false` solo para servidores de E2E (ver OpcionesServidorAuth).
    rateLimit:
      opciones.limitador === false
        ? { enabled: false }
        : opciones.limitador
          ? {
              enabled: true,
              ...(opciones.limitador.window ? { window: opciones.limitador.window } : {}),
              ...(opciones.limitador.max ? { max: opciones.limitador.max } : {}),
            }
          : undefined,
    // La credencial de plataforma: correo + contraseña (F-D.1).
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MINIMA,
    },
    // La forma de usuario de la suite. `rol` entra por el alta (el
    // administrador de plataforma asigna); `activo` es solo servidor
    // (cierre suave de cuentas en la migración de F-D.1).
    user: {
      additionalFields: {
        rol: {
          type: "string",
          required: false,
          input: true,
          defaultValue: "USUARIO",
        },
        activo: {
          type: "boolean",
          required: false,
          input: false,
          defaultValue: true,
        },
        ...opciones.camposAdicionales,
      },
    },
    // 7 días de sesión (paridad con el JWT actual) con refresco diario.
    session: {
      expiresIn: DURACION_SESION_SEGUNDOS,
      updateAge: REFRESCO_SESION_SEGUNDOS,
    },
    advanced: {
      cookiePrefix: "plataforma",
    },
  });
}

/** La instancia de servidor tal como la produce el envoltorio. */
export type InstanciaServidorAuth = ReturnType<typeof crearServidorAuth>;
