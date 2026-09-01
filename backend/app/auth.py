import hmac
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import get_settings
from .models import LoginIn, TokenOut

router = APIRouter(prefix="/auth", tags=["auth"])

_bearer = HTTPBearer(auto_error=False)


@router.post("/login", response_model=TokenOut)
def login(datos: LoginIn) -> TokenOut:
    s = get_settings()
    usuario_ok = hmac.compare_digest(datos.usuario, s.admin_user)
    password_ok = hmac.compare_digest(datos.password, s.admin_password)
    if not (usuario_ok and password_ok):
        raise HTTPException(status_code=401, detail="Credenciales incorrectas")
    payload = {
        "sub": datos.usuario,
        "exp": datetime.now(timezone.utc) + timedelta(hours=24),
    }
    token = jwt.encode(payload, s.jwt_secret, algorithm="HS256")
    return TokenOut(token=token)


def admin_required(
    cred: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> str:
    if cred is None:
        raise HTTPException(status_code=401, detail="Falta el token")
    try:
        payload = jwt.decode(cred.credentials, get_settings().jwt_secret, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Sesión expirada")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")
    return payload["sub"]


def admin_optional(
    cred: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> bool:
    if cred is None:
        return False
    try:
        jwt.decode(cred.credentials, get_settings().jwt_secret, algorithms=["HS256"])
        return True
    except jwt.InvalidTokenError:
        return False
