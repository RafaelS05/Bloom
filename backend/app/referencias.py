"""Autocompletado del panel admin a partir de PerfumAPI (datos de Fragrantica).

- PerfumAPI (https://github.com/seccaz/PerfumAPI) se usa para buscar por nombre o marca.
  La instancia pública es lenta al despertar y tiene pocos perfumes, así que todo lo que
  devuelve se guarda en la colección `referencias`.
- Las notas llegan solo como texto. `notas_imagenes` y la colección `notas` permiten asociar
  una imagen a cada nota (por nombre) cuando haya una fuente para ellas.
"""

import re
from datetime import datetime, timezone
from typing import Any, Literal
from urllib.parse import quote

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from pymongo import UpdateOne

from .auth import admin_required
from .config import get_settings
from .db import notas_collection, referencias_collection
from .models import Genero
from .traduccion import (
    imagen_desde_espanol,
    imagen_desde_ingles,
    normalizar,
    traducir_notas,
    traducir_texto,
)

router = APIRouter(
    prefix="/referencias", tags=["referencias"], dependencies=[Depends(admin_required)]
)

PERFUMAPI_URL = "https://perfumapidatabase.onrender.com"
# La instancia gratuita de Render puede tardar ~50 s en despertar.
TIMEOUT_PERFUMAPI = httpx.Timeout(55.0, connect=10.0)
_NIVELES = {"top": "notas_salida", "middle": "notas_medias", "base": "notas_base"}


class Referencia(BaseModel):
    nombre: str
    marca: str
    imagen_url: str
    perfume_url: str


class ImportarIn(BaseModel):
    perfume_url: str


class Borrador(BaseModel):
    nombre: str
    descripcion: str
    genero: Genero
    notas_salida: list[str]
    notas_medias: list[str]
    notas_base: list[str]
    notas_imagenes: dict[str, str]
    imagen: str
    perfume_url: str


# ---------- utilidades ----------


def _genero(texto: str | None) -> Genero:
    # Inglés ("for women and men") o español de fragrantica.es ("para Mujeres y Hombres").
    t = (texto or "").lower()
    if "unisex" in t or ("women" in t and "men" in t.replace("women", "")) or (
        "mujer" in t and "hombre" in t
    ):
        return "unisex"
    if "women" in t or "mujer" in t:
        return "femenino"
    if "men" in t or "hombre" in t:
        return "masculino"
    return "unisex"


def _nombre_sin_marca(nombre: str, marca: str) -> str:
    nombre = nombre.strip()
    if marca and nombre.lower().endswith(" " + marca.lower()):
        nombre = nombre[: -len(marca)].strip()
    return nombre


def _nombre_completo(ref: dict[str, Any]) -> str:
    base, marca = ref.get("nombre", ""), ref.get("marca", "")
    return f"{base} {marca}".strip() if marca else base



# ---------- notas ----------


def guardar_imagenes_notas(imagenes: dict[str, str]) -> None:
    ops = [
        UpdateOne({"_id": normalizar(n)}, {"$set": {"nombre": n, "imagen": url}}, upsert=True)
        for n, url in imagenes.items()
        if n.strip() and url
    ]
    if ops:
        notas_collection().bulk_write(ops, ordered=False)


def completar_imagenes_notas(notas: list[str], conocidas: dict[str, str]) -> dict[str, str]:
    """{nota: imagen} usando, en orden: el mapa recibido, la colección `notas` y la biblioteca."""
    por_clave = {normalizar(n): url for n, url in conocidas.items() if url}
    faltan = {normalizar(n) for n in notas if normalizar(n) not in por_clave}
    if faltan:
        for doc in notas_collection().find({"_id": {"$in": list(faltan)}}):
            por_clave[doc["_id"]] = doc["imagen"]
    resultado = {}
    for n in notas:
        if img := por_clave.get(normalizar(n)) or imagen_desde_espanol(n):
            resultado[n] = img
    return resultado


def _traducir_piramide(
    notas: dict[str, list[str]], imagenes_en: dict[str, str]
) -> tuple[dict[str, list[str]], dict[str, str]]:
    """Traduce las notas al español y les asigna imagen.

    La imagen se busca con el nombre en inglés (biblioteca propia) y, si no hay, se usa la
    que traía la nota (`imagenes_en`, p. ej. la del bookmarklet).
    """
    planas = [n for c in _NIVELES.values() for n in notas.get(c, [])]
    traducidas = dict(zip(planas, traducir_notas(planas)))
    imagenes = {}
    for en, es in traducidas.items():
        if img := imagen_desde_ingles(en) or imagen_desde_espanol(es) or imagenes_en.get(en):
            imagenes[es] = img
    return {c: [traducidas[n] for n in notas.get(c, [])] for c in _NIVELES.values()}, imagenes


# ---------- endpoints ----------


def _a_referencia(doc: dict[str, Any]) -> Referencia:
    return Referencia(
        nombre=doc.get("nombre", ""),
        marca=doc.get("marca", ""),
        imagen_url=doc.get("imagen_url", ""),
        perfume_url=doc["_id"],
    )


@router.get("/buscar", response_model=list[Referencia])
def buscar(q: str = Query(min_length=2, max_length=80)) -> list[Referencia]:
    q = q.strip()
    patron = {"$regex": re.escape(q), "$options": "i"}
    resultados: dict[str, Referencia] = {
        doc["_id"]: _a_referencia(doc)
        for doc in referencias_collection()
        .find({"$or": [{"nombre": patron}, {"marca": patron}]})
        .limit(15)
    }

    try:
        r = httpx.get(
            f"{PERFUMAPI_URL}/perfumes/search/{quote(q, safe='')}",
            params={"limit": 15},
            timeout=TIMEOUT_PERFUMAPI,
        )
        r.raise_for_status()
        encontrados = r.json()
    except (httpx.HTTPError, ValueError) as e:
        print(f"PerfumAPI no disponible ({type(e).__name__}): {e}")
        encontrados = []

    ahora = datetime.now(timezone.utc)
    ops = []
    for p in encontrados:
        url = (p.get("perfume_url") or "").strip()
        if not url:
            continue
        marca = (p.get("brand") or "").strip()
        doc = {
            "nombre": _nombre_sin_marca(p.get("name") or "", marca),
            "marca": marca,
            "genero": _genero(p.get("gender")),
            "descripcion": (p.get("description") or "").strip(),
            "imagen_url": p.get("image_url") or "",
            "notas": {
                "notas_salida": p.get("notes_top") or [],
                "notas_medias": p.get("notes_middle") or [],
                "notas_base": p.get("notes_base") or [],
            },
            "actualizado": ahora,
        }
        ops.append(UpdateOne({"_id": url}, {"$set": doc}, upsert=True))
        resultados.setdefault(url, _a_referencia({"_id": url, **doc}))
    if ops:
        referencias_collection().bulk_write(ops, ordered=False)

    return list(resultados.values())[:20]


@router.post("/importar", response_model=Borrador)
def importar(datos: ImportarIn) -> Borrador:
    """Arma el borrador del formulario, en español, con un resultado de /buscar."""
    url = datos.perfume_url.strip()
    ref = referencias_collection().find_one({"_id": url})
    if ref is None:
        raise HTTPException(status_code=404, detail="Perfume no encontrado; vuelve a buscarlo")

    es = ref.get("es")
    if not es:
        notas, imagenes = _traducir_piramide(ref.get("notas") or {}, ref.get("notas_imagenes") or {})
        es = {
            "descripcion": traducir_texto(ref.get("descripcion", "")),
            "notas": notas,
            "notas_imagenes": imagenes,
        }
        # Solo se guarda si DeepL tradujo; si no, se reintenta la próxima vez.
        if get_settings().deepl_api_key.strip():
            referencias_collection().update_one({"_id": url}, {"$set": {"es": es}})

    return _borrador(
        nombre=_nombre_completo(ref),
        descripcion=es["descripcion"],
        genero=ref.get("genero", "unisex"),
        notas=es["notas"],
        imagenes=es["notas_imagenes"],
        imagen=ref.get("imagen_url", ""),
        perfume_url=url,
    )


def _borrador(
    *, nombre: str, descripcion: str, genero: Genero, notas: dict[str, list[str]],
    imagenes: dict[str, str], imagen: str, perfume_url: str,
) -> Borrador:
    salida, medias, base = (notas.get(c, []) for c in _NIVELES.values())
    return Borrador(
        nombre=nombre,
        descripcion=descripcion,
        genero=genero,
        notas_salida=salida,
        notas_medias=medias,
        notas_base=base,
        notas_imagenes=completar_imagenes_notas([*salida, *medias, *base], imagenes),
        imagen=imagen,
        perfume_url=perfume_url,
    )


# ---------- bookmarklet ----------


class NotaPagina(BaseModel):
    nombre: str = Field(min_length=1, max_length=80)
    imagen: str = Field(default="", max_length=500)


class PaginaIn(BaseModel):
    """Lo que el bookmarklet lee de la página de Fragrantica que la persona tiene abierta."""

    url: str = Field(max_length=500)
    nombre: str = Field(min_length=1, max_length=200)
    marca: str = Field(default="", max_length=120)
    genero: str = Field(default="", max_length=80)
    descripcion: str = Field(default="", max_length=8000)
    imagen: str = Field(default="", max_length=500)
    idioma: str = Field(default="en", max_length=10)
    notas: dict[Literal["top", "middle", "base"], list[NotaPagina]] = {}


def _https(url: str) -> str:
    return url if url.startswith("https://") else ""


@router.post("/desde-pagina", response_model=Borrador)
def desde_pagina(datos: PaginaIn) -> Borrador:
    notas_en = {
        _NIVELES[nivel]: [n.nombre.strip() for n in lista] for nivel, lista in datos.notas.items()
    }
    imagenes_pagina = {n.nombre.strip(): _https(n.imagen) for l in datos.notas.values() for n in l}
    if datos.idioma.lower().startswith("es"):
        # fragrantica.es: ya viene en español; la biblioteca propia tiene prioridad.
        notas = notas_en
        imagenes = {
            n: img for n, pag in imagenes_pagina.items()
            if (img := imagen_desde_espanol(n) or pag)
        }
        descripcion = datos.descripcion
    else:
        notas, imagenes = _traducir_piramide(notas_en, imagenes_pagina)
        descripcion = traducir_texto(datos.descripcion)

    marca = datos.marca.strip()
    base = _nombre_sin_marca(datos.nombre, marca)
    return _borrador(
        nombre=f"{base} {marca}".strip(),
        descripcion=descripcion,
        genero=_genero(datos.genero),
        notas=notas,
        imagenes=imagenes,
        imagen=_https(datos.imagen),
        perfume_url=datos.url,
    )
