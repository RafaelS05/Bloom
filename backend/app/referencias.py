"""Autocompletado del panel admin a partir de PerfumAPI (datos de Fragrantica).

- PerfumAPI (https://github.com/seccaz/PerfumAPI) se usa para buscar por nombre o marca.
  La instancia pública es lenta al despertar y tiene pocos perfumes, así que todo lo que
  devuelve se guarda en la colección `referencias`.
- Las notas llegan solo como texto. `notas_imagenes` y la colección `notas` permiten asociar
  una imagen a cada nota (por nombre) cuando haya una fuente para ellas.
"""

import re
import unicodedata
from datetime import datetime, timezone
from typing import Any
from urllib.parse import quote

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from pymongo import UpdateOne

from .auth import admin_required
from .db import notas_collection, referencias_collection
from .models import Genero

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


def normalizar(texto: str) -> str:
    """Clave para comparar notas: sin tildes, minúsculas y espacios simples."""
    sin_tildes = unicodedata.normalize("NFKD", texto)
    sin_tildes = "".join(c for c in sin_tildes if not unicodedata.combining(c))
    return " ".join(sin_tildes.lower().split())


def _genero(texto: str | None) -> Genero:
    t = (texto or "").lower()
    if "women and men" in t or "unisex" in t:
        return "unisex"
    if "women" in t:
        return "femenino"
    if "men" in t:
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
    """Devuelve {nota: imagen} para las notas dadas, usando el mapa recibido y la colección `notas`."""
    por_clave = {normalizar(n): url for n, url in conocidas.items() if url}
    faltan = {normalizar(n) for n in notas if normalizar(n) not in por_clave}
    if faltan:
        for doc in notas_collection().find({"_id": {"$in": list(faltan)}}):
            por_clave[doc["_id"]] = doc["imagen"]
    return {n: por_clave[normalizar(n)] for n in notas if normalizar(n) in por_clave}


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
    """Arma el borrador del formulario con un resultado de /buscar (ya guardado en caché)."""
    url = datos.perfume_url.strip()
    ref = referencias_collection().find_one({"_id": url})
    if ref is None:
        raise HTTPException(status_code=404, detail="Perfume no encontrado; vuelve a buscarlo")

    notas = ref.get("notas") or {}
    salida, medias, base = (notas.get(c, []) for c in _NIVELES.values())
    return Borrador(
        nombre=_nombre_completo(ref),
        descripcion=ref.get("descripcion", ""),
        genero=ref.get("genero", "unisex"),
        notas_salida=salida,
        notas_medias=medias,
        notas_base=base,
        notas_imagenes=completar_imagenes_notas(
            [*salida, *medias, *base], ref.get("notas_imagenes") or {}
        ),
        imagen=ref.get("imagen_url", ""),
        perfume_url=url,
    )
