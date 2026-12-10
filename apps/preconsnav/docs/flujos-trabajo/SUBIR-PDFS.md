# Cómo subir los listados PDF al repo

Esta es la vía oficial para entregar nuevas secciones del PRECONS III (o correcciones de
las existentes) al proyecto. **No hace falta tocar código ni la app**: solo subir el PDF
a `docs/fuentes/pdf/` y avisar; el agente (GLM) hace el resto.

## Por qué esta vía

- Los PDF quedan **versionados** en git: se puede auditar qué listado generó cada versión
  de la base (sha256 en `docs/fuentes/estado.json`).
- El flujo es siempre igual para ti (arrastrar un archivo) y para el agente
  (`git pull` → `python3 herramientas/ingesta/parsear.py`).
- La carpeta de trabajo está separada del código: imposible romper la app subiendo un
  archivo "al lugar equivocado".

## Manera fácil (desde el navegador, sin instalar nada)

1. Entra a **[ReidelAlcantara/preconsnav](https://github.com/ReidelAlcantara/preconsnav)**.
2. Abre la carpeta **`docs/fuentes/pdf/`** en el árbol de archivos.
3. Pulsa **Add file → Upload files** (Añadir archivo → Subir archivos).
4. Arrastra ahí los PDF (uno o varios a la vez).
5. En "Commit changes", deja el mensaje por defecto o escribe algo breve tipo
   `fuentes: sección 06 (Estructuras metálicas)`. Pulsa **Commit changes**.

> En móvil (web de GitHub) funciona igual: estando en `docs/fuentes/pdf/`, toca **…** o **+**
> y elige *Upload files*.

## Convención de nombres

- Nombra cada archivo como el listado oficial: **`SECCION 06 ESTRUCTURAS METALICAS.pdf`**
  (mayúsculas, número de sección de dos dígitos al inicio). El que ya está en la carpeta
  es el ejemplo correcto.
- Un PDF por sección. Si MICONS republica una sección, súbelo **con el mismo nombre**
  y GitHub te dejará sobrescribirlo: la herramienta detecta el cambio de sha256.

## Qué pasa después (automático)

1. El agente hace `git pull` y ejecuta `python3 herramientas/ingesta/parsear.py`.
2. La herramienta descubre todos los PDF de `docs/fuentes/pdf/` (orden por sección), extrae la
   jerarquía completa y valida las invariantes: prefijos padre→hijo, unicidad de códigos,
   `total = sinMat + mat`, unidad de medida presente.
3. Regenera `public/data/precons.json`. La versión de la base = número de secciones
   (5 secciones → v5, 6 → v6…). Los dispositivos instalados detectan el cambio y se
   actualizan solos.
4. Tests (`npm test`), typecheck y build; si todo está verde, push y deploy a producción.

## Qué NO subir a `docs/fuentes/pdf/`

- Documentos que no sean listados PRECONS III (informes, cartas, Gaceta, planos…).
  Para esos usa la carpeta `docs/` correspondiente o pauta con el agente.
- PDFs escaneados como imagen (sin capa de texto): el parser necesita el texto real
  del listado; un escaneo sin OCR rompería la extracción.

## Verificar que la sección entró bien

Tras el aviso, el agente confirma con los conteos de `docs/fuentes/estado.json`
(grupos / sub grupos / renglones por sección y su sha256). Si algo no cuadra, la
herramienta se detiene antes de tocar la base y se reporta el error exacto.
