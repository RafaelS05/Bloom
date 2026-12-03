"""Login con contraseña + segundo factor con passkey (Face ID, huella o PIN del equipo).

Flujo:
1. POST /auth/login con correo y contraseña.
   - Sin passkeys registradas -> devuelve el token de sesión.
   - Con passkeys -> devuelve `requiere_2fa` + opciones WebAuthn; el navegador
     pide Face ID / huella y manda la firma a POST /auth/2fa, que da el token.
   - O directo con la passkey, sin correo ni contraseña
     (POST /auth/passkey/opciones + POST /auth/passkey/entrar): la passkey ya es
     dos factores en uno (el celular que la guarda + la cara/huella/PIN).
2. Ya dentro, cada persona puede registrar passkeys en sus dispositivos
   (POST /auth/passkeys/opciones y POST /auth/passkeys).
"""

import hmac
import json
import secrets
from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Request
from webauthn import (
    generate_authentication_options,
    generate_registration_options,
    options_to_json,
    verify_authentication_response,
    verify_registration_response,
)
from webauthn.helpers import base64url_to_bytes, bytes_to_base64url
from webauthn.helpers.exceptions import WebAuthnException
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    PublicKeyCredentialDescriptor,
    ResidentKeyRequirement,
    UserVerificationRequirement,
)

from .config import get_settings
from .db import asegurar_indices, retos_collection, usuarios_collection
from .models import (
    CambioPasswordIn,
    EntrarPasskeyIn,
    LoginIn,
    LoginOut,
    OpcionesPasskeyOut,
    PasskeyIn,
    PerfilOut,
    SegundoFactorIn,
)
from .seguridad import (
    emitir_token,
    hashear,
    ip_cliente,
    leer_token,
    limpiar_fallos,
    registrar_fallo,
    revisar_bloqueo,
    sesion_requerida,
    verificar_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])

MAX_PASSKEYS = 10

def perfil(usuario: dict[str, Any]) -> PerfilOut:
    return PerfilOut(
        id=str(usuario["_id"]),
        usuario=usuario["usuario"],
        nombre=usuario.get("nombre", ""),
        rol=usuario["rol"],
        activo=usuario.get("activo", True),
        passkeys=[
            {k: p.get(k) for k in ("id", "nombre", "creada", "ultimo_uso")}
            for p in usuario.get("passkeys", [])
        ],
    )


def _crear_primer_admin(usuario: str, password: str) -> None:
    """Si todavía no hay usuarios, ADMIN_USER / ADMIN_PASSWORD crean el primer admin.

    Después de eso esas variables ya no dan acceso: la contraseña vive solo
    como hash en la base de datos.
    """
    s = get_settings()
    if not (s.admin_user and s.admin_password):
        return
    if usuarios_collection().count_documents({}, limit=1):
        return
    usuario_ok = hmac.compare_digest(usuario.encode(), s.admin_user.strip().lower().encode())
    password_ok = hmac.compare_digest(password.strip().encode(), s.admin_password.strip().encode())
    if usuario_ok and password_ok:
        usuarios_collection().insert_one(
            {
                "usuario": usuario,
                "nombre": "Administrador",
                "rol": "admin",
                "password_hash": hashear(password),
                "activo": True,
                "version_sesion": 0,
                "passkeys": [],
                "creado": datetime.now(timezone.utc),
            }
        )


# ---------- retos WebAuthn (un solo uso) ----------

def _guardar_reto(reto: bytes, usuario_id: ObjectId | None, tipo: str) -> str:
    reto_id = secrets.token_urlsafe(16)
    retos_collection().insert_one(
        {
            "_id": reto_id,
            "reto": bytes_to_base64url(reto),
            "usuario_id": usuario_id,
            "tipo": tipo,
            "creado": datetime.now(timezone.utc),
        }
    )
    return reto_id


def _tomar_reto(reto_id: str, usuario_id: ObjectId | None, tipo: str) -> bytes | None:
    doc = retos_collection().find_one_and_delete(
        {"_id": reto_id, "usuario_id": usuario_id, "tipo": tipo}
    )
    return base64url_to_bytes(doc["reto"]) if doc else None


def _opciones_login(usuario: dict[str, Any]) -> tuple[str, dict]:
    s = get_settings()
    opciones = generate_authentication_options(
        rp_id=s.rp_id,
        allow_credentials=[
            PublicKeyCredentialDescriptor(id=base64url_to_bytes(p["id"]))
            for p in usuario.get("passkeys", [])
        ],
        user_verification=UserVerificationRequirement.REQUIRED,
    )
    reto_id = _guardar_reto(opciones.challenge, usuario["_id"], "login")
    return reto_id, json.loads(options_to_json(opciones))


# ---------- login ----------

@router.post("/login", response_model=LoginOut)
def login(datos: LoginIn, request: Request) -> LoginOut:
    asegurar_indices()
    # Correo sin espacios ni mayúsculas (el celular suele poner la primera en mayúscula).
    correo = datos.usuario.strip().lower()
    ip = ip_cliente(request)
    revisar_bloqueo(correo, ip)
    _crear_primer_admin(correo, datos.password)

    usuario = usuarios_collection().find_one({"usuario": correo})
    password_ok = verificar_password(datos.password, usuario and usuario.get("password_hash"))
    if not password_ok or not usuario or not usuario.get("activo", True):
        registrar_fallo(correo, ip)
        raise HTTPException(401, "Correo o contraseña incorrectos")

    if usuario.get("passkeys"):
        reto_id, opciones = _opciones_login(usuario)
        return LoginOut(
            requiere_2fa=True,
            token_2fa=emitir_token(usuario, tipo="2fa"),
            reto_id=reto_id,
            opciones=opciones,
        )
    limpiar_fallos(correo)
    return LoginOut(token=emitir_token(usuario), usuario=perfil(usuario))


@router.post("/2fa", response_model=LoginOut)
def segundo_factor(datos: SegundoFactorIn, request: Request) -> LoginOut:
    usuario = leer_token(datos.token_2fa, tipo="2fa")
    ip = ip_cliente(request)
    revisar_bloqueo(usuario["usuario"], ip)

    reto = _tomar_reto(datos.reto_id, usuario["_id"], "login")
    passkey = next(
        (p for p in usuario.get("passkeys", []) if p["id"] == datos.credencial.get("id")),
        None,
    )
    if reto is None or passkey is None:
        registrar_fallo(usuario["usuario"], ip)
        raise HTTPException(401, "No se pudo verificar. Intenta de nuevo.")
    if not _verificar_firma(usuario, passkey, datos.credencial, reto):
        registrar_fallo(usuario["usuario"], ip)
        raise HTTPException(401, "No se pudo verificar. Intenta de nuevo.")
    limpiar_fallos(usuario["usuario"])
    return LoginOut(token=emitir_token(usuario), usuario=perfil(usuario))


def _verificar_firma(
    usuario: dict[str, Any], passkey: dict[str, Any], credencial: dict, reto: bytes
) -> bool:
    """Comprueba la firma de la passkey y actualiza su contador y último uso."""
    s = get_settings()
    try:
        verificado = verify_authentication_response(
            credential=credencial,
            expected_challenge=reto,
            expected_rp_id=s.rp_id,
            expected_origin=s.origenes,
            credential_public_key=base64url_to_bytes(passkey["clave_publica"]),
            credential_current_sign_count=passkey.get("contador", 0),
            require_user_verification=True,
        )
    except WebAuthnException as exc:
        print(f"Passkey rechazada para {usuario['usuario']}: {exc}")
        return False
    usuarios_collection().update_one(
        {"_id": usuario["_id"], "passkeys.id": passkey["id"]},
        {
            "$set": {
                "passkeys.$.contador": verificado.new_sign_count,
                "passkeys.$.ultimo_uso": datetime.now(timezone.utc),
            }
        },
    )
    return True


@router.post("/passkey/opciones", response_model=OpcionesPasskeyOut)
def opciones_entrar_con_passkey(request: Request) -> OpcionesPasskeyOut:
    """Reto para entrar sin correo: el celular ofrece las passkeys que tenga de Bloom."""
    asegurar_indices()
    revisar_bloqueo(None, ip_cliente(request))
    opciones = generate_authentication_options(
        rp_id=get_settings().rp_id,
        user_verification=UserVerificationRequirement.REQUIRED,
    )
    reto_id = _guardar_reto(opciones.challenge, None, "entrar")
    return OpcionesPasskeyOut(reto_id=reto_id, opciones=json.loads(options_to_json(opciones)))


@router.post("/passkey/entrar", response_model=LoginOut)
def entrar_con_passkey(datos: EntrarPasskeyIn, request: Request) -> LoginOut:
    ip = ip_cliente(request)
    revisar_bloqueo(None, ip)
    reto = _tomar_reto(datos.reto_id, None, "entrar")
    cred_id = datos.credencial.get("id")
    usuario = (
        usuarios_collection().find_one({"passkeys.id": cred_id})
        if isinstance(cred_id, str) and cred_id
        else None
    )
    passkey = next((p for p in (usuario or {}).get("passkeys", []) if p["id"] == cred_id), None)
    if reto is None or usuario is None or passkey is None:
        registrar_fallo(None, ip)
        raise HTTPException(401, "No reconocimos este dispositivo. Entra con tu correo y contraseña.")
    # Si el celular manda el identificador de la cuenta, debe coincidir.
    user_handle = (datos.credencial.get("response") or {}).get("userHandle")
    if user_handle and user_handle != usuario.get("webauthn_id"):
        registrar_fallo(None, ip)
        raise HTTPException(401, "No se pudo verificar. Intenta de nuevo.")
    if not usuario.get("activo", True):
        registrar_fallo(usuario["usuario"], ip)
        raise HTTPException(401, "Tu acceso está desactivado. Habla con el administrador.")
    revisar_bloqueo(usuario["usuario"], ip)
    if not _verificar_firma(usuario, passkey, datos.credencial, reto):
        registrar_fallo(usuario["usuario"], ip)
        raise HTTPException(401, "No se pudo verificar. Intenta de nuevo.")
    limpiar_fallos(usuario["usuario"])
    return LoginOut(token=emitir_token(usuario), usuario=perfil(usuario))


# ---------- mi cuenta ----------

@router.get("/yo", response_model=PerfilOut)
def yo(usuario: dict[str, Any] = Depends(sesion_requerida)) -> PerfilOut:
    return perfil(usuario)


@router.post("/password", response_model=LoginOut)
def cambiar_password(
    datos: CambioPasswordIn, request: Request, usuario: dict[str, Any] = Depends(sesion_requerida)
) -> LoginOut:
    ip = ip_cliente(request)
    revisar_bloqueo(usuario["usuario"], ip)
    if not verificar_password(datos.actual, usuario.get("password_hash")):
        registrar_fallo(usuario["usuario"], ip)
        raise HTTPException(401, "La contraseña actual no es correcta")
    # Sube la versión: se cierran las sesiones abiertas en otros dispositivos.
    actualizado = usuarios_collection().find_one_and_update(
        {"_id": usuario["_id"]},
        {"$set": {"password_hash": hashear(datos.nueva)}, "$inc": {"version_sesion": 1}},
        return_document=True,
    )
    return LoginOut(token=emitir_token(actualizado), usuario=perfil(actualizado))


@router.post("/passkeys/opciones", response_model=OpcionesPasskeyOut)
def opciones_passkey(usuario: dict[str, Any] = Depends(sesion_requerida)) -> OpcionesPasskeyOut:
    s = get_settings()
    if len(usuario.get("passkeys", [])) >= MAX_PASSKEYS:
        raise HTTPException(422, f"Máximo {MAX_PASSKEYS} dispositivos por persona")
    webauthn_id = usuario.get("webauthn_id")
    if not webauthn_id:
        webauthn_id = bytes_to_base64url(secrets.token_bytes(32))
        usuarios_collection().update_one(
            {"_id": usuario["_id"]}, {"$set": {"webauthn_id": webauthn_id}}
        )
    opciones = generate_registration_options(
        rp_id=s.rp_id,
        rp_name="Bloom Perfumes",
        user_name=usuario["usuario"],
        user_id=base64url_to_bytes(webauthn_id),
        user_display_name=usuario.get("nombre") or usuario["usuario"],
        authenticator_selection=AuthenticatorSelectionCriteria(
            resident_key=ResidentKeyRequirement.PREFERRED,
            user_verification=UserVerificationRequirement.REQUIRED,
        ),
        exclude_credentials=[
            PublicKeyCredentialDescriptor(id=base64url_to_bytes(p["id"]))
            for p in usuario.get("passkeys", [])
        ],
    )
    reto_id = _guardar_reto(opciones.challenge, usuario["_id"], "registro")
    return OpcionesPasskeyOut(reto_id=reto_id, opciones=json.loads(options_to_json(opciones)))


@router.post("/passkeys", response_model=PerfilOut)
def registrar_passkey(
    datos: PasskeyIn, usuario: dict[str, Any] = Depends(sesion_requerida)
) -> PerfilOut:
    s = get_settings()
    reto = _tomar_reto(datos.reto_id, usuario["_id"], "registro")
    if reto is None:
        raise HTTPException(400, "El registro tardó demasiado. Intenta de nuevo.")
    try:
        verificado = verify_registration_response(
            credential=datos.credencial,
            expected_challenge=reto,
            expected_rp_id=s.rp_id,
            expected_origin=s.origenes,
            require_user_verification=True,
        )
    except WebAuthnException as exc:
        print(f"Registro de passkey rechazado para {usuario['usuario']}: {exc}")
        raise HTTPException(400, "No se pudo registrar el dispositivo")
    passkey = {
        "id": bytes_to_base64url(verificado.credential_id),
        "clave_publica": bytes_to_base64url(verificado.credential_public_key),
        "contador": verificado.sign_count,
        "nombre": datos.nombre.strip() or "Mi dispositivo",
        "creada": datetime.now(timezone.utc),
        "ultimo_uso": None,
    }
    actualizado = usuarios_collection().find_one_and_update(
        {"_id": usuario["_id"], "passkeys.id": {"$ne": passkey["id"]}},
        {"$push": {"passkeys": passkey}},
        return_document=True,
    )
    if actualizado is None:
        raise HTTPException(409, "Ese dispositivo ya está registrado")
    return perfil(actualizado)


@router.delete("/passkeys/{passkey_id}", response_model=PerfilOut)
def quitar_passkey(
    passkey_id: str, usuario: dict[str, Any] = Depends(sesion_requerida)
) -> PerfilOut:
    actualizado = usuarios_collection().find_one_and_update(
        {"_id": usuario["_id"]},
        {"$pull": {"passkeys": {"id": passkey_id}}},
        return_document=True,
    )
    return perfil(actualizado)
