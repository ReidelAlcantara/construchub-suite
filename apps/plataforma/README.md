# Plataforma (shell de la suite)

**F-D.3 del plan de fusión.** El shell unificado de ConstruHub Suite: una sesión
de plataforma (Better Auth — la identidad de F-D.1) y el conmutador de módulos.
Primer módulo montado: **PreconsNav (público) bajo `/precons`**.

## Rutas

| Ruta | Qué es |
|---|---|
| `/` | Portada: con sesión → `/panel`; sin sesión → `/precons` |
| `/ingresar` | Acceso con correo+contraseña (sin registro público, por diseño) |
| `/panel` | Conmutador: PreconsNav (montado), Control de Obra y ConstrucHub (sus despliegues durante la transición de F-D.4/F-D.5) |
| `/precons/*` | El módulo PreconsNav montado desde `@suite/modulo-preconsnav` |
| `/api/auth/*` | Better Auth (fail-closed 503 sin `BETTER_AUTH_SECRET`) |

## Arquitectura de la transición

- **Identidad**: las tablas `plataforma_*` son LAS MISMAS de F-D.1 (base de
  ConstrucHub vía `DATABASE_URL`); un usuario dado de alta desde ConstrucHub
  entra aquí con el mismo correo/contraseña. La cookie `plataforma.*` es la
  misma familia que lee ConstrucHub.
- **Módulo PreconsNav**: componentes de `@suite/modulo-preconsnav` con
  `NEXT_PUBLIC_PRECONS_BASE=/precons` (rutas internas prefijadas) y la API de
  sync proxyada al despliegue de preconsnav (`rewrites`) — los datos viven en
  su base hasta F-D.6.
- **Producción siempre viva**: despliegue PARALELO; las tres apps siguen en
  sus dominios hasta F-D.7.

## Desarrollo

```
pnpm dev              # puerto 3400
pnpm build            # prisma generate + next build
pnpm e2e:setup        # migrate deploy + seed (BD efímera)
pnpm e2e              # Playwright (shell: módulo montado + sesión + panel)
```
