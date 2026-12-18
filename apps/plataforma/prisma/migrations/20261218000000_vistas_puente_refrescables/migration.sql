-- ===================================================================
-- HALLAZGO N.º 2 DEL INFORME DE INTEGRACIONES (sesión 34) — las
-- vistas puente dejan de congelarse
-- ===================================================================
-- F-D.6 dejó en public ~56 vistas puente (SELECT * expandido a las
-- columnas del momento) sobre las tablas físicas de auth/controlobra/
-- construchub/precons. Una vista congela la lista de columnas al
-- crearla: cada columna AÑADIDA a la tabla física exige recrear la
-- vista — y el olvido ya rompió el login del dueño en producción
-- (P2022 el 16-12; hotfix 0.29.1, que recreó plataforma_user y
-- plataforma_account con listas explícitas a mano, a posteriori).
--
-- Esta migración instala la RECREACIÓN AUTOMÁTICA y la ejecuta una
-- vez: la función public.refrescar_vistas_puente() recrea cada vista
-- puente como SELECT * sobre su tabla física — con TODAS las
-- columnas de HOY — bajo guardas estrictas que garantizan que solo
-- se toca una vista de paso (passthrough puro):
--   1. es una vista en public cuyo nombre coincide con una TABLA
--      física en auth/controlobra/construchub/precons;
--   2. su definición actual apunta exactamente a esa tabla en su
--      FROM y no contiene WHERE/JOIN/GROUP BY/DISTINCT/UNION/LIMIT/
--      ORDER BY/HAVING (definición de paso, insensible a mayúsculas,
--      comillas de identificador normalizadas fuera);
--   3. cada columna de la vista existe por nombre en la tabla
--      física (la vista es subconjunto de la tabla: consistente con
--      el paso; una vista con columnas ajenas queda fuera).
-- Las vistas que no pasen las guardas (joins, filtros, cálculos)
-- quedan intactas: la función no especula.
--
-- CREATE OR REPLACE VIEW solo permite AÑADIR columnas al final (la
-- evolución natural de ALTER TABLE ADD COLUMN) — exactamente el caso
-- del incidente FD-12 — de modo que el refresco SELECT * es la forma
-- compatible de re-abrir la vista.
--
-- CONTRATO PARA LAS MIGRACIONES FUTURAS: toda migración que añada
-- columnas a una tabla física con vista puente termina llamando
--     SELECT public.refrescar_vistas_puente();
-- (el patrón queda documentado aquí, en la bitácora de la sesión 34 y
-- en el comentario del hallazgo 2). Así la recreación deja de ser
-- memoria humana y pasa a ser parte del propio flujo.
--
-- NO-OP en bases nuevas (CI, E2E, desarrollo): sin vistas en public
-- la función no toca nada — el replay del histórico sigue siendo 1:1
-- con el esquema, igual que el hotfix 20261216000300.
-- ===================================================================

CREATE OR REPLACE FUNCTION public.refrescar_vistas_puente() RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  v record;
  def text;
BEGIN
  FOR v IN
    SELECT c.oid AS vista_oid, c.relname AS vista, ts.nspname AS tabla_esquema
    FROM pg_class c
    JOIN pg_namespace vn ON vn.oid = c.relnamespace
    JOIN pg_class t ON t.relname = c.relname AND t.relkind = 'r'
    JOIN pg_namespace ts ON ts.oid = t.relnamespace
    WHERE vn.nspname = 'public'
      AND c.relkind = 'v'
      AND ts.nspname IN ('auth', 'controlobra', 'construchub', 'precons')
  LOOP
    -- Definición normalizada (sin comillas de identificador).
    def := replace(pg_get_viewdef(v.vista_oid), '"', '');

    -- Guarda 2: definición de paso — un FROM hacia la tabla física,
    -- sin cláusulas que la transformen.
    IF def IS NOT NULL
       AND def !~* 'where|join|group\s+by|distinct|union|limit|order\s+by|having|intersect|except'
       AND def ~* ('from\s+' || v.tabla_esquema || '\.' || v.vista || '\y')
       -- Guarda 3: cada columna de la vista vive en la tabla física.
       AND NOT EXISTS (
         SELECT 1
         FROM information_schema.columns vc
         WHERE vc.table_schema = 'public' AND vc.table_name = v.vista
           AND NOT EXISTS (
             SELECT 1
             FROM information_schema.columns tc
             WHERE tc.table_schema = v.tabla_esquema
               AND tc.table_name = v.vista
               AND tc.column_name = vc.column_name
           )
       )
    THEN
      -- Tolerante por vista: si el reemplazo no es compatible con la
      -- vista existente (columnas renombradas/reordenadas, no
      -- append-only), esa vista se SALTA con aviso — la migración
      -- jamás revienta por una vista rebelde.
      BEGIN
        EXECUTE format(
          'CREATE OR REPLACE VIEW public.%I AS SELECT * FROM %s.%I',
          v.vista, v.tabla_esquema, v.vista
        );
        RAISE NOTICE 'vista puente refrescada: public.% sobre %.%', v.vista, v.tabla_esquema, v.vista;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'vista puente NO refrescada (incompatible, se conserva): public.% — %', v.vista, SQLERRM;
      END;
    END IF;
  END LOOP;
END;
$$;

-- Ejecución inicial: hoy, con las columnas de hoy (en bases con
-- vistas — la topología de producción; no-op en bases nuevas).
SELECT public.refrescar_vistas_puente();
