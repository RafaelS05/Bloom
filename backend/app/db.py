from pymongo import MongoClient
from pymongo.collection import Collection

from .config import get_settings

# Cliente global: en serverless se reutiliza entre invocaciones calientes
_client: MongoClient | None = None


def get_client() -> MongoClient:
    global _client
    if _client is None:
        _client = MongoClient(get_settings().mongodb_uri)
    return _client


def _db():
    return get_client()[get_settings().db_name]


def perfumes_collection() -> Collection:
    return _db()["perfumes"]


def referencias_collection() -> Collection:
    """Caché de perfumes encontrados en PerfumAPI / Fragrantica (_id = URL de Fragrantica)."""
    return _db()["referencias"]


def notas_collection() -> Collection:
    """Imagen conocida de cada nota (_id = nombre normalizado)."""
    return _db()["notas"]
