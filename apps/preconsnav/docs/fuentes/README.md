# Carpeta `fuentes/` — listados PDF oficiales del PRECONS III

Aquí viven los PDF originales del **PRECONS III** (Listas de Costos de Renglones
Constructivos, MICONS) que alimentan la base de datos de la app.

## Cómo subir nuevas secciones (para el orquestador)

1. Entra a **https://github.com/ReidelAlcantara/preconsnav** en el navegador.
2. Abre la carpeta **`docs/fuentes/pdf/`** y pulsa **`Add file` → `Upload files`**.
3. Arrastra los PDF de las nuevas secciones (no hace falta renombrarlos;
   el orden lo da el número de sección del nombre: `SECCION 06 …`, etc.).
4. En "Commit changes" escribe un mensaje corto, por ejemplo:
   `fuentes: secciones 06-10 del PRECONS III` y pulsa **Commit changes**.

Con eso basta. En la siguiente sesión de trabajo el agente hace `git pull`,
ejecuta la herramienta de ingesta y la app queda actualizada con las nuevas
secciones (regenera la semilla, valida invariantes, tests y deploy).

## Convenciones

- **Un PDF por sección**, tal cual sale del listado oficial.
- El nombre debe contener el número de dos dígitos de la sección
  (`SECCION 06 …`); la herramienta ordena y detecta la sección por ese número.
- No borrar PDF de secciones anteriores: la base se regenera con **todos**
  los que haya en la carpeta.
- `estado.json` lo genera la herramienta: registro de lo procesado
  (conteos, sha256 y errores por archivo). No editar a mano.

## Regenerar la base (para el agente de desarrollo)

Desde la raíz del repo:

```bash
python3 herramientas/ingesta/parsear.py   # requiere PyMuPDF (fitz)
npm test                                   # tests de integridad (6/6)
```

- Salida: `public/data/precons.json` con `versionBase` = número de secciones
  cargadas (p. ej. 10 secciones → v10). Los dispositivos con la app instalada
  detectan el cambio de versión y recargan la base la próxima vez que abran
  la app con conexión.
- La herramienta aborta si alguna invariante del dominio falla (códigos
  duplicados, prefijos jerárquicos rotos, sumas de costos inconsistentes).
