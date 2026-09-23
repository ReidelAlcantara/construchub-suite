# Guía de despliegue — rama `fix/security-hardening-v2`

> Endurecimiento de seguridad + corrección de bugs críticos de ConstrucHub.
> Rama: **`fix/security-hardening-v2`** (producción intacta hasta que TÚ decidas).

## Qué corrige esta rama

### Seguridad (hallazgos de la auditoría v2)

| Código | Severidad | Corrección |
|---|---|---|
| SEC-01 | 🔴 CRÍTICO | Rate-limit persistente del login: 5 fallos/15 min por usuario, 20/15 min por IP → HTTP 429. Tabla nueva `IntentoLogin` |
| SEC-02 | 🟠 ALTO | `validarPertenenciaEjercicio` en ~25 rutas `[id]` que faltaban (objetos, áreas, cartas, fotos, facturas, ofertas, materiales, precons3, configuración, adjuntos, inventario) + nuevos helpers para recursos hijos y adjuntos polimórficos |
| SEC-03 | 🟠 ALTO | `requerirEjercicioAbierto` en TODAS las escrituras restantes (~18 rutas): ejercicios cerrados quedan realmente congelados |
| SEC-04 | 🟠 ALTO | `xlsx` 0.18.5 (npm, congelado) → **SheetJS oficial 0.20.3** (CVE-2023-30533, CVE-2024-22363) + límite 5 MB y whitelist .xlsx/.xls en ambas importaciones |
| SEC-05 | 🟠 ALTO | Revocación real de sesiones: JWT con `jti` + tabla `Sesion`; logout, cambio de rol/estado/PIN y baja de usuario las revocan; rol y estado se re-verifican en CADA petición |
| SEC-06 | 🟠 ALTO | DELETE de temporales restringido a `construchub/temporales` + verificación de que el asset no está commiteado |
| SEC-09 | 🟡 MEDIO | Cambiar el PIN de otro usuario exige confirmar con el PIN del solicitante |
| SEC-11/BUG-03 | 🟡 MEDIO | Notificaciones globales se marcan leídas POR USUARIO (tabla nueva `NotificacionLeida`); ya nadie silencia las alertas del equipo |
| SEC-12 | 🟡 MEDIO | Reabrir ejercicio cerrado → solo DUEÑO |
| SEC-14 | 🟡 MEDIO | HSTS + CSP real + Permissions-Policy; eliminado images.unsplash.com |
| SEC-16 | 🔵 BAJO | `asegurarEjercicios` solo tras login exitoso; errores uniformes |
| SEC-18 | 🔵 BAJO | CRON_SECRET comparado en tiempo constante (timingSafeEqual) |
| SEC-13 | 🟡 MEDIO | Seed: PIN del dueño desde `PIN_DUENO` (env) o aleatorio impreso una vez |
| SEC-10 | 🟡 MEDIO | `src/middleware.ts`: perímetro 401 para /api/* sin cookie |

### Bugs funcionales

| Código | Corrección |
|---|---|
| BUG-01 | Crear vale = **UNA transacción** (vale + materiales + descuento) |
| BUG-02 | Borrar vale/material **restaura el inventario**; editar material ajusta por diferencia |
| BUG-06 | Descuento de inventario **atómico y condicional** (`WHERE disponible >= cantidad`): sin lost-update ni clamp silencioso a 0 |
| BUG-04 | Cambiar de ejercicio **purga toda la caché** de TanStack Query |
| BUG-07 | Informe del factor incluye ítems de configuración globales |
| BUG-08 | Presupuestos calculan `totalCertificado` real desde certificaciones |
| BUG-09 | Dashboard e informe anual excluyen soft-deleted |
| BUG-18 | Formularios usan `fechaHoyLocal()` (America/Havana) — fin de documentos fechados "mañana" |
| BUG-22 | Agrupaciones por mes en UTC (consistente con el almacenamiento) |
| BUG-24 | `db:push` sin `--accept-data-loss` |

## Pasos de despliegue (cuando apruebes)

```bash
# 1) Revisa la rama localmente
git fetch origin
git checkout fix/security-hardening-v2
npm install            # actualiza xlsx (SheetJS oficial 0.20.3)

# 2) Aplica los cambios de esquema (3 tablas nuevas, 0 destructivas):
npm run db:push        # crea IntentoLogin, usa Sesion (ya existía) y NotificacionLeida
#    (en Vercel: los cambios se aplican con prisma db push local contra
#     DATABASE_URL de producción, o prisma migrate deploy si prefieres)

# 3) Smoke test mínimo:
#    - login con PIN correcto y con PIN errado 6 veces (bloqueo 15 min)
#    - crear vale con materiales y borrarlo → inventario vuelve al valor original
#    - marcar notificaciones como leídas con dos usuarios distintos
#    - cambiar de ejercicio → los informes refrescan al instante

# 4) Merge + deploy
git checkout main && git merge fix/security-hardening-v2
git push origin main   # Vercel despliega automáticamente
```

## Efecto en los usuarios (IMPORTANTE)

1. **Un solo re-login**: los JWT emitidos antes del despliegue no llevan `jti` y quedan
   inválidos. Todo el equipo inicia sesión una vez (mismo usuario y PIN de siempre).
2. **PIN errado 6 veces** → 15 min de bloqueo para ese usuario (protección anti-fuerza bruta).
3. **Rotar el PIN del DUEÑO** si tu BD de producción se sembró con el seed original
   (`8504` está en el historial del repo → tratarlo como comprometido).

## Variables de entorno nuevas (opcionales)

- `PIN_DUENO` — solo para `npm run db:seed` (nunca hardcodear).

## Verificación post-despliegue

```bash
# El login debe responder 429 tras 5 fallos:
for i in 1 2 3 4 5 6; do
  curl -s -o /dev/null -w "%{http_code}\n" -X POST https://construc-hub-nine.vercel.app/api/auth/login \
    -H 'Content-Type: application/json' \
    -d '{"usuarioId":"un-id-que-no-existe","pin":"0000"}'
done
# → 401 401 401 401 401 429

# Cabeceras de seguridad:
curl -sI https://construc-hub-nine.vercel.app | grep -Ei 'strict-transport|content-security|x-frame'
```
