# apps/

Cada aplicación de la suite vive en su propia carpeta y se despliega con su proyecto
Vercel durante la transición (Root Directory `apps/<app>`). Ninguna se importa sin su
historial git ni sin su build verificado (secciones F-A.3, F-A.4 y F-A.5 del plan).

| Carpeta | Módulo | Fase de entrada |
|---|---|---|
| `construchub/` | Gestión integral de la inversión | **F-A.3 ✓** (importada con historial) |
| `preconsnav/` | Navegador PRECONS III | F-A.4 |
| `control-obra/` | Control de obra del inversionista | F-A.5 |
| `calcmat/` | Cálculo de materiales | F-F.1 |
| `fichacosto/` | Ficha de costos Res. 148/2023 (en valoración) | F-G.1 (propuesto) |
| `plataforma/` | Shell unificado con sesión común | F-D.3 |

Las carpetas se crean con la importación de cada app. `construchub/` está importada
desde F-A.3 (con su historial y build verificado); en las demás, este README es el
único archivo hasta entonces.
