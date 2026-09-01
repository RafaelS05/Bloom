# Entrypoint para Vercel: detecta FastAPI automáticamente en main.py
from app.main import app

__all__ = ["app"]
