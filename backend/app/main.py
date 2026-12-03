from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from pymongo.errors import PyMongoError

from . import auth, pedidos, perfumes, referencias, usuarios
from .config import get_settings
from .limite import limitar_solicitudes

app = FastAPI(title="Bloom Perfumes API")

# El límite se agrega ANTES que CORS para quedar por dentro: así la respuesta
# 429 también lleva cabeceras CORS y el navegador muestra el mensaje real.
app.add_middleware(BaseHTTPMiddleware, dispatch=limitar_solicitudes)

_frontend = get_settings().frontend_url.strip().rstrip("/")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if _frontend == "*" else [_frontend, "http://localhost:3000"],
    # Despliegues de preview del frontend (bloom-2wwj-<hash>-rafaels05s-projects.vercel.app)
    allow_origin_regex=r"https://bloom-2wwj-[a-z0-9-]+-rafaels05s-projects\.vercel\.app",
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)



# Un 500 sin manejar sale sin cabeceras CORS y el navegador solo muestra
# "blocked by CORS policy". Con este handler el error de Mongo llega con CORS
# y con un mensaje claro (además queda en los logs de Vercel).
@app.exception_handler(PyMongoError)
def error_mongo(_: Request, exc: PyMongoError) -> JSONResponse:
    print(f"Error de MongoDB: {type(exc).__name__}: {exc}")
    return JSONResponse(status_code=503, content={"detail": "Base de datos no disponible"})


app.include_router(auth.router)
app.include_router(perfumes.router)
app.include_router(referencias.router)
app.include_router(usuarios.router)
app.include_router(pedidos.router)


@app.get("/")
def salud() -> dict[str, str]:
    return {"estado": "ok", "servicio": "Bloom Perfumes API"}
