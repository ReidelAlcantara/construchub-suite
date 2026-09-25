# Plan UI Nivel Dios — ConstrucHub

> Sistema de diseño de 7 capas + roadmap de 4 sprints, reconstruido y
> fundamentado sobre el código real (rama `feat/ui-nivel-dios`).
> Base existente: 48 componentes shadcn/ui, Tailwind CSS 4, tema
> "neón violeta/cian" (oklch), framer-motion 12, sonner, lucide-react.

---

## Estado actual (sondeo del 24-sept-2026)

| Capa | Estado | Observaciones |
|---|---|---|
| Tokens | 🟡 Parcial | `globals.css` define tema claro/oscuro oklch, pero faltan tokens de elevación, espaciado consistente y escala tipográfica documentada |
| Primitivos | 🟢 Sólido | 48 componentes shadcn (button, card, dialog, table…) — sin personalización coherente entre módulos |
| Shell/Navegación | 🟡 | SPA con interceptor de sesión; la navegación por módulos no unifica jerarquía visual |
| Datos | 🟡 | Tablas y badges por módulo; estilos duplicados en 26 carpetas de `presentation/components` |
| Formularios | 🟡 | Formularios por módulo con validación Zod; UX de errores inconsistente |
| Feedback | 🟠 | sonner instalado; faltan skeletons generalizados y estados vacíos homologados |
| Motion | 🟠 | framer-motion en aislamiento (dashboard); sin gramática de movimiento global |

**Duplicación detectada**: 26 carpetas de módulos con componentes propios →
el reto no es añadir, sino **consolidar y elevar** lo que existe.

---

## Las 7 capas del sistema de diseño

1. **Capa 0 — Tokens**: consolidar `globals.css` con escala tipográfica
   (display/h1…/caption), espaciado 4/8, radios, elevación (5 niveles con
   sombras de color neón) y estados interactivos (hover/active/focus/disabled).
2. **Capa 1 — Primitivos** ✅ (v1.22.0): sobrescribir la paleta shadcn con
   variantes de marca — Button con gradiente violeta + glow de elevación
   (shadow-e2→e4) y variante `neon` (aro cian, glow e5) para acciones hero;
   Input/Textarea/Select con focus ring violeta de marca, halo suave
   (shadow-e1) y afinidad al hover; Card glassmorphism (token translúcido +
   backdrop-blur) con variante `glass` (blur-2xl, borde de luz y línea de
   luz superior `.card-brillo`). Contraste AA de Sprint 4 conservado.
3. **Capa 2 — Shell**: header/nav/sidebar unificados, breadcrumbs, cambio de
   ejercicio prominente, bandeja de notificaciones y estado de conexión
   (online/offline) siempre visible.
4. **Capa 3 — Datos**: DataTable estandarizada (orden, filtros, paginación,
   densidad), badges de estado homologados (BORRADOR/APROBADO/PAGADO/ANULADO),
   montos con tipografía tabular y formato moneda unificado.
5. **Capa 4 — Formularios**: layout estándar (etiqueta arriba, ayuda abajo),
   errores inline consistentes, confirmaciones destructivas con AlertDialog.
6. **Capa 5 — Feedback**: skeletons por módulo (misma forma que el dato real),
   estados vacíos con acción primaria, toasts homologados (éxito/error/info
   con icono y auto-dismiss), indicador de sincronización offline.
7. **Capa 6 — Motion**: gramática de movimiento (entrada 200ms ease-out,
   hover 150ms, página 300ms stagger 30ms), respetando `prefers-reduced-motion`.

---

## Matriz impacto/esfuerzo (resumen)

| Iniciativa | Impacto | Esfuerzo | Sprint |
|---|---|---|---|
| Skeletons + estados vacíos globales | 🔥 alto | bajo | S1 |
| Badges/estados + montos tabulares | 🔥 alto | bajo | S1 |
| Tokens (tipografía/elevación) | alto | bajo | S1 |
| DataTable unificada | 🔥 alto | medio | S2 |
| Shell de navegación | 🔥 alto | medio | S2 |
| Gramática de motion | medio | bajo | S2 |
| Formularios estándar | alto | medio | S3 |
| Revisión módulo por módulo (obras, almacén…) | 🔥 alto | alto | S3-S4 |
| Modo oscuro pulido + onboarding | medio | medio | S4 |
| Auditoría de accesibilidad (AA) | alto | medio | S4 |

---

## Roadmap de sprints

### Sprint 1 — Fundamentos visibles (alto impacto, bajo esfuerzo)
- [ ] Tokens: escala tipográfica + 5 niveles de elevación en `globals.css`
- [ ] Skeletons estandarizados en los 5 módulos de mayor uso
- [ ] Estados vacíos homologados (icono + título + acción primaria)
- [ ] Badges de estado unificados (mapa de colores por EstadoDocumento)
- [ ] Montos con `font-variant-numeric: tabular-nums` + formato CUP/USD unificado
- **Criterio de aceptación**: ningún módulo muestra spinner > 300 ms sin
  skeleton; toda lista vacía ofrece acción; todo monto usa tipografía tabular.

### Sprint 2 — Datos y shell
- [ ] DataTable base (orden/paginación/densidad) adoptada en obras, vales, facturas
- [ ] Shell: header unificado con ejercicio activo + estado de conexión
- [ ] Gramática de motion global (tokens de duración/easing + stagger)
- **Criterio de aceptación**: las 3 listas principales comparten la misma
  tabla; el ejercicio activo es visible desde cualquier pantalla.

### Sprint 3 — Formularios y módulos núcleo
- [ ] Layout de formulario estándar + errores inline consistentes
- [ ] Re-sign de los flujos de alta más usados (obra, vale, certificación)
- [ ] Confirmaciones destructivas unificadas
- **Criterio de aceptación**: los 3 flujos de alta usan el mismo layout y
  patrones de error.

### Sprint 4 — Pulido y accesibilidad
- [ ] Modo oscuro revisado (contrastes AA en tokens)
- [ ] `prefers-reduced-motion` + auditoría de foco visible
- [ ] Onboarding de primer uso + changelog visible
- **Criterio de aceptación**: axe-report sin errores críticos en las 5
  pantallas principales.

---

## Reglas de oro (valen para todos los sprints)

1. **Cero cambios de API** — esta rama es presentación pura.
2. **Consolidar antes que crear** — si dos módulos tienen el mismo
   componente, se extrae a `compartidos/`.
3. Cada sprint se despliega como **preview de Vercel** para revisión del
   dueño antes de tocar producción.
4. Métrica de éxito: coherencia (un extraño no distingue qué módulo
   programó qué pantalla).
