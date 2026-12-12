# @suite/auth

Esqueleto de autenticación compartida — F-C.4 del plan de fusión.
Envoltorio de **Better Auth** (cliente servidor + tipos) listo para
F-D.1, aún **no cableado a ninguna app**.

## Qué FIJA el envoltorio (y por qué)

| Decisión | Valor | Por qué |
|---|---|---|
| Credencial | correo + contraseña | F-D.1: ConstrucHub migra de PIN+JWT; el PIN de transición entra por `camposAdicionales`, no aquí |
| Sesión | 7 días (refresco diario) | Paridad con el JWT actual de ConstrucHub: la migración no cambia lo que el usuario percibe |
| Campos de usuario | `rol` (alta: ADMIN/USUARIO) y `activo` (solo servidor) | La identidad de plataforma de F-D.1; `activo` para el cierre suave de cuentas |
| Secreto | obligatorio ≥32 caracteres, **sin fallback** | La regla de `JWT_SECRET` de ConstrucHub: sin secreto no arranca |
| Cookie | prefijo `plataforma.` | Los dominios legacy conviven en la transición de F-D.3; sin colisión con sesiones viejas |

## Qué puede EXTENDER F-D.1 sin tocar el paquete

- `camposAdicionales` — p. ej. `pinHash: { type: "string", input: false }`
  (la credencial de transición, solo escrita por el servidor).
- `plugins` — 2FA (`twoFactor`) opcional, organizaciones…
- `origenesDeConfianza` — el conmutador de módulos de F-D.3.

## Uso

Servidor (lo que F-D.1 cablea en el route handler de Next.js):

```ts
import { prismaAdapter } from "better-auth/adapters/prisma";
import { crearServidorAuth } from "@suite/auth";

export const auth = crearServidorAuth({
  datos: prismaAdapter(prisma, { provider: "postgres" }), // Neon
  secreto: process.env.AUTH_SECRET!,   // ≥32, sin fallback
  urlBase: process.env.BETTER_AUTH_URL,
});

// app/api/auth/[...all]/route.ts
// export const { GET, POST } = toNextJsHandler(auth.handler);
```

Cliente (SPA o componentes cliente — sabor vainilla, sin framework):

```ts
import { crearClienteAuth } from "@suite/auth";
export const authCliente = crearClienteAuth("https://…");

await authCliente.signIn.email({ email, password });
const sesion = await authCliente.getSession();
```

Tipos compartidos:

```ts
import type { UsuarioPlataforma, SesionPlataforma } from "@suite/auth";
// UsuarioPlataforma.rol, .activo — inferidos del envoltorio ($Infer)
```

## Tests

14 pruebas **sin mocks**: la instancia se crea con el adaptador de
memoria de Better Auth (las mismas tablas `user/session/account/
verification` de F-D.1) y se ejercitan los flujos completos — alta con
rol, duplicados (`USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL`), contraseña
corta (`PASSWORD_TOO_SHORT`), login correcto/equivocado (mensaje
genérico: no revela si falló el correo o la contraseña), sesión por
HTTP con la cookie real del `set-cookie` (7 días), cierre que revoca,
y el contrato del envoltorio (secreto sin fallback, extensibilidad).

Detalle aprendido del probe: el `token` que devuelven los métodos
`.api` lleva firma — NO es el valor crudo de la cookie; para peticiones
autenticadas en servidor se lee el `set-cookie` del handler.
