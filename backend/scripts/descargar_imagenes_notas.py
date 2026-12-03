"""Descarga imágenes de licencia libre (Wikimedia Commons) para la biblioteca de notas.

Para cada nota de app/data/notas.json que tenga `wiki` (artículo de Wikipedia en inglés):
  1. toma la imagen principal del artículo,
  2. comprueba en Commons que su licencia permita uso comercial (CC0, dominio público, CC BY, CC BY-SA),
  3. guarda una miniatura en frontend/public/notas/<slug>.jpg,
  4. anota `img` en notas.json y el crédito en frontend/public/notas/creditos.json.

Wikimedia exige un contacto (correo o URL) en el User-Agent:  set WIKIMEDIA_CONTACTO=...
Uso (desde backend/):.venv\\Scripts\\python scripts/descargar_imagenes_notas.py
Es idempotente: las notas que ya tienen imagen se saltan.
"""

import json
import os
import re
import sys
import time
import unicodedata
from pathlib import Path

import httpx

RAIZ = Path(__file__).resolve().parents[2]
NOTAS = RAIZ / "backend/app/data/notas.json"
CARPETA = RAIZ / "frontend/public/notas"
CREDITOS = CARPETA / "creditos.json"
LICENCIAS_OK = re.compile(r"^(cc0|public domain|pd|cc by(-sa)? [0-9.]+|cc by(-sa)?)\b", re.I)


def slug(texto: str) -> str:
    t = unicodedata.normalize("NFKD", texto)
    t = "".join(c for c in t if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def limpiar_html(texto: str) -> str:
    return " ".join(re.sub(r"<[^>]+>", " ", texto or "").split())


def imagen_principal(cliente: httpx.Client, articulo: str) -> str | None:
    r = cliente.get(
        "https://en.wikipedia.org/w/api.php",
        params={"action": "query", "prop": "pageimages", "piprop": "name",
                "titles": articulo, "redirects": 1, "format": "json"},
    )
    r.raise_for_status()
    for pagina in r.json()["query"]["pages"].values():
        return pagina.get("pageimage")
    return None


def info_commons(cliente: httpx.Client, archivo: str) -> dict | None:
    r = cliente.get(
        "https://commons.wikimedia.org/w/api.php",
        params={"action": "query", "titles": f"File:{archivo}", "prop": "imageinfo",
                "iiprop": "url|extmetadata", "iiurlwidth": 240, "format": "json"},
    )
    r.raise_for_status()
    for pagina in r.json()["query"]["pages"].values():
        if "imageinfo" not in pagina:  # no está en Commons (p. ej. imagen no libre de Wikipedia)
            return None
        return pagina["imageinfo"][0]
    return None


def main() -> None:
    contacto = os.environ.get("WIKIMEDIA_CONTACTO", "").strip()
    if not contacto:
        sys.exit("Falta WIKIMEDIA_CONTACTO (correo o URL): Wikimedia lo exige en el User-Agent.")
    ua = {"User-Agent": f"BloomPerfumesNotas/1.0 ({contacto}) python-httpx"}
    notas = json.loads(NOTAS.read_text(encoding="utf-8"))
    creditos = json.loads(CREDITOS.read_text(encoding="utf-8")) if CREDITOS.exists() else {}
    CARPETA.mkdir(parents=True, exist_ok=True)
    por_articulo: dict[str, str] = {}  # varias notas pueden compartir artículo

    with httpx.Client(headers=ua, timeout=30, follow_redirects=True) as cliente:
        for nota in notas:
            articulo = nota.get("wiki")
            if not articulo or nota.get("img"):
                continue
            if articulo in por_articulo:
                nota["img"] = por_articulo[articulo]
                continue
            nombre = slug(nota["es"])
            if (CARPETA / f"{nombre}.jpg").exists():  # mismo nombre en español, otro artículo
                nombre = f"{nombre}-{slug(nota['en'])}"
            try:
                archivo = imagen_principal(cliente, articulo)
                info = info_commons(cliente, archivo) if archivo else None
            except (httpx.HTTPError, KeyError, ValueError) as e:
                # Respuesta inesperada (p. ej. 403 por la política de robots): parar, no insistir.
                print(f"  ! {nota['en']}: {e}. Se detiene la descarga.")
                break
            meta = (info or {}).get("extmetadata", {})
            licencia = meta.get("LicenseShortName", {}).get("value", "")
            if not info or not LICENCIAS_OK.match(licencia) or "nc" in licencia.lower().split("-"):
                print(f"  - {nota['en']}: sin imagen libre ({archivo!r}, {licencia!r})")
                continue
            destino = CARPETA / f"{nombre}.jpg"
            datos = cliente.get(info["thumburl"]).content
            destino.write_bytes(datos)
            ruta = f"/notas/{destino.name}"
            nota["img"] = por_articulo[articulo] = ruta
            creditos[ruta] = {
                "nota": nota["es"],
                "autor": limpiar_html(meta.get("Artist", {}).get("value", "")) or "Desconocido",
                "licencia": licencia,
                "fuente": info["descriptionurl"],
            }
            print(f"  + {nota['en']} -> {destino.name} ({licencia})")
            time.sleep(0.3)  # sin apuro: es una descarga única

    NOTAS.write_text(json.dumps(notas, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    CREDITOS.write_text(json.dumps(creditos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{sum('img' in n for n in notas)} notas con imagen; {len(creditos)} archivos con crédito")


if __name__ == "__main__":
    main()
