# Control de Obra Cuba 🏗️

**App offline-first de control de obra y certificaciones PRECONS III para el inversionista (Cuba).**

El inversionista registra sus obras, importa el presupuesto de contrato y los
suplementos que presenta el constructor (Excel PRECONS III), y va importando
certificaciones. La app descuenta automáticamente los saldos y alerta cuando el
constructor excede los volúmenes contratados: *“en esta certificación se pasan
N actividades, que representan X CUP”*.

## Características

- 📥 **Importadores inteligentes** de Excel PRECONS III: detectan columnas por
  fuzzy matching (sin posiciones fijas), múltiples listados por archivo,
  renglones certificables vs suministros anidados, y validan contra los totales
  del propio archivo (±2%).
- 🧮 **Descuento automático** de certificaciones con cantidades acumuladas
  (semántica PRECONS) y techo por código RC (contrato + suplementos sumados).
- ⚠️ **Detección de excesos** por actividad y en valor (CUP), con snapshot
  congelado por certificación y listado de actividades no presupuestadas.
- 📴 **Offline-first**: todo funciona sin internet (IndexedDB/Dexie); la cola
  de sincronización empuja/tira de Neon cuando hay red.
- 🏢 **Multi-obra**: separación completa por obra, filtro por constructor,
  búsqueda, KPIs por obra y globales.
- ✨ **UI glass ultramoderna** (React 19 + Tailwind, design system propio),
  splash de bienvenida, wizard de importación en 3 pasos.
- 📱 **PWA instalable** en Windows (Edge/Chrome), Android e iOS.

## Stack

React 19 · TypeScript · Next.js 16 (App Router, port F-D.2) · Tailwind CSS 4 · Dexie 4 (IndexedDB) ·
SheetJS · Vercel (serverless) · Neon Postgres · **Prisma 7** con
`@prisma/adapter-neon` (F-B.6) · Vitest · GitHub Actions.

## Desarrollo

```bash
pnpm install        # instala y genera el cliente Prisma (postinstall)
pnpm dev            # http://localhost:5173
pnpm test           # 130 tests (dominio + Excel PRECONS III reales + paridad del sync)
pnpm typecheck      # prisma generate + tsc
pnpm build          # prisma generate && next build
pnpm db:migrate     # prisma migrate dev (migraciones versionadas; el build NO toca la BD)
```

## Variables de entorno

| Variable | Uso | Ejemplo |
|---|---|---|
| `DATABASE_URL` | Neon PostgreSQL (servidor) | `postgresql://…neon.tech/neondb` |
| `VITE_API_BASE` | Base de la API para el cliente (vacía = mismo origen) | — |
| `SYNC_SERVICE_SECRET` | Secreto del servicio `/api/sync/*` (servidor, **F-0.1**) | `openssl rand -hex 32` |
| `VITE_SYNC_SECRET` | Misma clave, horneada en el cliente en build (next.config env) | ídem |

> **Seguridad (F-0.1):** los endpoints de sincronización rechazan sin la
> cabecera `x-sync-secret` correcta (401) y quedan inhabilitados (503) si
> `SYNC_SERVICE_SECRET` no está configurada en Vercel. Mitigación mínima
> hasta la sesión de plataforma (F-D.1 del plan de fusión).

## Documentación

- [`AGENTS.md`](AGENTS.md) — directrices del repo y reglas de dominio.
- [`docs/BIBLIA-DE-DESARROLLO.md`](docs/BIBLIA-DE-DESARROLLO.md) — registro del proceso.
- [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) — decisiones técnicas.
- [`docs/IMPORTADORES.md`](docs/IMPORTADORES.md) — formato PRECONS III y matching.
- [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md) — Vercel + Neon + CI/CD.

## Autoría

- **Autor**: Reidel Alcantara Castellano
- **Coautor**: ZCode (agente IA)

> Uso privado del inversionista. Código confidencial.
