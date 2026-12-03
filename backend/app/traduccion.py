"""Traducción al español (diccionario propio de notas + DeepL) y biblioteca de imágenes de notas.

- `data/notas.json`: lista de {en, es, wiki?, img?}. `img` es una ruta del frontend
  (/notas/x.jpg), con imágenes de licencia libre descargadas por scripts/descargar_imagenes_notas.py.
- DeepL (plan Free) traduce las descripciones y las notas que no están en el diccionario.
  Sin DEEPL_API_KEY el texto queda en inglés y nada falla.
"""

import json
import unicodedata
from functools import lru_cache
from pathlib import Path

import httpx

from .config import get_settings

_ARCHIVO = Path(__file__).parent / "data" / "notas.json"
_DEEPL_URL = "https://api-free.deepl.com/v2/translate"


def normalizar(texto: str) -> str:
    """Clave para comparar notas: sin tildes, minúsculas y espacios simples."""
    t = unicodedata.normalize("NFKD", texto)
    t = "".join(c for c in t if not unicodedata.combining(c))
    return " ".join(t.lower().replace("-", " ").split())


@lru_cache
def _diccionario() -> tuple[dict[str, dict], dict[str, dict]]:
    entradas = json.loads(_ARCHIVO.read_text(encoding="utf-8"))
    por_en = {normalizar(e["en"]): e for e in entradas}
    por_es: dict[str, dict] = {}
    for e in entradas:
        # Si varias notas comparten nombre en español, gana la primera que tenga imagen.
        clave = normalizar(e["es"])
        if clave not in por_es or (e.get("img") and not por_es[clave].get("img")):
            por_es[clave] = e
    return por_en, por_es


# ---------- imágenes de la biblioteca ----------


def _img(e: dict | None) -> str | None:
    return e.get("img") if e else None


def imagen_desde_ingles(nota: str) -> str | None:
    """'Calabrian bergamot' -> imagen de 'bergamot' (en inglés el sustantivo va al final)."""
    por_en, _ = _diccionario()
    palabras = normalizar(nota).split()
    for i in range(len(palabras)):
        if img := _img(por_en.get(" ".join(palabras[i:]))):
            return img
    return None


def imagen_desde_espanol(nota: str) -> str | None:
    """'Bergamota de Calabria' -> imagen de 'bergamota' (en español el sustantivo va primero)."""
    _, por_es = _diccionario()
    palabras = normalizar(nota).split()
    for i in range(len(palabras), 0, -1):
        if img := _img(por_es.get(" ".join(palabras[:i]))):
            return img
    # También sirve si alguien escribe la nota en inglés a mano.
    return imagen_desde_ingles(nota)


# ---------- traducción ----------


def _deepl(textos: list[str]) -> list[str] | None:
    clave = get_settings().deepl_api_key.strip()
    if not clave or not textos:
        return None
    try:
        r = httpx.post(
            _DEEPL_URL,
            headers={"Authorization": f"DeepL-Auth-Key {clave}"},
            json={"text": textos, "source_lang": "EN", "target_lang": "ES"},
            timeout=20,
        )
        r.raise_for_status()
        return [t["text"] for t in r.json()["translations"]]
    except (httpx.HTTPError, KeyError, ValueError) as e:
        print(f"DeepL no disponible ({type(e).__name__}): {e}")
        return None


def traducir_notas(notas: list[str]) -> list[str]:
    """Diccionario primero; lo que falte, con DeepL en una sola llamada."""
    por_en, _ = _diccionario()
    resultado = [por_en[normalizar(n)]["es"] if normalizar(n) in por_en else None for n in notas]
    faltan = [n for n, r in zip(notas, resultado) if r is None]
    traducidas = iter(_deepl(faltan) or faltan)
    return [r if r is not None else next(traducidas) for r in resultado]


def traducir_texto(texto: str) -> str:
    if not texto.strip():
        return texto
    traducido = _deepl([texto])
    return traducido[0] if traducido else texto
