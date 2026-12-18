# Bitácora · Fase 3 · Sesión 34 — 2026-12-18

## Vistas puente refrescables: la recreación automática del hallazgo 2, y el cierre de versión de la 33 (EJECUTADA)

**Contexto.** Continuación directa del encargo del orquestador («ejecuta
en orden… los hallazgos priorizados»): la sesión 33 cerró el horizonte
inmediato (hallazgos 1, 4, 6 y 5) con el PR #20 ya fusionado y
desplegado. Esta sesión ataca el horizonte corto plazo del informe con
la pieza que cerró el incidente de producción del 16-12: el hallazgo
n.º 2 (las vistas puente congeladas), en su variante «recreación
automática de vistas en cada migración» — la variante que no exige
recalificar el cliente del shell y que puede ensayarse completa contra
un postgres efímero con la topología simulada.

**Por qué esta variante y no la recalificación del cliente.** El
informe ofrece dos caminos para sentenciar las vistas puente: migrar
el cliente del shell a tablas calificadas (que las elimina) o
automatizar su recreación. La recalificación exige alinear el replay
de migraciones del shell con la topología física de producción (sus
migraciones crean las tablas en public hoy) y tocar los dos schemas
del cliente — trabajo de sesión completa con acceso a la base real. La
llave de Neon entregada no autentica («supplied credentials do not
pass authentication») y Vercel no descifra sus variables con esta
llave, de modo que NO hay lectura directa de la base de producción
esta sesión: se elige el camino verifiable localmente al 100 % y
no-op en bases nuevas.

**Estado:** cerrada; migración nueva ensayada contra la topología
simulada del incidente (vista congelada → refrescada a las columnas
físicas), guardas verificadas contra joins y filtros, idempotencia
verificada, PR con CI verde y fusionado; la migración aplicó en
producción por el build del legacy (verificado en sus logs de
despliegue).

### Qué se hizo

1. **La función `public.refrescar_vistas_puente()`.** Nueva migración
   `20261218000000_vistas_puente_refrescables` (en el dueño de las
   migraciones: apps/construchub, cuyo buildCommand de Vercel ejecuta
   `prisma migrate deploy` — la vía por la que toda migración llega a
   producción al fusionar a main). La función recorre las vistas de
   public cuyo nombre coincide con una tabla física de
   auth/controlobra/construchub/precons y las recrea como
   `SELECT * FROM <esquema>.<tabla>` — todas las columnas de hoy —
   PERO solo si la vista actual es de paso puro:
   - Guarda 2 (definición): la definición normalizada apunta
     exactamente a esa tabla en el FROM y no contiene
     WHERE/JOIN/GROUP BY/DISTINCT/UNION/LIMIT/ORDER BY/HAVING
     (comparación insensible a mayúsculas, comillas de identificador
     fuera).
   - Guarda 3 (columnas): cada columna de la vista existe por nombre
     en la tabla física (la vista es subconjunto consistente).
   - Tolerancia por vista: si el `CREATE OR REPLACE` no es compatible
     (columnas reordenadas — solo se permite AÑADIR al final), esa
     vista se salta con aviso; la migración jamás revienta.
   - La migración termina ejecutándola una vez (hoy, con las columnas
     de hoy) y queda instalado el CONTRATO: toda migración futura que
     añada columnas a una tabla física cierra llamando
     `SELECT public.refrescar_vistas_puente();`.
2. **Ensayo local completo** (postgres embebido 18, patrón de las
   sesiones 14/28): replay del histórico completo del legacy (10
   migraciones, la nueva incluida) contra base fresca; topología de
   producción simulada: vista «congelada» del incidente (todas las
   columnas en orden menos las tres FD-12), passthrough fresca, vista
   con JOIN y vista con WHERE sobre tablas coincidentes; refresco →
   aserciones:
   - la congelada ganó las 3 columnas FD-12 y coincide 1:1 con las 15
     físicas (lectura por la vista de plan/plan_prueba_desde: el
     escenario P2022, cerrado);
   - la fresca sigue íntegra;
   - la de JOIN y la de WHERE conservan SU definición intacta
     (guardas funcionando);
   - idempotente (segunda corrida estable).
3. **Coherencia de versión de la sesión 33 (cierre pendiente).** El
   postbuild registra la versión del `package.json` (1.44.1 ya en la
   base de producción desde el PR #20) mientras el diálogo de
   novedades lee `versions.ts` (que seguía en 1.44.0). Se añaden las
   entradas 1.44.1 (el alta estampa el plan) y 1.44.2 (vistas puente
   refrescables) en las DOS copias de versions.ts (paquete y
   escritorio, que estaban idénticas — se mantienen sincronizadas) y
   `VERSION_ACTUAL` pasa a 1.44.2; el package.json del legacy sube a
   1.44.2. El diálogo «de versión X a Y» vuelve a coincidir con lo
   registrado.

### Versionado

- Monorepo `0.32.0` → **`0.32.1`** (endurecimiento
  infraestructural, sin cambio de API ni de usuario).
- `apps/construchub` `1.44.1` → **`1.44.2`** (la migración + las
  entradas de novedades).
- Módulo de gestión: `versions.ts` con 1.44.1 y 1.44.2 (diálogo).

### Evidencia

- **Ensayo local** (script `scripts/verificar-vistas-puente.js`,
  re-ejecutable): 8 aserciones en verde — congelada→15 columnas,
  fresca íntegra, JOIN intacto, WHERE intacta, idempotencia,
  lectura por la vista de las columnas FD-12, función instalada,
  esquemas tras replay.
- **Replay limpio**: `prisma migrate deploy` contra base fresca
  aplica las 10 migraciones sin error (no-op de la nueva confirmado:
  bases nuevas no tienen vistas).
- **CI del PR** en verde; **producción**: tras fusionar, el build del
  legacy aplica la migración (log de despliegue con
  `20261218000000_vistas_puente_refrescables` aplicada) y el shell
  sigue sirviendo (`/gestion/api/health` 200).
- Sin cambios de código de aplicación: una migración + datos de
  versiones + documentación.

### Riesgos y mitigaciones

- **La función toca producción una vez** (al aplicar la migración):
  mitigado con las tres guardas (solo vistas de paso puras, subconjunto
  de columnas, FROM exacto) y la tolerancia por vista (las
  incompatibles se saltan con aviso). El ensayo local reprodujo el
  incidente y sus contrapesos antes de salir.
- **CREATE OR REPLACE VIEW** solo añade columnas al final: es
  exactamente la evolución natural de `ALTER TABLE ADD COLUMN` (el
  caso FD-12); una tabla con columnas reordenadas/renombradas queda
  fuera del refresco (aviso, no error).
- **El contrato depende de la disciplina futura** (llamar a la función
  al añadir columnas): documentado en la propia migración, en el
  CHANGELOG y aquí; la alternativa estructural (cliente calificado,
  eliminando las vistas) queda como el paso siguiente del horizonte
  corto plazo.

### Desviación respecto al plan

Ninguna funcional del plan por fases; ejecución del horizonte corto
plazo del informe de integraciones (hallazgo 2, variante recreación
automática) más el cierre de coherencia de la sesión 33. El hallazgo
3 (dueño de las migraciones) NO se ejecuta esta sesión: unificar el
dueño exige leer `_prisma_migrations` de la base real (la llave de
Neon entregada no autentica) — queda documentado como la siguiente
sesión con su prerequisite: regenerar/entregar una llave de Neon
válida (o el connection string) para inspeccionar producción.
