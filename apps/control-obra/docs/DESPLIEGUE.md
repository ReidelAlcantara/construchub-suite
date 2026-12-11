# 🚀 DESPLIEGUE — Vercel + Neon + GitHub Actions

## Componentes

| Componente | Detalle |
|---|---|
| Repo | `github.com/ReidelAlcantara/control-obra-cuba` (privado) |
| Hosting | Vercel (plan Hobby) — framework preset **Vite**, build `npm run build`, output `dist/` |
| API serverless | `api/sync/push.ts` y `api/sync/pull.ts` (Node runtime, deploy automático) |
| Base de datos | Neon proyecto `control-obra-cuba` (org "Inversionista", región `aws-us-west-2`) |
| CI | `.github/workflows/ci.yml` — tests + typecheck + build en cada push/PR a main |
| CD | `.github/workflows/cd-deploy.yml` — deploy a Vercel con el CLI cuando CI pasa en main |

## Variables de entorno

### Vercel (Project → Settings → Environment Variables)

| Nombre | Valor | Uso |
|---|---|---|
| `DATABASE_URL` | `postgresql://neondb_owner:…@ep-patient-boat-bf9bkkdl-pooler…/neondb?sslmode=require` | La usan `api/sync/*` (driver `@neondatabase/serverless`) |

### GitHub (Repo → Settings → Secrets and variables → Actions)

| Secret | Uso |
|---|---|
| `VERCEL_TOKEN` | Deploy desde GitHub Actions (CD) |
| `VERCEL_ORG_ID` | `team_reidelalcantara` |
| `VERCEL_PROJECT_ID` | Id del proyecto en Vercel |

## Migración del esquema Neon (F-B.6)

El esquema vive versionado en `prisma/schema.prisma` con el historial de
migraciones en `prisma/migrations/` (baseline `0_init` = el esquema que la BD
de producción ya tiene, incluidos los índices únicos parciales sobre filas
vivas y el índice de expresión de `partidas`, que solo existen en el SQL del
baseline). Cambios de esquema:

```bash
# local: crear migración versionada (edita prisma/schema.prisma primero)
pnpm db:migrate          # prisma migrate dev (genera SQL + aplica en tu BD local)
git add prisma/migrations/<nueva>  # la migración viaja en el commit

# producción: el baseline 0_init ya está aplicado (la BD nació de ese SQL);
# el primer `prisma migrate deploy` real necesita marcarlo una sola vez:
#   npx prisma migrate resolve --applied 0_init   # con DATABASE_URL de prod
# (mismo bootstrap que hizo ConstrucHub en F-B.5; pendiente hasta F-D.6,
#  la consolidación de la base, porque este build NO toca la BD)
```

`prisma db push` queda SOLO para desarrollo local experimental. Las funciones
de Vercel (`api/sync/*`) conectan por Prisma 7 (`@prisma/adapter-neon`) y
suponen las tablas ya creadas.

## Deploy manual (si no se usa CD)

```bash
npm i -g vercel
vercel login                # con el correo del propietario
vercel link                 # asocia la carpeta al proyecto
vercel env add DATABASE_URL # production (+preview)
vercel --prod
```

## Flujo CI/CD

```
push a main ──► CI (tests + typecheck + build)
                    │ verde
                    ▼
              CD: vercel deploy --prod
                    │
                    ▼
        URL de producción actualizada
```

- CI falla → no hay deploy (regla dura).
- Los commits llevan autoría del propietario (`Reidel Alcantara Castellano
  <reidelalcantarac@gmail.com>`) y coautoría del agente — Vercel Hobby lo
  requiere para desplegar vía API con autor externo.

## PWA / Escritorio Windows

1. Abrir la URL de producción en **Edge o Chrome** en Windows.
2. Icono "Instalar aplicación" en la barra de direcciones → se instala como app
   de escritorio (atajo, ventana propia, arranque offline vía Service Worker).
3. Los datos viven en IndexedDB del perfil; la sincronización con Neon ocurre
   sola cuando hay internet (badge de estado arriba a la derecha).

## Operación

- **Ver ops pendientes de sync**: badge superior; un click fuerza sincronización.
- **Neon suspendido** (free): primer request tras inactividad tarda ~500 ms más;
  la cola reintenta automáticamente.
- **Rotación de tokens** (cuando el propietario la pida): actualizar
  `VERCEL_TOKEN` en GitHub Secrets y el token de Neon en Vercel env; nada más.

## Rollback

Vercel mantiene deployments inmutables: Dashboard → Deployments → … →
**Promote to Production** sobre el anterior correcto. El esquema Neon es
aditivo (upserts); para cambios destructivos, exportar antes.
