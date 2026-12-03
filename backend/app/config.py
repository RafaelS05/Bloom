from functools import lru_cache
from urllib.parse import urlparse

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    mongodb_uri: str = "mongodb://localhost:27017"
    db_name: str = "bloom"
    # Solo sirven para crear el PRIMER administrador (cuando la colección
    # `usuarios` está vacía). Después se pueden borrar de Vercel.
    admin_user: str = ""
    admin_password: str = ""
    jwt_secret: str = "cambiame-en-produccion"
    frontend_url: str = "*"
    deepl_api_key: str = ""  # opcional: traduce descripciones al español

    # Passkeys (Face ID / huella). Por defecto salen de FRONTEND_URL.
    webauthn_rp_id: str = ""
    webauthn_origenes: str = ""  # separados por coma

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def rp_id(self) -> str:
        """Dominio al que quedan atadas las passkeys (el del frontend)."""
        if self.webauthn_rp_id:
            return self.webauthn_rp_id.strip()
        host = urlparse(self.frontend_url.strip()).hostname
        return host or "localhost"

    @property
    def origenes(self) -> list[str]:
        if self.webauthn_origenes:
            return [o.strip().rstrip("/") for o in self.webauthn_origenes.split(",") if o.strip()]
        frontend = self.frontend_url.strip().rstrip("/")
        lista = [] if frontend in ("", "*") else [frontend]
        if self.rp_id == "localhost":
            lista.append("http://localhost:3000")
        return lista


@lru_cache
def get_settings() -> Settings:
    return Settings()
