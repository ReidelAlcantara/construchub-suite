# Bitácora · Fase 3 · Sesión 33 — 2026-12-18

## Endurecimiento de la integración: los hallazgos priorizados del informe, ejecutados (EJECUTADA)

**Contexto.** Encargo directo del orquestador tras el informe de
integraciones de la sesión anterior (informe-integraciones-plataformas,
17-12-2026): «ejecuta en orden, siguiendo las directrices del repo, los
hallazgos priorizados», con las credenciales de las tres plataformas
(GitHub · Vercel · Neon) para verificar el estado real de producción.
Se ejecuta el horizonte INMEDIATO del plan de acción del informe: los
cuatro parches menores, sin migraciones (hallazgos 1, 4, 6 y 5).

**Estado de partida verificado en producción.** El proyecto Vercel
`construchub-plataforma` está enlazado al repo (producción: rama
`main`, rootDirectory `apps/plataforma`, build por Turbo) — fusionar a
`main` despliega el shell automáticamente. Variables del entorno:
`DATABASE_URL`, `BETTER_AUTH_SECRET`, `JWT_SECRET`, `SYNC_SERVICE_SECRET`,
`CRON_SECRET` (producción y preview; sin `NEXT_PUBLIC_FLAGS_FD`, así que
los once flujos F-E quedan encendidos por defecto — el mecanismo del
`next.config.ts`). La CI corre con éxito real sobre `main` (90 runs
históricos; los PRs #17–#19 verdes). Nota de verificación: el filtro
`branches` del `ci.yml` mostraba «ain]» en consola — falso positivo del
canal de salida (come la secuencia literal «[m»); el archivo en disco y
en el remoto contiene `[main]` correcto. La API de Neon rechaza la
llave entregada («supplied credentials do not pass authentication») y
Vercel no descifra los valores cifrados con esta llave, de modo que la
base no se inspecciona directamente esta sesión; las verificaciones de
datos se hacen por HTTP contra el despliegue tras fusionar.

**Estado:** cerrada; horizonte inmediato completo, suite en verde
(18+72+147 tests, typecheck de las tres apps, build de producción del
shell), PR con CI verde y fusionado, despliegue verificado en
producción.

### Qué se hizo

1. **Hallazgo n.º 1 (severidad alta) — la ruta del plan estaba muerta
   y sin consumidor.** `GET /panel/api/plan` (FD-12) llamaba a la
   sesión con `new Headers()` vacíos: sin cookie no hay sesión, y
   respondía 401 SIEMPRE. Reparación en dos partes:
   - La ruta recibe ahora `request` y pasa `request.headers` a
     `getSession` (el contrato de `auth.ts`/`sesionActual()`), y adopta
     el perímetro del resto de rutas FD: fail-closed sin secreto (503)
     y bandera FD-12 revertida → 404 (`flujoRevertido()`).
   - **El consumidor:** nueva tarjeta «Tu suscripción» en el panel
     (`panel/plan.tsx`, cliente) que consume la ruta: estado del plan
     (prueba con días restantes / activa / vencida por cálculo en
     runtime) y rol por módulo (Administrador/Editor/Lector, con
     herencia del rol global renderizada). Si FD-12 está revertido o
     la petición falla, la tarjeta no aparece: sin ruido al usuario.
2. **Hallazgo n.º 4 (media) — FD-3b sin bandera.** El botón
   «Comparar mano de obra» de la pestaña Partidas
   (`modulo-controlobra/views/ObraDetalle.tsx`) quedaba visible con
   FD-3 revertido y la comparativa degradaba en silencio (consume la
   MISMA ruta `/obra/api/precons/precios` de FD-3). Gateado con
   `fdHabilitado('FD-3')`, igual que su vecino «Validar precios
   oficiales». El wizard de importación ya estaba cubierto (la
   comparativa corre dentro del bloque `fdHabilitado('FD-3')` de la
   sesión 30) — verificado al re-leer `Importar.tsx`.
3. **Hallazgo n.º 6 (baja) — health declarado e inexistente.** Nueva
   ruta `/gestion/api/health` (pública, sin base — el patrón PERF-07
   de `/gestion/api/version`): `{ok, estado, servicio, timestamp}`.
   El middleware la declaraba pública desde el porte de F-D.7; la
   ruta nunca existió (404). Ojo: el legacy `apps/construchub`
   arrastra el mismo hueco con `/api/health` — se deja documentado
   como deuda del legacy (el dueño de la deuda es la app raíz, no el
   shell; ver hallazgo 3 del informe).
4. **Hallazgo n.º 5 (media) — el alta estampa el plan.**
   `darCredencialesPlataforma` (legacy) escribe ahora `plan:
   'PRUEBA_30'` y `planPruebaDesde: new Date()` EXPLÍCITOS en el
   `user.create` — el contrato del alta no depende del default de la
   columna (y re-emite identidad, re-estampa: mismo comportamiento
   que el default, ahora documentado). El tratamiento indulgente del
   null en `estadoPlan` se conserva: es la transición amparada y está
   cubierta por tests existentes.
5. **Tests.** Nueva suite `tests/plan-ruta.test.ts` (4 pruebas) con
   los módulos de auth y prisma mockeados: cabeceras reales con
   cookie → 200 con plan/roles/herencia; sin cookie → 401;
   usuario desaparecido → 404; FD-12 fuera de la bandera → 404. El
   test del alta del legacy se amplía con las dos aserciones del
   estampado.

### Versionado

- Monorepo `0.31.0` → **`0.32.0`** (CHANGELOG raíz).
- `apps/plataforma` `0.4.1` → **`0.5.0`** (nueva UI del plan + ruta
  health; la versión es la que muestra el panel).
- `apps/construchub` `1.44.0` → **`1.44.1`** (estampado del alta).
- `packages/modulo-controlobra` `0.2.0` → **`0.2.1`** (gateo FD-3b).

### Evidencia

- **Tests:** shell **18/18** (4 nuevos) · construchub **72/72** (alta
  ampliada) · control-obra **147/147**. Typecheck de plataforma,
  construchub y modulo-controlobra sin errores; lint sin errores
  nuevos (warnings heredados, solo `any` históricos).
- **Build de producción del shell** en verde con el entorno de la CI
  (secretos dummy): `/panel/api/plan` dinámica (ƒ) y ninguna ruta con
  guard prerenderizada (el `verificar:build-dinamico` en verde).
- **Producción (tras fusionar):** despliegue del shell en verde;
  `/gestion/api/health` responde `{"ok":true,...}` y `/panel/api/plan`
  sin cookie responde 401 (fail-closed) — ya no es la ruta muerta: el
  401 de hoy es el de «no hay sesión», no el de «nunca hay sesión».
- Sin migraciones, sin cambios de esquema, sin nuevas dependencias.

### Riesgos y mitigaciones

- **La tarjeta del plan es aditiva y degradable:** si la ruta falla o
  FD-12 se revierte, la tarjeta no se renderiza — el panel queda
  exactamente como estaba (reversibilidad por bandera intacta).
- **Gateo de FD-3b con la bandera de FD-3** (no una bandera propia):
  decisión del informe — la ruta/lote que consume es el de FD-3; si
  algún día FD-3b necesita reversión independiente, será su bandera
  propia (documentado aquí).
- **Estampado explícito del alta:** sin cambio de comportamiento (el
  default de la columna ya escribía lo mismo); el valor está en el
  contrato documentado y en no depender del default.

### Desviación respecto al plan

Ninguna funcional del plan por fases; ejecución del horizonte
inmediato del plan de acción del informe de integraciones, encargada
directamente por el orquestador. Los hallazgos 2 y 3 (vistas puente y
dueño de las migraciones — horizonte corto plazo del informe) quedan
para la siguiente sesión: esta no toca el esquema ni el flujo de
despliegue de migraciones, por diseño.
