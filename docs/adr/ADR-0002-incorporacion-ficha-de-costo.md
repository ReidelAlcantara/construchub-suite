# ADR-0002 · Incorporación de Ficha de Costo Cuba como quinto módulo

- **Estado:** PROPUESTA (pendiente de aprobación del orquestador — Adenda 1, sección 10.1)
- **Fecha:** 2026-12-10
- **Decisores:** Reidel Alcantara Castellano (orquestador) · GLM 5.3 (agente)

## Contexto

La pregunta 7 de la Fase 1 dejó fuera del alcance «la familia Ficha de Costo». El
10-12-2026 el orquestador pidió valorar su incorporación. La auditoría de esa fecha
(verificada por API) halló: **tres** repositorios en la familia, con `Ficha-de-Costo-Cuba`
(jul-2026, despliegue vivo en Vercel) como canónico y los otros dos como satélites
de Telegram/escritorio; pila casi idéntica a la de ConstrucHub (Next.js 16.1, React 19,
Tailwind 4 + shadcn, Prisma 6 + Neon, Zustand/TanStack, next-intl, Recharts); un solo
modelo Prisma (`FichaCosto`, datos en JSON + metadatos indexados); normativa Res.
148/2023 MFP con plantillas sectoriales incluida la de Construcción; y dos hallazgos
relevantes: **API sin autenticación** (urgente, mismo tipo que el de F-0.1) y práctica
de `prisma db push` sin migraciones.

## Decisión propuesta

1. Incorporar Ficha de Costo Cuba como **quinto módulo** (`apps/fichacosto`) mediante
   una fase nueva **F-G** (F-G.1 traslado → F-G.2 normalización → F-G.3 montaje en shell
   con Better Auth → F-G.4 dataflows FD-13 a FD-16 → F-G.5 patrón premium), con hito
   nuevo **M7**.
2. Ejecutar **F-0.4** de inmediato (sin esperar F-G): mitigar la API abierta con el
   mismo patrón de secreto de servicio del PR de F-0.1, en el repositorio actual de
   la ficha.
3. Archivar `Ficha-de-Costo-Telegram` y `Ficha-de-Costo-Cuba-App` como satélites,
   igual que los envoltorios de las demás apps.
4. Añadir los flujos **FD-13** (PreconsNav → ficha: precios oficiales al gasto
   material), **FD-14** (CalcMat → ficha: lista de compra), **FD-15** (ficha →
   ConstrucHub: precio mayorista a ofertas/facturas) y **FD-16** (catálogo global ↔
   ficha).

## Consecuencias

- El cuadro de mando pasa de 43 a 49 secciones (62–116 sesiones, central ~88; ~17,5
  semanas) sin alargar el camino crítico (F-G cuelga de M5).
- La suite cubre el ciclo normativo completo del nicho (Res. 173/2025, 153/2025 y
  148/2023) y expande la audiencia a mipymes de otros sectores con las plantillas.
- Requiere resolver el hallazgo de la API antes de cualquier promoción del módulo
  (F-0.4 primero).

## Referencias

- Adenda 1 (capítulos 2 a 8): inventario, auditoría, compatibilidad, valor
  estratégico, dataflows y plan de integración.
- Fase 2, sección 2.2 (alcance original que esta decisión enmienda).
