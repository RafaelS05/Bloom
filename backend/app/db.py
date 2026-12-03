from pymongo import MongoClient
from pymongo.collection import Collection

from .config import get_settings

# Cliente global: en serverless se reutiliza entre invocaciones calientes
_client: MongoClient | None = None


def get_client() -> MongoClient:
    global _client
    if _client is None:
        # tz_aware: las fechas salen con zona (UTC) y el navegador las pasa bien
        # a la hora de Costa Rica; sin esto se leían como hora local (+6 h).
        _client = MongoClient(get_settings().mongodb_uri, tz_aware=True)
    return _client


def _db():
    return get_client()[get_settings().db_name]


def perfumes_collection() -> Collection:
    return _db()["perfumes"]


def referencias_collection() -> Collection:
    """Caché de perfumes encontrados en PerfumAPI / Fragrantica (_id = URL de Fragrantica)."""
    return _db()["referencias"]


def usuarios_collection() -> Collection:
    """Personas con acceso al panel (contraseña con hash bcrypt, rol y passkeys)."""
    return _db()["usuarios"]


def pedidos_collection() -> Collection:
    """Pedidos enviados desde la tienda (copia de lo que llega por WhatsApp)."""
    return _db()["pedidos"]


def intentos_collection() -> Collection:
    """Intentos de login fallidos (se borran solos a los 15 min por índice TTL)."""
    return _db()["intentos_login"]


def limites_collection() -> Collection:
    """Contadores de solicitudes por IP y minuto (se borran solos a los 2 min)."""
    return _db()["limites"]


def retos_collection() -> Collection:
    """Retos (challenges) de WebAuthn de un solo uso (se borran solos a los 5 min)."""
    return _db()["retos_webauthn"]


_indices_listos = False


def asegurar_indices() -> None:
    """Crea los índices de seguridad una vez por proceso (idempotente)."""
    global _indices_listos
    if _indices_listos:
        return
    usuarios_collection().create_index("usuario", unique=True)
    intentos_collection().create_index("fecha", expireAfterSeconds=15 * 60)
    intentos_collection().create_index("clave")
    retos_collection().create_index("creado", expireAfterSeconds=5 * 60)
    pedidos_collection().create_index("creado")
    limites_collection().create_index("creado", expireAfterSeconds=2 * 60)
    _indices_listos = True


def notas_collection() -> Collection:
    """Imagen conocida de cada nota (_id = nombre normalizado)."""
    return _db()["notas"]
