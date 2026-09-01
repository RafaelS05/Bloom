from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException

from .auth import admin_optional, admin_required
from .db import perfumes_collection
from .models import PerfumeIn, PerfumeOut

router = APIRouter(prefix="/perfumes", tags=["perfumes"])


def _a_perfume_out(doc: dict[str, Any]) -> PerfumeOut:
    doc["id"] = str(doc.pop("_id"))
    return PerfumeOut(**doc)


def _object_id(id: str) -> ObjectId:
    try:
        return ObjectId(id)
    except InvalidId:
        raise HTTPException(status_code=404, detail="Perfume no encontrado")


@router.get("", response_model=list[PerfumeOut])
def listar(todos: bool = False, es_admin: bool = Depends(admin_optional)) -> list[PerfumeOut]:
    filtro = {} if (todos and es_admin) else {"disponible": True}
    docs = perfumes_collection().find(filtro).sort("creado_en", -1)
    return [_a_perfume_out(d) for d in docs]


@router.get("/{id}", response_model=PerfumeOut)
def detalle(id: str) -> PerfumeOut:
    doc = perfumes_collection().find_one({"_id": _object_id(id)})
    if doc is None:
        raise HTTPException(status_code=404, detail="Perfume no encontrado")
    return _a_perfume_out(doc)


@router.post("", response_model=PerfumeOut, status_code=201, dependencies=[Depends(admin_required)])
def crear(perfume: PerfumeIn) -> PerfumeOut:
    doc = perfume.model_dump()
    doc["creado_en"] = datetime.now(timezone.utc)
    resultado = perfumes_collection().insert_one(doc)
    doc["_id"] = resultado.inserted_id
    return _a_perfume_out(doc)


@router.put("/{id}", response_model=PerfumeOut, dependencies=[Depends(admin_required)])
def actualizar(id: str, perfume: PerfumeIn) -> PerfumeOut:
    doc = perfumes_collection().find_one_and_update(
        {"_id": _object_id(id)},
        {"$set": perfume.model_dump()},
        return_document=True,
    )
    if doc is None:
        raise HTTPException(status_code=404, detail="Perfume no encontrado")
    return _a_perfume_out(doc)


@router.delete("/{id}", status_code=204, dependencies=[Depends(admin_required)])
def eliminar(id: str) -> None:
    resultado = perfumes_collection().delete_one({"_id": _object_id(id)})
    if resultado.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Perfume no encontrado")
