# @suite/ui

Tokens de diseño glass/neón (claro/oscuro) y componentes base
compartidos — F-C.3 del plan de fusión. Unifica el ADN de los tres
sistemas en producción:

- **construchub** — shadcn OKLCH claro/oscuro (perla + azul medianoche),
  violeta/cian eléctricos, elevación 1-5 con glow, glass 60/75%
- **control-obra** — glass azul profundo, hover con lift, orbes luminosos
- **preconsnav** — jerarquía de superficies 1/2/3, brillo del vidrio
  (línea de luz superior), aurora ambiental, retícula blueprint

Cada app **conserva sus componentes y solo adopta tokens** (el consumo
real llega en F-C.5).

## Uso (apps React 19)

```tsx
import "@suite/ui/estilos.css"; // tokens + clases, import único
import { Tarjeta, Boton, Insignia, Kbd } from "@suite/ui";

<Tarjeta variante="cristal" interactiva brillo>…</Tarjeta>
<Boton variante="primaria">Guardar</Boton>
<Insignia tono="exito">Certificada</Insignia>
<Kbd>Ctrl</Kbd>
```

Las clases CSS (`.ui-tarjeta`, `.ui-boton`, `.ui-insignia`, `.ui-kbd`,
`.ui-glass`, `.ui-glass-fuerte`, `.ui-brillo`, `.ui-fondo-ambiente`,
`.ui-fondo-rejilla`, `.ui-texto-gradiente`) se pueden usar **sin React**
— los componentes son envoltorios finos.

## Re-marcar la suite

El default es el violeta/cian de construchub. Otra app re-marca el
sistema entero pisando solo los tokens de marca en su propio CSS:

```css
/* control-obra: azul constructivo */
:root {
  --ui-marca: oklch(0.55 0.17 240);        /* sky-600 */
  --ui-marca-texto: oklch(0.98 0.005 240);
  --ui-marca-suave: oklch(0.93 0.03 240);
  --ui-acento: oklch(0.7 0.15 70);         /* ámbar */
  --ui-acento-texto: oklch(0.12 0.01 70);
  --ui-acento-suave: oklch(0.93 0.04 70);
}
```

El glass, la elevación con glow, las superficies, las insignias y el
ambiente siguen el nuevo tono solos.

## Temas

Claro en `:root`, oscuro con la clase `.dark` en `<html>` — la misma
convención de las tres apps. Contraste verificado por test
(`oklch` → luminancia WCAG): texto ≥7:1, tonos como texto ≥4.5:1, pares
de relleno ≥4.5:1. Excepción documentada: `alerta` como texto en claro
es AA-grande (el ámbar no llega a 4.5:1 sobre blanco sin volverse
marrón); el default usa 0.62/75 → 3.4:1, y las insignias--alerta
resuelven con texto neutro en claro y ámbar neón en oscuro.

## API de tokens (resumen)

| Grupo | Tokens |
|---|---|
| Marca | `--ui-marca`, `-texto`, `-suave` (ídem `acento`, `exito`, `alerta`, `peligro`) |
| Superficies | `--ui-fondo`, `fondo-2`, `texto`, `texto-suave`, `superficie`, `superficie-2/3`, `borde`, `borde-suave`, `entrada`, `foco` |
| Glass | `--ui-glass`, `glass-fuerte`, `glass-borde(-fuerte)`, `glass-brillo`, `glass-blur(-fuerte)`, `glass-saturacion` |
| Elevación | `--ui-elevacion-1` … `-5` (4-5 con glow de marca) |
| Ambiente | `--ui-orbe-marca/acento/exito`, `--ui-rejilla` |
| Forma | `--ui-fuente`, `fuente-mono`, `radio`, `radio-suave`, `radio-pill`, `transicion` |

## Dependencias

- peer: `react` ^19 (solo para los componentes; el CSS no depende de nada).
- Las apps con Tailwind v4 pueden seguir usándolo: los tokens son
  custom properties CSS, sin colisión (`--ui-*`).
