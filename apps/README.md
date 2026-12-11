# apps/

Cada aplicación de la suite vive en su propia carpeta. Desde F-A.6 los tres
proyectos Vercel construyen desde este monorepo con Root Directory
`apps/<app>` (los repos originales quedan intactos como rollback) y desde
F-A.7 la CI de la raíz ejecuta por app, con filtros Turbo, los scripts de
calidad que cada una define. Ninguna se importó sin su historial git ni sin
su build verificado (secciones F-A.3, F-A.4 y F-A.5 del plan).

| Carpeta | Módulo | Fase de entrada |
|---|---|---|
| `construchub/` | Gestión integral de la inversión | **F-A.3 ✓** (importada con historial) |
| `preconsnav/` | Navegador PRECONS III | **F-A.4 ✓** (importada con historial) |
| `control-obra/` | Control de obra del inversionista | **F-A.5 ✓** (importada con historial) |
| `calcmat/` | Cálculo de materiales | F-F.1 |
| `fichacosto/` | Ficha de costos Res. 148/2023 (en valoración) | F-G.1 (propuesto) |
| `plataforma/` | Shell unificado con sesión común | F-D.3 |

Las tres primeras están importadas con su historial y build verificados; en
las demás, este README sigue siendo el único archivo hasta entonces.
