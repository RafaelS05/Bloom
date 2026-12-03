"""Contraseñas con hash, límite de intentos, tokens de sesión y roles.

Roles:
- "admin": todo, incluida la gestión de usuarios.
- "editor": maneja el catálogo (perfumes e importaciones), no ve ni cambia usuarios.
Mongo no tiene RLS como Postgres: el control de acceso se hace aquí, en la API,
que es la única que tiene la URI de la base de datos.
"""

from datetime import datetime, timedelta, timezone
from typing import Any, Literal

import bcrypt
import jwt
from bson import ObjectId
from bson.errors import InvalidId
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import get_settings
from .db import asegurar_indices, intentos_collection, usuarios_collection

Rol = Literal["admin", "editor"]

MAX_FALLOS_USUARIO = 5  # por cuenta, en 15 minutos
MAX_FALLOS_IP = 20  # por IP, en 15 minutos
DURACION_SESION = timedelta(hours=12)
DURACION_2FA = timedelta(minutes=5)

_bearer = HTTPBearer(auto_error=False)
# Hash "de mentira" para que un usuario inexistente tarde lo mismo que uno real
# (así no se puede adivinar qué correos existen midiendo el tiempo).
_HASH_FALSO = bcrypt.hashpw(b"bloom-no-existe", bcrypt.gensalt())


# ---------- contraseñas ----------

def validar_password(password: str) -> str:
    password = password.strip()
    if len(password) < 8:
        raise HTTPException(422, "La contraseña debe tener al menos 8 caracteres")
    if len(password.encode()) > 72:  # límite de bcrypt
        raise HTTPException(422, "La contraseña es demasiado larga (máximo 72 caracteres)")
    return password


def hashear(password: str) -> str:
    return bcrypt.hashpw(validar_password(password).encode(), bcrypt.gensalt(12)).decode()


def verificar_password(password: str, hash_guardado: str | None) -> bool:
    candidato = password.strip().encode()[:72]
    if not hash_guardado:
        bcrypt.checkpw(candidato, _HASH_FALSO)
        return False
    return bcrypt.checkpw(candidato, hash_guardado.encode())


# ---------- límite de intentos ----------

def ip_cliente(request: Request) -> str:
    # En Vercel la IP real del visitante llega en x-forwarded-for / x-real-ip.
    reenviada = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    return reenviada or request.headers.get("x-real-ip") or (
        request.client.host if request.client else "desconocida"
    )


def _desde() -> datetime:
    return datetime.now(timezone.utc) - timedelta(minutes=15)


def revisar_bloqueo(usuario: str | None, ip: str) -> None:
    """`usuario` None = intento sin correo (entrar solo con passkey): cuenta solo la IP."""
    asegurar_indices()
    col = intentos_collection()
    fallos_usuario = (
        col.count_documents({"clave": f"u:{usuario}", "fecha": {"$gte": _desde()}})
        if usuario
        else 0
    )
    fallos_ip = col.count_documents({"clave": f"ip:{ip}", "fecha": {"$gte": _desde()}})
    if fallos_usuario >= MAX_FALLOS_USUARIO or fallos_ip >= MAX_FALLOS_IP:
        raise HTTPException(
            429, "Demasiados intentos fallidos. Espera 15 minutos e intenta de nuevo."
        )


def registrar_fallo(usuario: str | None, ip: str) -> None:
    ahora = datetime.now(timezone.utc)
    docs = [{"clave": f"ip:{ip}", "fecha": ahora}]
    if usuario:
        docs.append({"clave": f"u:{usuario}", "fecha": ahora})
    intentos_collection().insert_many(docs)


def limpiar_fallos(usuario: str) -> None:
    intentos_collection().delete_many({"clave": f"u:{usuario}"})


# ---------- tokens ----------

def emitir_token(usuario: dict[str, Any], tipo: str = "sesion") -> str:
    duracion = DURACION_SESION if tipo == "sesion" else DURACION_2FA
    payload = {
        "sub": str(usuario["_id"]),
        "rol": usuario["rol"],
        "v": usuario.get("version_sesion", 0),
        "tipo": tipo,
        "exp": datetime.now(timezone.utc) + duracion,
    }
    return jwt.encode(payload, get_settings().jwt_secret, algorithm="HS256")


def leer_token(token: str, tipo: str = "sesion") -> dict[str, Any]:
    """Valida el token y devuelve el usuario vigente de la base de datos."""
    try:
        payload = jwt.decode(token, get_settings().jwt_secret, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Sesión expirada")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Token inválido")
    if payload.get("tipo") != tipo:
        raise HTTPException(401, "Token inválido")
    try:
        oid = ObjectId(payload.get("sub"))
    except (InvalidId, TypeError):
        raise HTTPException(401, "Token inválido")
    usuario = usuarios_collection().find_one({"_id": oid})
    # Desactivar a alguien o cambiarle la contraseña sube `version_sesion` y
    # cierra todas sus sesiones abiertas.
    if (
        usuario is None
        or not usuario.get("activo", True)
        or usuario.get("version_sesion", 0) != payload.get("v")
    ):
        raise HTTPException(401, "Sesión expirada")
    return usuario


def sesion_requerida(
    cred: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> dict[str, Any]:
    """Cualquier persona con acceso al panel (admin o editor)."""
    if cred is None:
        raise HTTPException(401, "Falta el token")
    return leer_token(cred.credentials)


def solo_admin(usuario: dict[str, Any] = Depends(sesion_requerida)) -> dict[str, Any]:
    if usuario.get("rol") != "admin":
        raise HTTPException(403, "Solo un administrador puede hacer esto")
    return usuario


def sesion_opcional(
    cred: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> bool:
    if cred is None:
        return False
    try:
        leer_token(cred.credentials)
        return True
    except HTTPException:
        return False
