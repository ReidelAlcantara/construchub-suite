# @suite/modulo-controlobra — Control de Obra como módulo montable (F-D.4)

El módulo del inversionista extraído de `apps/control-obra` siguiendo el
patrón PROBADO de `@suite/modulo-preconsnav` (F-D.3): **las 9 vistas**
(componentes cliente puros del port Next de F-D.2), el **andamiaje de
arranque** (novedades, auto-sync, registro del SW) y las **librerías de
dominio** (motor de certificaciones, importadores XLSX, catálogo que
aprende, changelog, formato) viven aquí; `apps/control-obra` queda en
**capas finas** (páginas + layout + API + Prisma) con sus URLs
históricas intactas, y `apps/plataforma` lo monta **bajo sesión de
plataforma** en `/obra`.

## Base de montaje (`rutaInterna`)

`NEXT_PUBLIC_OBRA_BASE` (horneada por `next.config` del huésped) prefija
todos los enlaces internos y la API de sincronización:

| Huésped | Valor | Efecto |
|---|---|---|
| `apps/control-obra` | `''` | URLs históricas, `/api/sync/*` en su origen |
| `apps/plataforma` | `'/obra'` | `/obra/obras/…`, API en `/obra/api/sync/*` |

La navegación ya pasaba por UN solo hook (`useNavegacion`, F-D.2), así
que el prefijo entra en un punto sin tocar las vistas. El service worker
solo lo registra la app raíz: montado, el PWA es decisión del huésped.

## Subpath `./servidor`

El **núcleo PURO** del servidor de sincronización (la lógica LWW de
push/pull de F-B.6: orden FK, idempotencia por `op_id`, soft-delete,
purga de líneas, límites del pull — todo contra la interfaz `RepoSync`)
viaja en el paquete. Así la app raíz (autoriza por **secreto de
servicio**, F-0.1) y el shell (autoriza por **sesión de plataforma**,
F-D.4) ejecutan las MISMAS reglas sobre sus propios clientes Prisma —
cero duplicación del contrato de red.

## Estilos

`./estilos.css`: entrada Tailwind AUTÓNOMA — `@import "tailwindcss"` +
`@source "../src"` (la detección automática de fuentes NO ve packages/*
desde el huésped: sin el @source las utilidades del módulo no se
generan — regresión de F-D.3 cazada en producción durante F-D.4). Los
tokens `@theme` (paleta azul constructiva/ámbar pineada a los valores
v3 de F-B.3) y los componentes glass. Las reglas de documento
(`html`/`body`) quedan en cada app.

## Verificación de esta extracción

Paridad de la app raíz: 124/124 unitarios (los de dominio apuntan ahora
al paquete), e2e de importación 1/1 contra build de producción, lint 0
errores, build verde. Shell: e2e nuevo de /obra (guard de sesión, alta
de obra por UI, API de sync 401 sin sesión / 200 con ella).
