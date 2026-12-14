# @suite/modulo-construchub — ConstrucHub como módulo montable (F-D.5(b))

La capa de presentación completa de la app de gestión extraída de
`apps/construchub` siguiendo el patrón PROBADO de
`@suite/modulo-preconsnav` (F-D.3) y `@suite/modulo-controlobra` (F-D.4):
**145 archivos de presentación** (componentes de negocio por módulo —
obras, expedientes, almacén, informes, admin… —, viewmodels con
react-query, contexts y proveedores), las **48 primitivas UI** (shadcn
sobre Radix), el **dominio puro** (cronograma CPM, expediente,
importación inteligente, finanzas), las **librerías de cliente**
(api-fetch tipado, formato, export-excel, offline-store, subida directa
a Cloudinary, miniaturas) y el **contrato de tipos DTO** viven aquí;
`apps/construchub` queda en **capas finas** (las 103 rutas API, el
esquema Prisma con `@@schema`, la infraestructura de auth y el
middleware) con sus URLs históricas intactas. El montaje en el shell
bajo `/gestion` con las 103 rutas API y el cron es **F-D.5(c)**.

## Base de montaje (`rutaInterna`)

`NEXT_PUBLIC_GESTION_BASE` (horneada por `next.config` del huésped)
prefija toda llamada del módulo a la API y su navegación:

| Huésged | Valor | Efecto |
|---|---|---|
| `apps/construchub` | `''` | URLs históricas, `/api/*` en su origen |
| `apps/plataforma` (F-D.5(c)) | `'/gestion'` | `/gestion/api/*` bajo sesión de plataforma |

La app de gestión navega SIN `next/link` en su capa de presentación
(los viewmodels son la única frontera de red: 76 llamadas
`fetch`/`apiFetch` prefijadas en la extracción) — el prefijo entró por
`rutaInterna` en cada llamada y en el interceptor de sesión (los
endpoints excluidos se comparan contra la ruta CON base, así el 401
sigue funcionando montado).

## Subpaths

| Subpath | Contenido |
|---|---|
| `.` | `rutaInterna`, `BASE_RUTAS` y los proveedores globales (`QueryProvider`, `MotionProvider`) |
| `./presentation/*` | componentes de negocio, viewmodels, contexts, hooks de presentación |
| `./components/*` | primitivas UI (shadcn/Radix) |
| `./domain/*` | dominio puro + interfaces de repositorios (`./domain/repositories`) |
| `./hooks/*` | hooks de app |
| `./lib/*` | api-fetch, formato, export-excel, offline-store, subida-directa, miniaturas, utils |
| `./tipos/*` | DTOs del contrato cliente↔API (`areas-ejecucion`, `cartas-limites`) |
| `./estilos.css` | entrada Tailwind AUTÓNOMA del módulo |

## Estilos

`./estilos.css`: entrada Tailwind v4 AUTÓNOMA — `@import "tailwindcss"`
+ `@source "../src"` (la detección automática de fuentes NO ve
packages/* desde el huésped — la lección de F-D.3/F-D.4 ya aprendida) —
con el sistema de diseño COMPLETO de la app de gestión: tokens
claro/oscuro (OKLCH), primitivos de marca, utilidades glass/neón,
scrollbars, gramática de movimiento y estados de formulario. Las reglas
de documento (html/body) viven en cada huésped. El huésped lo importa
por JS en su layout: `import "@suite/modulo-construchub/estilos.css"`.

## Qué NO viaja en el paquete

Las 103 rutas API (route handlers con Prisma sobre los esquemas
consolidados de F-D.5(a)), el middleware de perímetro (SEC-10), la
infraestructura (auth pila dual de F-D.1, contenedor DI, Cloudinary de
servidor), `lib/db.ts` y las libs de servidor (validación zod, logger,
alertas). Cada despliegue que hospeda el módulo sirve SU API bajo su
base — la app raíz hoy; el shell en F-D.5(c).

## Pruebas

Las pruebas del módulo viven en la app que lo hospeda
(`apps/construchub/tests`, 72/72) — el mismo criterio que F-D.4 aplicó
a Control de Obra.
