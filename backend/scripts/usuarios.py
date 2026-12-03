"""Recuperar acceso al panel desde la terminal (usa MONGODB_URI / DB_NAME de backend/.env).

Uso (desde la carpeta backend):
    .venv\\Scripts\\python scripts\\usuarios.py listar
    .venv\\Scripts\\python scripts\\usuarios.py crear-admin correo@ejemplo.com "Nombre"
    .venv\\Scripts\\python scripts\\usuarios.py restablecer correo@ejemplo.com
        (pide una contraseña nueva, quita las passkeys y lo desbloquea)

La contraseña se escribe oculta, nunca va en el comando.
"""

import sys
from datetime import datetime, timezone
from getpass import getpass
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi import HTTPException  # noqa: E402

from app.db import asegurar_indices, intentos_collection, usuarios_collection  # noqa: E402
from app.seguridad import hashear  # noqa: E402


def _pedir_password() -> str:
    while True:
        p1 = getpass("Contraseña nueva: ")
        p2 = getpass("Repítela: ")
        if p1 != p2:
            print("No coinciden, intenta de nuevo.")
            continue
        try:
            return hashear(p1)
        except HTTPException as exc:
            print(exc.detail)


def main() -> None:
    if len(sys.argv) < 2:
        print(__doc__)
        return
    asegurar_indices()
    comando, args = sys.argv[1], sys.argv[2:]
    col = usuarios_collection()

    if comando == "listar":
        for u in col.find().sort("creado", 1):
            estado = "activo" if u.get("activo", True) else "DESACTIVADO"
            print(f"{u['usuario']:35} {u['rol']:7} {estado:12} passkeys: {len(u.get('passkeys', []))}")
    elif comando == "crear-admin" and args:
        correo = args[0].strip().lower()
        nombre = args[1] if len(args) > 1 else "Administrador"
        if col.find_one({"usuario": correo}):
            sys.exit("Ya existe; usa 'restablecer'.")
        col.insert_one(
            {
                "usuario": correo,
                "nombre": nombre,
                "rol": "admin",
                "password_hash": _pedir_password(),
                "activo": True,
                "version_sesion": 0,
                "passkeys": [],
                "creado": datetime.now(timezone.utc),
            }
        )
        print(f"Admin {correo} creado.")
    elif comando == "restablecer" and args:
        correo = args[0].strip().lower()
        if not col.find_one({"usuario": correo}):
            sys.exit("No existe ese usuario.")
        col.update_one(
            {"usuario": correo},
            {
                "$set": {"password_hash": _pedir_password(), "passkeys": [], "activo": True},
                "$inc": {"version_sesion": 1},
            },
        )
        intentos_collection().delete_many({"clave": f"u:{correo}"})
        print(f"{correo}: contraseña nueva, sin passkeys y desbloqueado.")
    else:
        print(__doc__)


if __name__ == "__main__":
    main()
