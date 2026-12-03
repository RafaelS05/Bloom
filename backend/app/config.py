from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    mongodb_uri: str = "mongodb://localhost:27017"
    db_name: str = "bloom"
    admin_user: str = "admin"
    admin_password: str = "cambiame"
    jwt_secret: str = "cambiame-en-produccion"
    frontend_url: str = "*"
    deepl_api_key: str = ""  # opcional: traduce descripciones al español

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


@lru_cache
def get_settings() -> Settings:
    return Settings()
