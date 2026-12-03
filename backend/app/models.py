from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

Genero = Literal["masculino", "femenino", "unisex"]


class PerfumeIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=120)
    descripcion: str = ""
    notas_salida: list[str] = []
    notas_medias: list[str] = []
    notas_base: list[str] = []
    # Nombre de nota -> URL de su imagen (Fragrantica). Se completa al guardar.
    notas_imagenes: dict[str, str] = {}
    # Ya no se muestra al público ("precio a consultar"); queda por si vuelve a usarse
    precio: float = Field(default=0, ge=0)
    genero: Genero = "unisex"
    imagen: str = ""  # data-URI base64 o URL https:// (p. ej. foto importada de Fragrantica)
    disponible: bool = True


class PerfumeOut(PerfumeIn):
    id: str
    creado_en: datetime


class LoginIn(BaseModel):
    usuario: str
    password: str


class TokenOut(BaseModel):
    token: str
