export type Genero = "masculino" | "femenino" | "unisex";

export interface Perfume {
  id: string;
  nombre: string;
  descripcion: string;
  notas_salida: string[];
  notas_medias: string[];
  notas_base: string[];
  precio: number;
  genero: Genero;
  imagen: string;
  disponible: boolean;
  creado_en: string;
}

export type PerfumeDatos = Omit<Perfume, "id" | "creado_en">;

// Sin barra final: evita URLs como "https://api.vercel.app//perfumes" (404).
export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
).replace(/\/+$/, "");
export const WHATSAPP_NUMBER =
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";

const TOKEN_KEY = "bloom_token";

export function guardarToken(token: string) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {}
}

export function leerToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function borrarToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

function cabecerasAdmin(): HeadersInit {
  const token = leerToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function manejar<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const cuerpo = await res.json().catch(() => null);
    const detalle =
      typeof cuerpo?.detail === "string" ? cuerpo.detail : `Error ${res.status}`;
    throw new Error(detalle);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export async function listarPerfumes(): Promise<Perfume[]> {
  const res = await fetch(`${API_URL}/perfumes`, { cache: "no-store" });
  return manejar<Perfume[]>(res);
}

export async function listarTodosPerfumes(): Promise<Perfume[]> {
  const res = await fetch(`${API_URL}/perfumes?todos=1`, {
    headers: cabecerasAdmin(),
    cache: "no-store",
  });
  return manejar<Perfume[]>(res);
}

export async function obtenerPerfume(id: string): Promise<Perfume> {
  const res = await fetch(`${API_URL}/perfumes/${id}`, { cache: "no-store" });
  return manejar<Perfume>(res);
}

export async function iniciarSesion(
  usuario: string,
  password: string
): Promise<string> {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usuario, password }),
  });
  const { token } = await manejar<{ token: string }>(res);
  return token;
}

export async function crearPerfume(datos: PerfumeDatos): Promise<Perfume> {
  const res = await fetch(`${API_URL}/perfumes`, {
    method: "POST",
    headers: cabecerasAdmin(),
    body: JSON.stringify(datos),
  });
  return manejar<Perfume>(res);
}

export async function actualizarPerfume(
  id: string,
  datos: PerfumeDatos
): Promise<Perfume> {
  const res = await fetch(`${API_URL}/perfumes/${id}`, {
    method: "PUT",
    headers: cabecerasAdmin(),
    body: JSON.stringify(datos),
  });
  return manejar<Perfume>(res);
}

export async function eliminarPerfume(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/perfumes/${id}`, {
    method: "DELETE",
    headers: cabecerasAdmin(),
  });
  return manejar<void>(res);
}
