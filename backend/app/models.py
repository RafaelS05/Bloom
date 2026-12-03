from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

Genero = Literal["masculino", "femenino", "unisex"]
Rol = Literal["admin", "editor"]


class PerfumeIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=120)
    marca: str = Field(default="", max_length=80)
    descripcion: str = ""
    notas_salida: list[str] = []
    notas_medias: list[str] = []
    notas_base: list[str] = []
    # Nombre de nota -> URL de su imagen (Fragrantica). Se completa al guardar.
    notas_imagenes: dict[str, str] = {}
    # En colones; 0 = "Precio a consultar"
    precio: float = Field(default=0, ge=0)
    genero: Genero = "unisex"
    imagen: str = ""  # data-URI base64 o URL https:// (p. ej. foto importada de Fragrantica)
    disponible: bool = True


class PerfumeOut(PerfumeIn):
    id: str
    creado_en: datetime
    # Auditoría: quién lo guardó por última vez (lo pone el servidor)
    actualizado_por: str = ""
    actualizado_en: datetime | None = None


class LoginIn(BaseModel):
    usuario: str = Field(max_length=120)
    password: str = Field(max_length=200)


class PasskeyOut(BaseModel):
    id: str
    nombre: str
    creada: datetime
    ultimo_uso: datetime | None = None


class PerfilOut(BaseModel):
    id: str
    usuario: str
    nombre: str
    rol: Rol
    activo: bool = True
    passkeys: list[PasskeyOut] = []


class LoginOut(BaseModel):
    """O trae `token` (sesión lista) o `requiere_2fa` con lo necesario para la passkey."""
    token: str | None = None
    usuario: PerfilOut | None = None
    requiere_2fa: bool = False
    token_2fa: str | None = None
    reto_id: str | None = None
    opciones: dict | None = None


class SegundoFactorIn(BaseModel):
    token_2fa: str
    reto_id: str
    credencial: dict


class EntrarPasskeyIn(BaseModel):
    reto_id: str
    credencial: dict


class OpcionesPasskeyOut(BaseModel):
    reto_id: str
    opciones: dict


class PasskeyIn(BaseModel):
    reto_id: str
    credencial: dict
    nombre: str = Field(default="", max_length=40)


class CambioPasswordIn(BaseModel):
    actual: str = Field(max_length=200)
    nueva: str = Field(max_length=200)


class UsuarioNuevoIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=60)
    usuario: str = Field(min_length=3, max_length=120)
    password: str = Field(max_length=200)
    rol: Rol = "editor"


class UsuarioCambiosIn(BaseModel):
    nombre: str | None = Field(default=None, min_length=1, max_length=60)
    rol: Rol | None = None
    activo: bool | None = None
    password: str | None = Field(default=None, max_length=200)
    quitar_passkeys: bool = False


EstadoPedido = Literal["nuevo", "confirmado", "entregado", "cancelado"]
MetodoEnvio = Literal["correos", "encomienda", "mensajero"]


class ItemPedidoIn(BaseModel):
    perfume_id: str = Field(max_length=40)
    # Solo se usa si el perfume ya no existe; si existe, nombre y precio salen de la base
    nombre: str = Field(default="", max_length=200)
    cantidad: int = Field(ge=1, le=99)


class PedidoIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=80)
    celular: str = Field(min_length=8, max_length=20)
    pago: Literal["contado", "credito"] = "contado"
    envio: bool = False
    metodo_envio: MetodoEnvio | None = None
    direccion: str = Field(default="", max_length=300)
    items: list[ItemPedidoIn] = Field(min_length=1, max_length=50)


class ItemPedidoOut(BaseModel):
    perfume_id: str
    nombre: str
    cantidad: int
    precio_unitario: float = 0


class PedidoOut(BaseModel):
    id: str
    creado: datetime
    nombre: str
    celular: str
    pago: str
    envio: bool
    metodo_envio: str | None = None
    direccion: str = ""
    items: list[ItemPedidoOut]
    total: float = 0
    estado: EstadoPedido = "nuevo"
    actualizado_por: str = ""


class PedidoCambiosIn(BaseModel):
    estado: EstadoPedido
