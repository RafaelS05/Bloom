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


def perfumes_collection() -> Collection:
    return get_client()[get_settings().db_name]["perfumes"]
