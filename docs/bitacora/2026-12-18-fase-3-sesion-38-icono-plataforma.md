# Bitácora Fase 3 · Sesión 38 — 2026-12-18

## El icono de la plataforma «no se observa correctamente»

- **Sección:** reporte del orquestador tras la sesión 37 (logo del
  módulo y favicon verificados y corregidos). El icono de la
  plataforma seguía viéndose mal — la causa era distinta y esta vez
  sí era el **icono PWA del shell**.
- **Alcance:** auditoría de los `<link rel=icon>` declarados por
  ruta, análisis de píxeles de los PNG/ICO servidos en producción,
  reglas de plataforma (iOS/Android) para el icono de instalación.

## El defecto (evidencia)

- **Los tres archivos servidos** (`icon-192.png`, `icon-512.png`,
  `favicon.ico`) son el diseño redondeado con **esquinas
  transparentes** (alpha=0 en las cuatro esquinas, verificado con PIL
  contra producción). Para pestaña/escritorio (`purpose: "any"`) eso
  es correcto. Pero el shell declaraba **dos usos incompatibles** con
  esa transparencia:
  1. **`apple: [/icon-192.png]`** → iOS no respeta la transparencia
     del apple-touch-icon: pinta las esquinas de **negro**. En
     pantalla de inicio de iPhone/iPad el icono se ve «corrupto» —
     exactamente «no se observa correctamente».
  2. **`icon-512.png` con `purpose: "any maskable"`** → Android
     recorta con máscara circular: las esquinas transparentes dejan
     ver el fondo del launcher alrededor del cuadrado redondeado →
     icono partido.
- La auditoría de `<link>` por ruta (/, /ingresar, /offline, y los
  tres módulos heredan del root) descartó iconos rotos por-ruta: el
  defecto estaba en los **archivos**, no en las declaraciones.

## La corrección (PR #26)

- **Generador v2** (`scripts/gen-iconos-pwa.py`): desde el mismo
  `icon.svg` produce las dos variantes de plataforma —
  `apple-touch-icon.png` (180×180 **opaco** full-bleed, iOS aplica su
  propio redondeo) y `maskable-icon.png` (512×512 **opaco** full-bleed;
  el glyph vive íntegro dentro de la zona de seguridad del círculo
  del 80 % — r_exterior 160 < 204.8, verificado por píxel). Los
  `icon-192/512.png` conservan sus esquinas redondeadas (`any`).
- **Manifest:** el 512 deja de ser `"any maskable"` (doble propósito
  con el mismo archivo era el anti-patrón) y el maskable es
  **dedicado**. El layout apunta el apple-touch a la variante opaca.
- **E2E reforzado** (3.ª prueba del `logo-gestion.spec.ts`): declara
  apple-touch opaco, manifest con `any`/`maskable` separados, 8 rutas
  de iconos → 200.

## Versionado

- `apps/plataforma` 0.6.1 → **0.6.2** · monorepo 0.33.1 → **0.33.2**.
- Sin cambio de versión en construchub (la marca del módulo no tocó).

## Lección (para el repo)

Un mismo PNG no puede ser a la vez `any` y `maskable`: Android exige
opacidad y zona de seguridad; iOS exige opacidad para el
apple-touch-icon. Cada plataforma recibe su variante — mismo SVG de
diseño, renders distintos — y el generador de iconos queda como
fuente única (`gen-iconos-pwa.py`), con verificación automática de
esquinas opacas/redondeadas y safe-zone en cada corrida.

## Evidencia

- Local: build del shell en verde; e2e **17/17** (15 previos + 2 de la
  sesión 37 reforzados a 3 pruebas del icono).
- CI del PR #26: 16/16 checks en verde.
- Producción (deploy READY): `/apple-touch-icon.png` → 200,
  `/maskable-icon.png` → 200; esquinas opacas verificadas por PIL en
  los archivos servidos; manifest con propósitos separados.
