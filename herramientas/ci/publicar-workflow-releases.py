#!/usr/bin/env python3
"""
Publica el workflow "Publicar Release" en el repo público de releases
(ReidelAlcantara/preconsnav-releases) desde la copia canónica del repo
principal (herramientas/ci/publicar-release.yml). Setup de la Sección 12:
ese workflow corre en el repo de releases con SU GITHUB_TOKEN y publica
lo que el CI principal empuja a la rama "entrega" con la deploy key.

Uso: python3 publicar-workflow-releases.py
"""
import base64
import json
import sys
import urllib.request
from pathlib import Path

REPO = "ReidelAlcantara/preconsnav-releases"
GH_TOKEN = Path("/home/z/my-project/.secrets/gh_token.txt").read_text().strip()
FUENTE = Path(__file__).resolve().parent.parent / "ci" / "publicar-release.yml"
DESTINO = ".github/workflows/publicar-release.yml"


def api(metodo, url, cuerpo=None):
    req = urllib.request.Request(
        f"https://api.github.com{url}",
        data=json.dumps(cuerpo).encode() if cuerpo is not None else None,
        method=metodo,
        headers={
            "Authorization": f"token {GH_TOKEN}",
            "Accept": "application/vnd.github+json",
            "Content-Type": "application/json",
        },
    )
    with urllib.request.urlopen(req) as r:
        return r.status, (json.loads(r.read()) if r.status != 204 else {})


def main() -> None:
    contenido = FUENTE.read_text(encoding="utf-8")
    b64 = base64.b64encode(contenido.encode()).decode()

    # Si ya existe, la API exige su sha (actualización idempotente)
    try:
        codigo, actual = api("GET", f"/repos/{REPO}/contents/{DESTINO}?ref=main")
        sha = actual["sha"]
    except urllib.error.HTTPError:
        sha = None

    cuerpo = {
        "message": "ci: workflow Publicar Release (publica la rama entrega con GITHUB_TOKEN)",
        "content": b64,
        "branch": "main",
    }
    if sha:
        cuerpo["sha"] = sha
    codigo, r = api("PUT", f"/repos/{REPO}/contents/{DESTINO}", cuerpo)
    print(f"workflow publicado en {REPO}@main/{DESTINO}: HTTP {codigo} ✓")


if __name__ == "__main__":
    main()
