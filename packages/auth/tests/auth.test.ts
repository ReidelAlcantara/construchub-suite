/**
 * Flujos REALES del esqueleto de autenticación — F-C.4.
 *
 * Sin mocks: la instancia se crea con el adaptador de memoria de
 * Better Auth (las mismas tablas user/session/account/verification que
 * F-D.1 montará en Prisma/Neon) y aquí se ejercitan las operaciones
 * completas: alta con campo de plataforma, duplicados, contraseñas,
 * login, sesión por HTTP con la cookie REAL del set-cookie (el token
 * de .api lleva firma — no es el valor crudo de la cookie), y cierre
 * que revoca. Las decisiones del envoltorio (secreto sin fallback,
 * sesión de 7 días, prefijo de cookie) se verifican como contrato.
 */
import { describe, it, expect } from "vitest";
import { memoryAdapter } from "better-auth/adapters/memory";
import {
  crearServidorAuth,
  ERROR_SECRETO,
  DURACION_SESION_SEGUNDOS,
} from "../src/servidor";
import type { UsuarioPlataforma } from "../src/tipos";

// Invariante de COMPILACIÓN: el usuario de plataforma lleva el campo
// rol de la suite (inferido del envoltorio). Si `$Infer` dejara de
// propagar los campos adicionales, tsc rompe aquí.
const _rolDePlataforma: UsuarioPlataforma["rol"] = "USUARIO";

const SECRETO = "secreto-de-prueba-para-el-esqueleto-0123456789ABCDEF";

/** Instancia fresca con base de memoria limpia por test. */
function crear() {
  return crearServidorAuth({
    datos: memoryAdapter({
      user: [],
      session: [],
      account: [],
      verification: [],
    }),
    secreto: SECRETO,
    urlBase: "http://plataforma.test",
  });
}

/** POST al handler HTTP (el contrato que F-D.1 cablea en Next.js). */
async function post(
  auth: ReturnType<typeof crear>,
  ruta: string,
  cuerpo: unknown,
  cabeceras: Record<string, string> = {},
) {
  return auth.handler(
    new Request(`http://plataforma.test/api/auth/${ruta}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...cabeceras },
      body: JSON.stringify(cuerpo),
    }),
  );
}

/** Extrae la cookie completa (nombre=valor; …) del set-cookie. */
function cookieDe(res: Response): string {
  const galletas = res.headers.getSetCookie();
  const completa = galletas.find((g) => g.startsWith("plataforma.session_token="));
  if (!completa) throw new Error(`sin cookie de sesión: ${galletas.join(" | ")}`);
  return completa.split(";")[0];
}

describe("contrato del envoltorio", () => {
  it("sin secreto NO arranca (regla JWT de ConstrucHub, sin fallback)", () => {
    expect(() => crearServidorAuth({ datos: memoryAdapter({}), secreto: "" })).toThrow(
      ERROR_SECRETO,
    );
  });

  it("secreto corto (<32) NO arranca", () => {
    expect(() =>
      crearServidorAuth({
        datos: memoryAdapter({}),
        secreto: "secreto-corto-de-16ch",
      }),
    ).toThrow(ERROR_SECRETO);
  });

  it("la instancia expone handler (Next.js) y api (server-side)", () => {
    const auth = crear();
    expect(typeof auth.handler).toBe("function");
    expect(typeof auth.api.signUpEmail).toBe("function");
    expect(typeof auth.api.signInEmail).toBe("function");
    expect(typeof auth.api.getSession).toBe("function");
  });

  it("camposAdicionales de F-D.1 (pinHash solo-servidor) se funden sin romper el alta", async () => {
    const auth = crearServidorAuth({
      datos: memoryAdapter({ user: [], session: [], account: [], verification: [] }),
      secreto: SECRETO,
      camposAdicionales: {
        pinHash: { type: "string", required: false, input: false },
      },
    });
    const alta = await auth.api.signUpEmail({
      body: { email: "legado@ejemplo.cu", password: "clavelarga123", name: "Legado" },
    });
    expect(alta.user.email).toBe("legado@ejemplo.cu");
  });
});

describe("alta y credenciales (correo+contraseña)", () => {
  it("el alta devuelve usuario con el rol de plataforma (campo adicional)", async () => {
    const auth = crear();
    const alta = await auth.api.signUpEmail({
      body: {
        email: "obrera@ejemplo.cu",
        password: "clavelarga123",
        name: "Obrera",
        rol: "ADMIN",
      },
    });
    expect(alta.user.email).toBe("obrera@ejemplo.cu");
    expect(alta.user.name).toBe("Obrera");
    expect(alta.user.rol).toBe("ADMIN");
    expect(alta.token).toBeTruthy();
  });

  it("el rol por defecto es USUARIO (el alta no lo exige)", async () => {
    const auth = crear();
    const alta = await auth.api.signUpEmail({
      body: { email: "sinrol@ejemplo.cu", password: "clavelarga123", name: "Sin Rol" },
    });
    expect(alta.user.rol).toBe("USUARIO");
  });

  it("email duplicado se rechaza con código explícito", async () => {
    const auth = crear();
    await auth.api.signUpEmail({
      body: { email: "dup@ejemplo.cu", password: "clavelarga123", name: "Uno" },
    });
    try {
      await auth.api.signUpEmail({
        body: { email: "dup@ejemplo.cu", password: "clavelarga123", name: "Dos" },
      });
      expect.unreachable("el duplicado debió rechazarse");
    } catch (e) {
      expect((e as { body?: { code?: string } }).body?.code).toBe(
        "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
      );
    }
  });

  it("contraseña corta se rechaza (mínimo 8 de plataforma)", async () => {
    const auth = crear();
    try {
      await auth.api.signUpEmail({
        body: { email: "corta@ejemplo.cu", password: "corta", name: "Corta" },
      });
      expect.unreachable("la contraseña corta debió rechazarse");
    } catch (e) {
      expect((e as { body?: { code?: string } }).body?.code).toBe("PASSWORD_TOO_SHORT");
    }
  });
});

describe("login", () => {
  it("credenciales correctas devuelven token y usuario", async () => {
    const auth = crear();
    await auth.api.signUpEmail({
      body: { email: "obrera@ejemplo.cu", password: "clavelarga123", name: "Obrera" },
    });
    const login = await auth.api.signInEmail({
      body: { email: "obrera@ejemplo.cu", password: "clavelarga123" },
    });
    expect(login.token).toBeTruthy();
    expect(login.user.email).toBe("obrera@ejemplo.cu");
  });

  it("credenciales equivocadas NO revelan si falló el correo o la contraseña", async () => {
    const auth = crear();
    await auth.api.signUpEmail({
      body: { email: "obrera@ejemplo.cu", password: "clavelarga123", name: "Obrera" },
    });
    const casos = [
      { email: "obrera@ejemplo.cu", password: "otra-clave-larga" }, // mala contraseña
      { email: "nadie@ejemplo.cu", password: "clavelarga123" }, // correo inexistente
    ];
    for (const cuerpo of casos) {
      try {
        await auth.api.signInEmail({ body: cuerpo });
        expect.unreachable("el login debió fallar");
      } catch (e) {
        expect((e as { body?: { code?: string } }).body?.code).toBe(
          "INVALID_EMAIL_OR_PASSWORD",
        );
      }
    }
  });
});

describe("sesión por HTTP (el contrato que F-D.1 cablea)", () => {
  it("alta por handler setea la cookie plataforma.session_token", async () => {
    const auth = crear();
    const res = await post(auth, "sign-up/email", {
      email: "tecnico@ejemplo.cu",
      password: "clave-tecnico-8",
      name: "Técnico",
    });
    expect(res.status).toBe(200);
    expect(cookieDe(res)).toMatch(/^plataforma\.session_token=/);
  });

  it("get-session con la cookie devuelve usuario y sesión de 7 días", async () => {
    const auth = crear();
    const alta = await post(auth, "sign-up/email", {
      email: "tecnico@ejemplo.cu",
      password: "clave-tecnico-8",
      name: "Técnico",
    });
    const cookie = cookieDe(alta);
    const res = await auth.handler(
      new Request("http://plataforma.test/api/auth/get-session", {
        headers: { cookie },
      }),
    );
    expect(res.status).toBe(200);
    const cuerpo = (await res.json()) as {
      user?: { email?: string };
      session?: { expiresAt?: string };
    };
    expect(cuerpo.user?.email).toBe("tecnico@ejemplo.cu");
    // 7 días: la duración que hoy percibe el usuario de ConstrucHub
    // (expiresAt viene como ISO; tolerancia de 1 min de ejecución)
    const expira = new Date(cuerpo.session?.expiresAt ?? 0).getTime();
    const sieteDias = Date.now() + DURACION_SESION_SEGUNDOS * 1000;
    expect(Math.abs(expira - sieteDias)).toBeLessThan(60_000);
  });

  it("sin cookie no hay sesión", async () => {
    const auth = crear();
    const res = await auth.handler(
      new Request("http://plataforma.test/api/auth/get-session"),
    );
    const cuerpo = await res.json();
    expect(cuerpo).toBeNull();
  });

  it("signOut revoca: la cookie muerta ya no abre sesión", async () => {
    const auth = crear();
    const alta = await post(auth, "sign-up/email", {
      email: "tecnico@ejemplo.cu",
      password: "clave-tecnico-8",
      name: "Técnico",
    });
    const cookie = cookieDe(alta);
    const cierre = await post(auth, "sign-out", {}, { cookie });
    expect(cierre.status).toBe(200);
    const res = await auth.handler(
      new Request("http://plataforma.test/api/auth/get-session", {
        headers: { cookie },
      }),
    );
    expect(await res.json()).toBeNull();
  });
});
