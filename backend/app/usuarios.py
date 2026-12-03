"""Gestión de las personas con acceso al panel. Solo el rol "admin" entra aquí."""

from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException
from pymongo.errors import DuplicateKeyError

from .auth import perfil
from .db import asegurar_indices, usuarios_collection
from .models import PerfilOut, UsuarioCambiosIn, UsuarioNuevoIn
from .seguridad import hashear, solo_admin

router = APIRouter(prefix="/usuarios", tags=["usuarios"], dependencies=[Depends(solo_admin)])


def _oid(id: str) -> ObjectId:
    try:
        return ObjectId(id)
    except InvalidId:
        raise HTTPException(404, "Usuario no encontrado")


def _admins_activos(excepto: ObjectId) -> int:
    return usuarios_collection().count_documents(
        {"rol": "admin", "activo": True, "_id": {"$ne": excepto}}
    )


@router.get("", response_model=list[PerfilOut])
def listar() -> list[PerfilOut]:
    return [perfil(u) for u in usuarios_collection().find().sort("creado", 1)]


@router.post("", response_model=PerfilOut, status_code=201)
def crear(datos: UsuarioNuevoIn) -> PerfilOut:
    asegurar_indices()
    correo = datos.usuario.strip().lower()
    if "@" not in correo or " " in correo:
        raise HTTPException(422, "Escribe un correo válido")
    doc = {
        "usuario": correo,
        "nombre": datos.nombre.strip(),
        "rol": datos.rol,
        "password_hash": hashear(datos.password),
        "activo": True,
        "version_sesion": 0,
        "passkeys": [],
        "creado": datetime.now(timezone.utc),
    }
    try:
        doc["_id"] = usuarios_collection().insert_one(doc).inserted_id
    except DuplicateKeyError:
        raise HTTPException(409, "Ya existe una cuenta con ese correo")
    return perfil(doc)


@router.patch("/{id}", response_model=PerfilOut)
def cambiar(
    id: str, datos: UsuarioCambiosIn, yo: dict[str, Any] = Depends(solo_admin)
) -> PerfilOut:
    oid = _oid(id)
    objetivo = usuarios_collection().find_one({"_id": oid})
    if objetivo is None:
        raise HTTPException(404, "Usuario no encontrado")

    quita_admin = (datos.rol == "editor" or datos.activo is False) and objetivo["rol"] == "admin"
    if quita_admin and oid == yo["_id"]:
        raise HTTPException(422, "No puedes quitarte tu propio acceso de administrador")
    if quita_admin and _admins_activos(excepto=oid) == 0:
        raise HTTPException(422, "Debe quedar al menos un administrador activo")

    cambios: dict[str, Any] = {}
    cerrar_sesiones = False
    if datos.nombre is not None:
        cambios["nombre"] = datos.nombre.strip()
    if datos.rol is not None:
        cambios["rol"] = datos.rol
        cerrar_sesiones = True
    if datos.activo is not None:
        cambios["activo"] = datos.activo
        cerrar_sesiones = cerrar_sesiones or not datos.activo
    if datos.password:
        cambios["password_hash"] = hashear(datos.password)
        cerrar_sesiones = True
    if datos.quitar_passkeys:
        # Para cuando alguien pierde o cambia el celular.
        cambios["passkeys"] = []
        cerrar_sesiones = True

    operacion: dict[str, Any] = {"$set": cambios} if cambios else {}
    if cerrar_sesiones:
        operacion["$inc"] = {"version_sesion": 1}
    if not operacion:
        return perfil(objetivo)
    actualizado = usuarios_collection().find_one_and_update(
        {"_id": oid}, operacion, return_document=True
    )
    return perfil(actualizado)


@router.delete("/{id}", status_code=204)
def eliminar(id: str, yo: dict[str, Any] = Depends(solo_admin)) -> None:
    oid = _oid(id)
    if oid == yo["_id"]:
        raise HTTPException(422, "No puedes eliminar tu propia cuenta")
    objetivo = usuarios_collection().find_one({"_id": oid})
    if objetivo is None:
        raise HTTPException(404, "Usuario no encontrado")
    if objetivo["rol"] == "admin" and _admins_activos(excepto=oid) == 0:
        raise HTTPException(422, "Debe quedar al menos un administrador activo")
    usuarios_collection().delete_one({"_id": oid})
