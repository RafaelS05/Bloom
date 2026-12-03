"""Límite de solicitudes por IP para toda la API.

En Vercel cada request puede caer en una instancia distinta, así que el contador
no puede vivir en memoria: se guarda en Mongo (una ventana fija por minuto,
borrada sola por un índice TTL). Es la capa general; login y pedidos tienen
además sus límites propios, más estrictos.

Si Mongo falla, se deja pasar la solicitud (mejor eso que tumbar la tienda).
"""

import time
from datetime import datetime, timezone

from fastapi import Request
from fastapi.responses import JSONResponse
from pymongo import ReturnDocument
from pymongo.errors import PyMongoError
from starlette.concurrency import run_in_threadpool

from .db import asegurar_indices, limites_collection
from .seguridad import ip_cliente

VENTANA = 60  # segundos
# Solicitudes permitidas por IP en cada ventana. Holgado a propósito: en Costa
# Rica muchos celulares de la misma operadora salen a internet con la misma IP
# (CGNAT), y no queremos bloquear clientes reales. Un ataque de cientos por
# minuto igual queda cortado; pedidos y login tienen límites propios más duros.
LIMITES = {
    "lectura": 240,  # GET: ver catálogo, panel, pedidos
    "escritura": 60,  # POST/PUT/PATCH/DELETE
}


def _contar(clave: str) -> int:
    asegurar_indices()  # una vez por proceso (incluye el TTL de `limites`)
    doc = limites_collection().find_one_and_update(
        {"_id": clave},
        {"$inc": {"n": 1}, "$setOnInsert": {"creado": datetime.now(timezone.utc)}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
        projection={"n": 1},
    )
    return doc["n"]


async def limitar_solicitudes(request: Request, call_next):
    # El preflight de CORS no cuenta (lo manda el navegador solo).
    if request.method == "OPTIONS":
        return await call_next(request)

    tipo = "lectura" if request.method in ("GET", "HEAD") else "escritura"
    limite = LIMITES[tipo]
    ahora = time.time()
    ventana = int(ahora // VENTANA)
    clave = f"{tipo}:{ip_cliente(request)}:{ventana}"
    try:
        usadas = await run_in_threadpool(_contar, clave)
    except PyMongoError as exc:
        print(f"Límite de solicitudes sin Mongo ({type(exc).__name__}); se deja pasar")
        return await call_next(request)

    if usadas > limite:
        espera = max(1, int((ventana + 1) * VENTANA - ahora))
        if usadas == limite + 1:  # registra una vez por ventana, no cada request
            print(f"Límite superado: {clave} ({limite}/{VENTANA}s)")
        return JSONResponse(
            status_code=429,
            content={"detail": "Demasiadas solicitudes. Espera un momento e intenta de nuevo."},
            headers={"Retry-After": str(espera)},
        )

    respuesta = await call_next(request)
    respuesta.headers["X-RateLimit-Limit"] = str(limite)
    respuesta.headers["X-RateLimit-Remaining"] = str(max(0, limite - usadas))
    return respuesta
