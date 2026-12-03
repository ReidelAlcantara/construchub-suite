#!/usr/bin/env python3
"""
Herramienta de ingesta — PreconsNav (vive dentro del repo).

Procesa TODOS los listados PDF del PRECONS III que haya en docs/fuentes/pdf/
y regenera la base de la app (public/data/precons.json).

Uso (desde la raíz del repo):
    python3 herramientas/ingesta/parsear.py

Qué hace:
  1. Descubre automáticamente los PDF de docs/fuentes/pdf/ (ordenados por sección).
  2. Extrae la jerarquía (Sobre Grupo → Grupo → Sub Grupo → Renglón) con el
     parser por coordenadas validado en la Sección 2 (2026-12-02).
  3. Valida las invariantes del dominio (prefijos, unicidad, sumas de costos).
  4. Regenera public/data/precons.json con la regla de versionado:
     versionBase = número de secciones cargadas (5 secciones → v5, 10 → v10).
     Los dispositivos detectan el cambio de versión y se actualizan solos.
  5. Escribe docs/fuentes/estado.json con el detalle por sección (conteos y sha256).

La lógica de parseo es la misma validada en la Sección 2; no cambiar sin
regenerar y revalidar todo (tests incluidos).
"""
import fitz  # PyMuPDF
import hashlib
import json
import re
import sys
from collections import defaultdict
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]  # raíz del repo
CARPETA_PDF = RAIZ / "docs" / "fuentes" / "pdf"
SEMILLA = RAIZ / "public" / "data" / "precons.json"
ESTADO = RAIZ / "docs" / "fuentes" / "estado.json"

# Bordes derechos (x1) de las columnas numéricas con tolerancia (validados en Sección 2)
COLUMNAS = [
    ("total", 382.5),   # Costo Directo Total
    ("sinMat", 424.5),  # MO + EQ (sin materiales)
    ("mat", 463.5),     # Materiales
    ("mo", 499.5),      # Mano de Obra
    ("eq", 532.5),      # Equipo
    ("peso", 568.5),    # Peso en kg
]
TOL = 7.0

X_CODIGO_MAX = 68.5    # fin de la zona de código
X_DESC_MIN = 68.5      # inicio de la zona de descripción
X_DESC_MAX = 295.0     # fin de la zona de descripción (empieza la unidad)
X_UNIDAD_MAX = 348.0   # fin de la zona de unidad (empiezan los números)

NUM_RE = re.compile(r"^-?\d[\d.,]*$")
CODIGO_RE = re.compile(r"^\d{2,7}$")

# Vocabulario de encabezado (para descartar líneas de encabezado repetido)
VOCAB_ENCABEZADO = {
    "PRECONS", "III", "Hoja", "No.", "Lista", "de", "Costos", "Renglones",
    "Constructivos", "Unidad", "Peso", "Costos", "Directos", "MO", "EQ",
    "(Kg)", "Descripción", "Código", "Medida", "MAT", "Sin", "Total",
}


def limpiar(texto):
    """Colapsa espacios múltiples y recorta."""
    return re.sub(r"\s+", " ", texto).strip()


def numero(valor):
    """Convierte '5,032.24' → 5032.24 (None si vacío)."""
    if valor is None:
        return None
    v = valor.replace(",", "").strip()
    try:
        return float(v)
    except ValueError:
        return None


def es_encabezado(ws, y):
    """True si la línea es encabezado/pie de página repetido."""
    if y < 45.0:
        return True
    textos = [w[4] for w in ws]
    if any(t in ("PRECONS", "No.") for t in textos) or " ".join(textos).startswith("Lista de Costos"):
        return True
    if y < 102.0 and all(t in VOCAB_ENCABEZADO for t in textos):
        return True
    return False


def parsear_archivo(ruta):
    """Extrae la jerarquía completa de un listado PRECONS III."""
    doc = fitz.open(ruta)
    sobregrupos, grupos, subgrupos, renglones = [], [], [], []
    ctx = {"sg": None, "g": None, "sg2": None, "actual": None}

    for nro_pag, pag in enumerate(doc):
        # Agrupar palabras en líneas visuales (cubetas de 2.5 pt sobre y0)
        lineas = defaultdict(list)
        for w in pag.get_text("words"):
            lineas[round(w[1] / 2.5)].append(w)

        for clave in sorted(lineas):
            ws = sorted(lineas[clave], key=lambda w: w[0])
            y = ws[0][1]
            if es_encabezado(ws, y):
                continue

            w0 = ws[0]
            if w0[0] < X_CODIGO_MAX and CODIGO_RE.match(w0[4]):
                codigo = w0[4]
                # Clasificar el resto de palabras de la línea por zona horizontal.
                # Los números se clasifican por su borde DERECHO contra las columnas
                # (algunos totales grandes arrancan a la izquierda del límite teórico
                # de la zona de unidad y desbordarían); las palabras no numéricas
                # se clasifican por su x0.
                desc_partes, unidad_partes, nums = [], [], {}
                for w in ws[1:]:
                    x0 = w[0]
                    if NUM_RE.match(w[4]):
                        for nombre, borde in COLUMNAS:
                            if abs(w[2] - borde) <= TOL:
                                nums[nombre] = w[4]
                                break
                        else:
                            # número que no corresponde a columna (p. ej. el '100' de '100 m2')
                            if x0 >= X_DESC_MIN and x0 < X_DESC_MAX:
                                desc_partes.append(w[4])
                            elif x0 < X_UNIDAD_MAX:
                                unidad_partes.append(w[4])
                    elif x0 < X_DESC_MAX:
                        if x0 >= X_DESC_MIN:
                            desc_partes.append(w[4])
                    elif x0 < X_UNIDAD_MAX:
                        unidad_partes.append(w[4])

                n = len(codigo)
                if n in (2, 3, 4):
                    # Jerarquía: sin columnas de unidad ni costos; el nombre puede
                    # extenderse más allá del límite de descripción de los renglones
                    # (p. ej. 'TERRAPLENES Y PEDRAPLENES (COMPENSADOS Y DE PRESTAMOS)')
                    desc = limpiar(" ".join(w[4] for w in ws[1:] if w[0] >= X_DESC_MIN))
                    if n == 2:
                        item = {"codigo": codigo, "descripcion": desc}
                        sobregrupos.append(item)
                        ctx["sg"] = codigo
                    elif n == 3:
                        item = {"codigo": codigo, "descripcion": desc, "sobreGrupoId": ctx["sg"]}
                        grupos.append(item)
                        ctx["g"] = codigo
                    else:
                        item = {"codigo": codigo, "descripcion": desc, "grupoId": ctx["g"]}
                        subgrupos.append(item)
                        ctx["sg2"] = codigo
                else:
                    item = {
                        "codigo": codigo,
                        "descripcion": limpiar(" ".join(desc_partes)),
                        "unidad": limpiar(" ".join(unidad_partes)) or None,
                        "subGrupoId": ctx["sg2"],
                    }
                    item.update(nums)
                    renglones.append(item)
                ctx["actual"] = item
            else:
                # Línea sin código: continuación de la descripción del elemento en curso
                # (renglón, pero también sobre grupo / grupo / sub grupo con nombre a dos líneas)
                if ctx["actual"] is None:
                    continue
                extra = " ".join(w[4] for w in ws if X_DESC_MIN <= w[0] < X_DESC_MAX)
                if extra:
                    ctx["actual"]["descripcion"] = limpiar(ctx["actual"]["descripcion"] + " " + extra)

    paginas = len(doc)
    doc.close()
    return sobregrupos, grupos, subgrupos, renglones, paginas


def validar(sobregrupos, grupos, subgrupos, renglones):
    """Verifica las invariantes de integridad; termina el proceso si hay errores graves."""
    errores = []
    for nombre, lista in (("sobregrupo", sobregrupos), ("grupo", grupos), ("subgrupo", subgrupos), ("renglon", renglones)):
        codigos = [x["codigo"] for x in lista]
        duplicados = {c for c in codigos if codigos.count(c) > 1}
        if duplicados:
            errores.append(f"{nombre}: códigos duplicados {sorted(duplicados)[:10]}")
    for g in grupos:
        if not g["codigo"].startswith(g["sobreGrupoId"] or ""):
            errores.append(f"grupo {g['codigo']} no hereda prefijo de {g['sobreGrupoId']}")
    for s in subgrupos:
        if not s["codigo"].startswith(s["grupoId"] or ""):
            errores.append(f"subgrupo {s['codigo']} no hereda prefijo de {s['grupoId']}")
    for r in renglones:
        if not r["codigo"].startswith(r["subGrupoId"] or ""):
            errores.append(f"renglón {r['codigo']} no hereda prefijo de {r['subGrupoId']}")

    mal_total = sin_unidad = 0
    for r in renglones:
        t, sm, m = numero(r.get("total")), numero(r.get("sinMat")), numero(r.get("mat"))
        if None not in (t, sm, m) and abs(t - (sm + m)) > 0.11:
            mal_total += 1
        if not r.get("unidad"):
            sin_unidad += 1
    if mal_total:
        errores.append(f"{mal_total} filas violan total = sinMat + mat")
    if sin_unidad:
        errores.append(f"{sin_unidad} renglones sin unidad de medida")
    return errores


def sha256_corto(ruta):
    h = hashlib.sha256()
    with open(ruta, "rb") as f:
        for bloque in iter(lambda: f.read(65536), b""):
            h.update(bloque)
    return h.hexdigest()[:16]


def descubrir_pdfs(carpeta):
    """Lista los PDF de la carpeta ordenados por número de sección del nombre."""
    archivos = []
    for ruta in carpeta.glob("*.pdf"):
        m = re.search(r"\d{2}", ruta.name)
        archivos.append((int(m.group(0)) if m else 999, ruta.name.lower(), ruta))
    archivos.sort()
    return [ruta for _, _, ruta in archivos]


def main():
    if not CARPETA_PDF.exists():
        sys.exit(f"No existe {CARPETA_PDF}")
    pdfs = descubrir_pdfs(CARPETA_PDF)
    if not pdfs:
        sys.exit(f"No hay PDF en {CARPETA_PDF}")

    todo = {"sobreGrupos": [], "grupos": [], "subGrupos": [], "renglones": []}
    detalle_secciones = []

    print(f"Procesando {len(pdfs)} PDF de {CARPETA_PDF} …")
    for ruta in pdfs:
        sg, g, sg2, r, paginas = parsear_archivo(ruta)
        errores = validar(sg, g, sg2, r)
        for lista_destino, lista_origen in (
            (todo["sobreGrupos"], sg), (todo["grupos"], g),
            (todo["subGrupos"], sg2), (todo["renglones"], r),
        ):
            lista_destino.extend(lista_origen)

        print(f"  {ruta.name}")
        print(f"    Grupos: {len(g)} | Sub grupos: {len(sg2)} | Renglones: {len(r)} | Páginas: {paginas}"
              + ("  ⚠ " + "; ".join(errores) if errores else "  ✓"))
        detalle_secciones.append({
            "archivo": ruta.name,
            "seccion": sg[0]["codigo"] if sg else "?",
            "nombre": sg[0]["descripcion"] if sg else "?",
            "grupos": len(g),
            "subGrupos": len(sg2),
            "renglones": len(r),
            "paginas": paginas,
            "sha256": sha256_corto(ruta),
            "errores": errores,
        })

    errores_globales = validar(todo["sobreGrupos"], todo["grupos"], todo["subGrupos"], todo["renglones"])
    print(f"\nTOTAL: {len(todo['sobreGrupos'])} secciones | {len(todo['grupos'])} grupos | "
          f"{len(todo['subGrupos'])} sub grupos | {len(todo['renglones'])} renglones")
    if errores_globales:
        print("ERRORES GLOBALES:", errores_globales[:10])
        sys.exit(1)

    # Regla de versionado: la versión de la base = número de secciones cargadas
    version_base = len(todo["sobreGrupos"])

    # Números como float para la app
    for r in todo["renglones"]:
        for k in ("total", "sinMat", "mat", "mo", "eq", "peso"):
            r[k] = numero(r.pop(k, None))

    salida = {
        "meta": {
            "versionBase": version_base,
            "fecha": date.today().isoformat(),
            "fuente": "PRECONS III — Listas de Costos de Renglones Constructivos, MICONS 2025",
            "secciones": sorted(s["codigo"] for s in todo["sobreGrupos"]),
        },
        **todo,
    }
    SEMILLA.parent.mkdir(parents=True, exist_ok=True)
    with open(SEMILLA, "w", encoding="utf-8") as f:
        json.dump(salida, f, ensure_ascii=False, separators=(",", ":"))
    print(f"\nSemilla: {SEMILLA.relative_to(RAIZ)} (v{version_base}, {SEMILLA.stat().st_size / 1024:.0f} KB)")

    with open(ESTADO, "w", encoding="utf-8") as f:
        json.dump({"generado": date.today().isoformat(), "versionBase": version_base, "secciones": detalle_secciones}, f, ensure_ascii=False, indent=2)
    print(f"Estado:  {ESTADO.relative_to(RAIZ)}")


if __name__ == "__main__":
    main()
