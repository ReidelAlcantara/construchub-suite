#!/usr/bin/env python3
"""
Extractor de los PRELIMINARES del PRECONS III (Sección 11).

Fuente: "PRELIMINARES PRECONS III 2025.pdf" (MICONS) — 279 páginas con el texto
normativo preliminar de cada sección: campo de aplicación, índice de
capítulos/subcapítulos, trabajos que abarca y conceptos considerados, forma de
medición y (algunas secciones) índice de tablas.

Salida: public/data/preliminares.json (paquete estático que viaja con la app;
el contenido normativo cambia por edición del PRECONS, no por tanda de datos).

Uso (desde la raíz del repo):
    python3 herramientas/ingesta/extraer_preliminares.py [ruta_del_pdf]

Decisiones de parseo (documentadas tras inspección del PDF real):
  - Cada sección tiene una página-resumen ("SECCIÓN NN. TÍTULO" + índice) justo
    ANTES de su página de título ("SECCIÓN NN" a solas) donde empieza el
    contenido. El rango por sección empieza en esa página de título, y la
    página-resumen de la sección SIGUIENTE queda al final del rango: por eso
    se toma la PRIMERA aparición de cada epígrafe (la cabecera real).
  - El documento alterna erratas ("ABARCA"/"ABARCAN", acentos con/sin), así
    que las cabeceras se comparan sin acentos y por prefijo.
  - Los nombres canónicos de los capítulos salen del ÍNDICE de la sección;
    "Capítulo N - texto" dentro de FORMA DE MEDICIÓN es texto, no título.
"""

import json
import re
import sys
from pathlib import Path

import pdfplumber

RAIZ = Path(__file__).resolve().parents[2]
PDF_DEFECTO = Path("/home/z/my-project/upload/PRELIMINARES PRECONS III 2025.pdf")
SALIDA = RAIZ / "public" / "data" / "preliminares.json"
SEED = RAIZ / "public" / "data" / "precons.json"

# ── Patrones del documento ────────────────────────────────────────────────
RE_SECCION = re.compile(r"^SECCIÓN\s+(\d{2})\s*$")
# Epígrafes numerados por prefijo, sin acentos (el documento alterna erratas:
# "APLICACION", "ABARCA"/"ABARCAN", con o sin punto final según la sección)
RE_EPIGRAFE = re.compile(
    r"^\s*(\d)\.\s*(CAMPO DE APLICACION|INDICE|TRABAJOS QUE ABARCA[N]?|FORMA DE MEDICION|TABLAS)\b"
)
# "Capítulo 3. - Excavaciones subterráneas." / "Capítulo.2 - X" / "Capítulo 1 -Revoques"
RE_CAPITULO = re.compile(r"^\s*Capítulo\.?\s*(\d+)\s*\.?\s*[-–—]\s*(.+?)\s*$")
RE_SUBCAPITULO = re.compile(r"^\s*Subcapítulo\.?\s*(\d+)\s*\.?\s*[-–—]\s*(.+?)\s*$")
# Definición: "Término. - Definición" o "Término - Definición" (sin punto)
RE_DEFINICION = re.compile(r"^\s*([A-ZÁÉÍÓÚÑ¿][^.]{2,70}?)[.]?\s+[-–—]\s+(.+)$")
# "Tabla No. 1.1. - Título."
RE_TABLA = re.compile(r"^\s*Tabla\s+No\.\s*[\d.]+\s*[-–—]\s*(.+?)\s*$")

CLAVES_EPIGRAFE = {
    "CAMPO DE APLICACION": "campo",
    "INDICE": "indice",
    "TRABAJOS QUE ABARCA": "trabajos",
    "TRABAJOS QUE ABARCAN": "trabajos",  # errata/variante del propio documento
    "FORMA DE MEDICION": "forma",
    "TABLAS": "tablas",
}


def sin_acentos(linea: str) -> str:
    """Normaliza acentos de las cabeceras (el documento alterna Í/I, Ó/O)."""
    return linea.replace("Í", "I").replace("Ó", "O").replace("í", "i").replace("ó", "o")


def extraer_texto(ruta_pdf: Path) -> list[str]:
    """Texto de cada página sin la marca 'Preliminares.' de la cabecera."""
    paginas = []
    with pdfplumber.open(ruta_pdf) as pdf:
        for pag in pdf.pages:
            lineas = (pag.extract_text() or "").splitlines()
            lineas = [l for l in lineas if l.strip() not in ("Preliminares.", "Preliminares")]
            paginas.append("\n".join(lineas))
    return paginas


def dividir_secciones(paginas: list[str]) -> list[tuple[str, int, int]]:
    """[(codigo, pagina_inicio, pagina_fin)] — el inicio es la página de título."""
    inicios = []
    for i, texto in enumerate(paginas):
        for linea in texto.splitlines():
            m = RE_SECCION.match(linea.strip())
            if m:
                inicios.append((m.group(1), i))
                break
    secciones = []
    for k, (codigo, ini) in enumerate(inicios):
        fin = inicios[k + 1][1] if k + 1 < len(inicios) else len(paginas)
        secciones.append((codigo, ini, fin))
    return secciones


def trocear_epigrafes(texto: str) -> dict[str, str]:
    """Divide el texto de una sección por sus epígrafes numerados reales.

    La PRIMERA aparición de cada epígrafe es la cabecera real del contenido:
    la página-resumen de la sección siguiente (que cae al final del rango)
    repite los mismos epígrafes en su listado, pero después.
    """
    posiciones: dict[str, int] = {}
    lineas = texto.splitlines()
    for i, linea in enumerate(lineas):
        m = RE_EPIGRAFE.match(sin_acentos(linea))
        if m:
            clave = CLAVES_EPIGRAFE.get(m.group(2))
            if clave and clave not in posiciones:
                posiciones[clave] = i
    if not posiciones:
        return {}
    orden = sorted(posiciones.items(), key=lambda kv: kv[1])
    trozos = {}
    for k, (clave, linea_ini) in enumerate(orden):
        linea_fin = orden[k + 1][1] if k + 1 < len(orden) else len(lineas)
        trozos[clave] = "\n".join(lineas[linea_ini + 1 : linea_fin]).strip()
    return trozos


def limpiar(texto: str) -> str:
    """Une líneas partidas por el PDF (solo guiones de fin de línea)."""
    texto = re.sub(r"-\n", "-", texto)
    texto = re.sub(r"\s*\n\s*", " ", texto)
    return re.sub(r"\s{2,}", " ", texto).strip()


def parsear_indice(texto: str) -> dict[str, str]:
    """Nombres canónicos de los capítulos según el ÍNDICE de la sección."""
    nombres = {}
    for linea in texto.splitlines():
        m = RE_CAPITULO.match(linea)
        if m and m.group(1) not in nombres:
            # El índice repite cabeceras al continuar en otra página: prevalece
            # la primera aparición (con el nombre completo)
            nombres[m.group(1)] = m.group(2).strip().rstrip(".")
    return nombres


def parsear_bloques_capitulo(texto: str) -> list[dict]:
    """Divide un epígrafe (trabajos/forma) en bloques por 'Capítulo N'.

    Devuelve [{num, resto, lineas}]: 'resto' es lo que sigue al número en la
    propia línea del capítulo (en FORMA suele ser texto, no un título).
    """
    bloques: list[dict] = []
    actual: dict | None = None
    for linea in texto.splitlines():
        m = RE_CAPITULO.match(linea)
        if m:
            actual = {"num": m.group(1), "resto": m.group(2).strip(), "lineas": []}
            bloques.append(actual)
        else:
            if actual is None:
                # Párrafo introductorio antes del primer capítulo
                actual = {"num": "", "resto": "", "lineas": []}
                bloques.append(actual)
            actual["lineas"].append(linea)
    return bloques


# Ruido que NO debe tomarse como término de una definición
_INICIOS_NO_TERMINO = re.compile(
    r"^(Capítulo|Subcapítulo|Se mid|Se mide|Se except|Inclu|Para los|Para su|Estos|Estas|"
    r"Las|Los|En este|En los|En el|A continuación|Todos|Cuando|Dichos|Estos|El |La |Los )"
)


def parsear_conceptos(resto: str, lineas: list[str]) -> list[dict] | None:
    """Lista de {termino, definicion} de un capítulo (None si no cuadra)."""
    conceptos = []
    termino_act = None
    definicion_act: list[str] = []
    for linea in [resto, *lineas] if resto else lineas:
        m = RE_DEFINICION.match(linea.strip())
        if m and not _INICIOS_NO_TERMINO.match(m.group(1)):
            if termino_act is not None:
                conceptos.append({"termino": termino_act, "definicion": limpiar(" ".join(definicion_act))})
            termino_act, definicion_act = m.group(1).strip().rstrip("."), [m.group(2)]
        elif termino_act is not None:
            definicion_act.append(linea.strip())
    if termino_act is not None:
        conceptos.append({"termino": termino_act, "definicion": limpiar(" ".join(definicion_act))})
    return conceptos or None


def main() -> None:
    ruta_pdf = Path(sys.argv[1]) if len(sys.argv) > 1 else PDF_DEFECTO
    if not ruta_pdf.exists():
        sys.exit(f"No existe el PDF: {ruta_pdf}")

    paginas = extraer_texto(ruta_pdf)
    secciones_pdf = dividir_secciones(paginas)
    seed = json.loads(SEED.read_text(encoding="utf-8"))
    sobre_grupos = {sg["codigo"]: sg["descripcion"] for sg in seed["sobreGrupos"]}
    grupos_seed = {g["codigo"] for g in seed["grupos"]}

    salida, errores, avisos = [], [], []
    for codigo, ini, fin in secciones_pdf:
        texto = "\n".join(paginas[ini:fin])
        trozos = trocear_epigrafes(texto)
        if "campo" not in trozos:
            errores.append(f"sección {codigo}: sin CAMPO DE APLICACIÓN")
            continue
        titulo = sobre_grupos.get(codigo, "")
        if not titulo:
            errores.append(f"sección {codigo}: no existe en la base (se ignora)")
            continue

        # Nombres canónicos de capítulos (del ÍNDICE) + validación vs la base
        nombres_indice = parsear_indice(trozos.get("indice", ""))
        sin_grupo = {n for n in nombres_indice if f"{codigo}{int(n):01d}" not in grupos_seed}
        for n in sorted(sin_grupo):
            # Aviso informativo: capítulos del preliminar sin grupo preciado en la base
            avisos.append(f"sección {codigo}: capítulo {n} sin grupo {codigo}{n} en la base")

        # Títulos de las tablas (el contenido completo es imagen en gran parte)
        tablas = []
        for linea in trozos.get("tablas", "").splitlines():
            m = RE_TABLA.match(linea)
            if m:
                tablas.append(limpiar(m.group(1)))

        # Capítulos: se enriquecen con TRABAJOS (conceptos) y FORMA (medición)
        capitulos: dict[str, dict] = {}
        for num, nombre in nombres_indice.items():
            if f"{codigo}{int(num):01d}" in grupos_seed:
                capitulos[num] = {
                    "num": num,
                    "nombre": nombre,
                    "forma": None,
                    "conceptos": None,
                    "textoConceptos": None,
                }

        for bloque in parsear_bloques_capitulo(trozos.get("trabajos", "")):
            if not bloque["num"]:
                continue
            cap = capitulos.setdefault(
                bloque["num"],
                {"num": bloque["num"], "nombre": nombres_indice.get(bloque["num"], ""), "forma": None, "conceptos": None, "textoConceptos": None},
            )
            conceptos = parsear_conceptos(bloque["resto"], bloque["lineas"])
            if conceptos:
                cap["conceptos"] = conceptos
            else:
                cap["textoConceptos"] = limpiar(" ".join([bloque["resto"], *bloque["lineas"]])) or None

        forma_general = None
        for bloque in parsear_bloques_capitulo(trozos.get("forma", "")):
            texto_bloque = limpiar(" ".join([bloque["resto"], *bloque["lineas"]]))
            if not bloque["num"]:
                forma_general = texto_bloque or None
                continue
            cap = capitulos.setdefault(
                bloque["num"],
                {"num": bloque["num"], "nombre": nombres_indice.get(bloque["num"], ""), "forma": None, "conceptos": None, "textoConceptos": None},
            )
            cap["forma"] = texto_bloque or None

        # Capítulos con contenido real (nombres del índice aunque no tengan texto)
        capitulos_final = [c for c in capitulos.values() if c["conceptos"] or c["textoConceptos"] or c["forma"]]
        capitulos_final.sort(key=lambda c: int(c["num"]))

        salida.append(
            {
                "codigo": codigo,
                "titulo": titulo,
                "campo": limpiar(trozos["campo"]),
                "formaGeneral": forma_general,
                "capitulos": capitulos_final,
                "tablas": tablas,
            }
        )

    # ── Validaciones e informe ────────────────────────────────────────────
    salida.sort(key=lambda s: s["codigo"])
    faltantes = sorted(set(sobre_grupos) - {s["codigo"] for s in salida})
    informe = {
        "secciones": len(salida),
        "conCapitulos": sum(1 for s in salida if s["capitulos"]),
        "conForma": sum(1 for s in salida if s["formaGeneral"] or any(c["forma"] for c in s["capitulos"])),
        "conceptosTotal": sum(len(c["conceptos"] or []) for s in salida for c in s["capitulos"]),
        "tablasTotal": sum(len(s["tablas"]) for s in salida),
        "faltanSecciones": faltantes,
        "errores": errores,
        "avisosCapitulosSinGrupo": len(avisos),
    }
    print(json.dumps(informe, ensure_ascii=False, indent=2))
    for a in avisos[:10]:
        print(f"  aviso: {a}")
    if len(avisos) > 10:
        print(f"  … y {len(avisos) - 10} avisos más")

    if errores:
        sys.exit("Hay errores de extracción; revisar el PDF o el parser.")
    if len(salida) < 30:
        sys.exit(f"Solo se extrajeron {len(salida)} secciones; algo no cuadra.")

    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    paquete = {"version": 1, "fuente": "Preliminares PRECONS III 2025 (MICONS)", "secciones": salida}
    SALIDA.write_text(json.dumps(paquete, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"\n✓ {SALIDA.relative_to(RAIZ)} · {SALIDA.stat().st_size / 1024:.0f} KB · {len(salida)} secciones")


if __name__ == "__main__":
    main()
