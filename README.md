# 🌸 Bloom Perfumes

Catálogo de perfumes con pedidos por WhatsApp y panel de administración.

- **Frontend**: Next.js + Tailwind (`frontend/`)
- **Backend**: FastAPI + MongoDB (`backend/`)

## Cómo funciona

- Los clientes ven el catálogo en `/`, abren el detalle de cada perfume (con su pirámide olfativa) y arman su pedido.
- En `/pedido` llenan nombre, celular y forma de pago (crédito/contado) y el pedido se abre en WhatsApp listo para enviar al número configurado.
- El admin entra por la URL oculta `/gestion-bloom` (usuario y contraseña configurados en el backend) y puede crear, editar, marcar como agotado y eliminar perfumes, con foto incluida.

## Correr en local

### 1. Backend

```powershell
cd backend
python -m venv .venv          # solo la primera vez
.\.venv\Scripts\pip install -r requirements.txt
# Edita backend/.env (copia de .env.example) con tu MONGODB_URI de Atlas
.\.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

La API queda en http://localhost:8000 (documentación interactiva en http://localhost:8000/docs).

### 2. Frontend

```powershell
cd frontend
npm install                    # solo la primera vez
npm run dev
```

El sitio queda en http://localhost:3000. Configura `frontend/.env.local` (copia de `.env.example`) con el número de WhatsApp real.

## Base de datos (MongoDB Atlas — gratis)

1. Crea una cuenta en https://www.mongodb.com/cloud/atlas y un cluster **M0 (Free)**.
2. En *Database Access* crea un usuario con contraseña.
3. En *Network Access* permite acceso desde cualquier IP (`0.0.0.0/0`) — necesario para Vercel.
4. Copia el *connection string* (`mongodb+srv://...`) y ponlo en `MONGODB_URI`.

## Deploy en Vercel (gratis)

Sube este proyecto a un repositorio de GitHub y crea **dos proyectos** en Vercel desde ese mismo repo:

### Proyecto 1 — Backend

- **Root Directory**: `backend`
- Variables de entorno: `MONGODB_URI`, `DB_NAME`, `ADMIN_USER`, `ADMIN_PASSWORD`, `JWT_SECRET` (largo y aleatorio), `FRONTEND_URL` (la URL del frontend, cuando la tengas).

### Proyecto 2 — Frontend

- **Root Directory**: `frontend` (Vercel detecta Next.js solo)
- Variables de entorno:
  - `NEXT_PUBLIC_API_URL` = URL del proyecto backend (ej: `https://bloom-api.vercel.app`)
  - `NEXT_PUBLIC_WHATSAPP_NUMBER` = número que recibe pedidos, con código de país y sin `+` (ej: `50688887777` para Costa Rica). Recomendado: un chip aparte solo para el negocio, con WhatsApp Business y los demás teléfonos como dispositivos vinculados

Después del primer deploy, vuelve al proyecto backend y actualiza `FRONTEND_URL` con la URL real del frontend (sin `/` al final) para restringir CORS. Ojo: las variables `NEXT_PUBLIC_*` se fijan en el build, así que si las cambias en Vercel tienes que hacer **Redeploy** del frontend.

## Notas

- Las imágenes se comprimen en el navegador (~150KB) y se guardan en MongoDB como base64: no se necesita ningún servicio de imágenes.
- Los pedidos **no** se guardan en la base de datos: llegan directo al WhatsApp configurado.
- No se muestran precios: el catálogo indica "Precio a consultar" y el precio se acuerda por WhatsApp (venta al detalle y al por mayor).
- Cada perfume tiene un género (masculino, femenino o unisex) que se muestra como etiqueta en el catálogo.
- El celular del cliente se maneja con prefijo +506 (Costa Rica).
