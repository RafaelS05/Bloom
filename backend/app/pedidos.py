"""Pedidos de la tienda.

La tienda manda el pedido por WhatsApp como siempre y, en paralelo, guarda una
copia aquí para verlo y filtrarlo en el panel. Crear es público (lo hace el
cliente), con límite por IP; ver y cambiar el estado requiere sesión.
"""

import re
from datetime import datetime, timedelta, timezone
from typing import Any

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException, Request

from .db import (
    asegurar_indices,
    intentos_collection,
    pedidos_collection,
    perfumes_collection,
)
from .models import PedidoCambiosIn, PedidoIn, PedidoOut
from .seguridad import ip_cliente, sesion_requerida, solo_admin

router = APIRouter(prefix="/pedidos", tags=["pedidos"])

MAX_PEDIDOS_IP = 5  # por IP cada 15 minutos (evita que llenen la base con basura)


def _a_pedido_out(doc: dict[str, Any]) -> PedidoOut:
    doc["id"] = str(doc.pop("_id"))
    return PedidoOut(**doc)


def _oid(id: str) -> ObjectId:
    try:
        return ObjectId(id)
    except InvalidId:
        raise HTTPException(404, "Pedido no encontrado")


@router.post("", status_code=201)
def crear(pedido: PedidoIn, request: Request) -> dict[str, str]:
    asegurar_indices()
    ip = ip_cliente(request)
    ahora = datetime.now(timezone.utc)
    clave = f"pedido:{ip}"
    recientes = intentos_collection().count_documents(
        {"clave": clave, "fecha": {"$gte": ahora - timedelta(minutes=15)}}
    )
    if recientes >= MAX_PEDIDOS_IP:
        raise HTTPException(429, "Demasiados pedidos seguidos. Intenta en unos minutos.")
    intentos_collection().insert_one({"clave": clave, "fecha": ahora})

    if pedido.envio and (not pedido.metodo_envio or len(pedido.direccion.strip()) < 10):
        raise HTTPException(422, "Falta el método o la dirección de envío")

    # Nombre y precio salen de la base (no se confía en lo que manda el navegador).
    ids = []
    for item in pedido.items:
        try:
            ids.append(ObjectId(item.perfume_id))
        except InvalidId:
            pass
    perfumes = {str(p["_id"]): p for p in perfumes_collection().find({"_id": {"$in": ids}})}
    agotados = [p.get("nombre", "") for p in perfumes.values() if not p.get("disponible", True)]
    if agotados:
        raise HTTPException(422, f"Agotado: {', '.join(agotados)}. Quítalo del pedido.")
    items = []
    for item in pedido.items:
        p = perfumes.get(item.perfume_id)
        nombre = (
            " - ".join(x for x in (p.get("nombre", ""), p.get("marca", "")) if x)
            if p
            else item.nombre.strip() or "Perfume eliminado"
        )
        items.append(
            {
                "perfume_id": item.perfume_id,
                "nombre": nombre,
                "cantidad": item.cantidad,
                "precio_unitario": float(p.get("precio") or 0) if p else 0.0,
            }
        )

    doc = {
        "creado": ahora,
        "nombre": pedido.nombre.strip(),
        "celular": re.sub(r"\D", "", pedido.celular)[:15],
        "pago": pedido.pago,
        "envio": pedido.envio,
        "metodo_envio": pedido.metodo_envio if pedido.envio else None,
        "direccion": pedido.direccion.strip() if pedido.envio else "",
        "items": items,
        "total": sum(i["precio_unitario"] * i["cantidad"] for i in items),
        "estado": "nuevo",
        "actualizado_por": "",
    }
    resultado = pedidos_collection().insert_one(doc)
    return {"id": str(resultado.inserted_id)}


@router.get("", response_model=list[PedidoOut], dependencies=[Depends(sesion_requerida)])
def listar(limite: int = 500) -> list[PedidoOut]:
    limite = max(1, min(limite, 1000))
    docs = pedidos_collection().find().sort("creado", -1).limit(limite)
    return [_a_pedido_out(d) for d in docs]


@router.patch("/{id}", response_model=PedidoOut)
def cambiar_estado(
    id: str, datos: PedidoCambiosIn, usuario: dict[str, Any] = Depends(sesion_requerida)
) -> PedidoOut:
    doc = pedidos_collection().find_one_and_update(
        {"_id": _oid(id)},
        {
            "$set": {
                "estado": datos.estado,
                "actualizado_por": usuario.get("nombre") or usuario["usuario"],
            }
        },
        return_document=True,
    )
    if doc is None:
        raise HTTPException(404, "Pedido no encontrado")
    return _a_pedido_out(doc)


@router.delete("/{id}", status_code=204, dependencies=[Depends(solo_admin)])
def eliminar(id: str) -> None:
    if pedidos_collection().delete_one({"_id": _oid(id)}).deleted_count == 0:
        raise HTTPException(404, "Pedido no encontrado")
