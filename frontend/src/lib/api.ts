export type Genero = "masculino" | "femenino" | "unisex";

export interface Perfume {
  id: string;
  nombre: string;
  descripcion: string;
  notas_salida: string[];
  notas_medias: string[];
  notas_base: string[];
  /** Nombre de nota -> URL de su imagen (los perfumes viejos no lo tienen). */
  notas_imagenes?: Record<string, string>;
  precio: number;
  genero: Genero;
  imagen: string;
  disponible: boolean;
  creado_en: string;
}

export type PerfumeDatos = Omit<Perfume, "id" | "creado_en">;

/** Resultado del buscador del panel (PerfumAPI). */
export interface Referencia {
  nombre: string;
  marca: string;
  imagen_url: string;
  perfume_url: string;
}

/** Datos para rellenar el formulario a partir de una referencia. */
export interface Borrador {
  nombre: string;
  descripcion: string;
  genero: Genero;
  notas_salida: string[];
  notas_medias: string[];
  notas_base: string[];
  notas_imagenes: Record<string, string>;
  imagen: string;
  perfume_url: string;
}

/** Clave para comparar nombres de notas: sin tildes, minúsculas y espacios simples. */
export function normalizarNota(nota: string): string {
  return nota
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .join(" ");
}

export function imagenDeNota(
  nota: string,
  imagenes: Record<string, string> | undefined
): string | undefined {
  if (!imagenes) return undefined;
  if (imagenes[nota]) return imagenes[nota];
  const clave = normalizarNota(nota);
  for (const [nombre, url] of Object.entries(imagenes)) {
    if (normalizarNota(nombre) === clave) return url;
  }
  return undefined;
}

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

export async function buscarReferencias(
  q: string,
  signal?: AbortSignal
): Promise<Referencia[]> {
  const res = await fetch(
    `${API_URL}/referencias/buscar?q=${encodeURIComponent(q)}`,
    { headers: cabecerasAdmin(), cache: "no-store", signal }
  );
  return manejar<Referencia[]>(res);
}

export async function importarReferencia(perfumeUrl: string): Promise<Borrador> {
  const res = await fetch(`${API_URL}/referencias/importar`, {
    method: "POST",
    headers: cabecerasAdmin(),
    body: JSON.stringify({ perfume_url: perfumeUrl }),
  });
  return manejar<Borrador>(res);
}

/** Datos leídos por el bookmarklet en la página de Fragrantica. */
export type DatosPagina = Record<string, unknown>;

export async function importarDesdePagina(datos: DatosPagina): Promise<Borrador> {
  const res = await fetch(`${API_URL}/referencias/desde-pagina`, {
    method: "POST",
    headers: cabecerasAdmin(),
    body: JSON.stringify(datos),
  });
  return manejar<Borrador>(res);
}
