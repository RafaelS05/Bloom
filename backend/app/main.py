from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import auth, perfumes
from .config import get_settings

app = FastAPI(title="Bloom Perfumes API")

_frontend = get_settings().frontend_url
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if _frontend == "*" else [_frontend, "http://localhost:3000"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(perfumes.router)


@app.get("/")
def salud() -> dict[str, str]:
    return {"estado": "ok", "servicio": "Bloom Perfumes API"}
