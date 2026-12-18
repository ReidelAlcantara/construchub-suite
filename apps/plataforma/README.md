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

## Migraciones — el dueño único del esquema consolidado

**Sesión 35 (hallazgo 3 del informe de integraciones).** Esta carpeta
(`apps/plataforma/prisma/migrations`) es el DUEÑO ÚNICO del esquema de la base
consolidada de Neon: contiene el histórico completo (las nueve migraciones
históricas de gestión + el baseline del módulo del inversionista + las vistas
puente de la topología). El build de **producción** del shell ejecuta
`npx prisma migrate deploy` (guardado por `VERCEL_ENV=production` en
`vercel.json`: los despliegues de preview nunca migran — la causa raíz del
accidente de fd12, donde un deploy de preview aplicó una migración a
producción con la misma `DATABASE_URL`). El despliegue legacy
(`construc-hub`) ya no migra: compila y redirige.

- **Nueva migración** → nace en ESTA carpeta. `pnpm --filter
  plataforma-construchub db:generate` regenera los clientes.
- **Columna nueva en una tabla puenteada** (las que public puentea sobre
  auth/controlobra/construchub) → la migración termina llamando
  `SELECT public.refrescar_vistas_puente();` (el contrato de la sesión 34).
- **Producción** → verificar en el log del deploy del shell
  (`construchub-plataforma`) las líneas `Applying migration` / `No pending
  migrations`; la base es la misma `DATABASE_URL` de siempre.
- **Bases nuevas (E2E, desarrollo)** → el replay produce la MISMA topología
  que producción: esquemas físicos + 13 vistas puente (la migración
  `20261218120000_vistas_puente_topologia`); ensayado contra una copia de
  producción (rama de ensayo de Neon) y contra postgres efímero local.

## Desarrollo

```
pnpm dev              # puerto 3400
pnpm build            # prisma generate + next build
pnpm e2e:setup        # migrate deploy + seed (BD efímera)
pnpm e2e              # Playwright (shell: módulo montado + sesión + panel)
```
