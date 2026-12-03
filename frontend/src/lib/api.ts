export type Genero = "masculino" | "femenino" | "unisex";

export interface Perfume {
  id: string;
  nombre: string;
  /** Vacío en perfumes creados antes de existir el campo. */
  marca?: string;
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
  /** Quién lo guardó por última vez (lo pone el servidor). */
  actualizado_por?: string;
  actualizado_en?: string | null;
}

export type PerfumeDatos = Omit<
  Perfume,
  "id" | "creado_en" | "actualizado_por" | "actualizado_en"
>;

export type Rol = "admin" | "editor";

export interface PasskeyInfo {
  id: string;
  nombre: string;
  creada: string;
  ultimo_uso: string | null;
}

export interface Perfil {
  id: string;
  usuario: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
  passkeys: PasskeyInfo[];
}

/** O trae `token` (sesión lista) o `requiere_2fa` con las opciones de la passkey. */
export interface RespuestaLogin {
  token: string | null;
  usuario: Perfil | null;
  requiere_2fa: boolean;
  token_2fa: string | null;
  reto_id: string | null;
  // JSON de WebAuthn tal cual lo genera el backend
  opciones: Record<string, unknown> | null;
}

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
  marca: string;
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
): Promise<RespuestaLogin> {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usuario, password }),
  });
  return manejar<RespuestaLogin>(res);
}

export async function verificarSegundoFactor(
  token_2fa: string,
  reto_id: string,
  credencial: unknown
): Promise<RespuestaLogin> {
  const res = await fetch(`${API_URL}/auth/2fa`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token_2fa, reto_id, credencial }),
  });
  return manejar<RespuestaLogin>(res);
}

/** Entrar sin correo ni contraseña: reto para la passkey. */
export async function opcionesEntrarConPasskey(): Promise<{
  reto_id: string;
  opciones: Record<string, unknown>;
}> {
  const res = await fetch(`${API_URL}/auth/passkey/opciones`, { method: "POST" });
  return manejar(res);
}

export async function entrarConPasskeyApi(
  reto_id: string,
  credencial: unknown
): Promise<RespuestaLogin> {
  const res = await fetch(`${API_URL}/auth/passkey/entrar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reto_id, credencial }),
  });
  return manejar<RespuestaLogin>(res);
}

export async function miPerfil(): Promise<Perfil> {
  const res = await fetch(`${API_URL}/auth/yo`, {
    headers: cabecerasAdmin(),
    cache: "no-store",
  });
  return manejar<Perfil>(res);
}

export async function cambiarPassword(
  actual: string,
  nueva: string
): Promise<RespuestaLogin> {
  const res = await fetch(`${API_URL}/auth/password`, {
    method: "POST",
    headers: cabecerasAdmin(),
    body: JSON.stringify({ actual, nueva }),
  });
  return manejar<RespuestaLogin>(res);
}

export async function opcionesPasskey(): Promise<{
  reto_id: string;
  opciones: Record<string, unknown>;
}> {
  const res = await fetch(`${API_URL}/auth/passkeys/opciones`, {
    method: "POST",
    headers: cabecerasAdmin(),
  });
  return manejar(res);
}

export async function registrarPasskey(
  reto_id: string,
  credencial: unknown,
  nombre: string
): Promise<Perfil> {
  const res = await fetch(`${API_URL}/auth/passkeys`, {
    method: "POST",
    headers: cabecerasAdmin(),
    body: JSON.stringify({ reto_id, credencial, nombre }),
  });
  return manejar<Perfil>(res);
}

export async function quitarPasskey(id: string): Promise<Perfil> {
  const res = await fetch(
    `${API_URL}/auth/passkeys/${encodeURIComponent(id)}`,
    { method: "DELETE", headers: cabecerasAdmin() }
  );
  return manejar<Perfil>(res);
}

// ---------- usuarios (solo admin) ----------

export async function listarUsuarios(): Promise<Perfil[]> {
  const res = await fetch(`${API_URL}/usuarios`, {
    headers: cabecerasAdmin(),
    cache: "no-store",
  });
  return manejar<Perfil[]>(res);
}

export async function crearUsuario(datos: {
  nombre: string;
  usuario: string;
  password: string;
  rol: Rol;
}): Promise<Perfil> {
  const res = await fetch(`${API_URL}/usuarios`, {
    method: "POST",
    headers: cabecerasAdmin(),
    body: JSON.stringify(datos),
  });
  return manejar<Perfil>(res);
}

export async function cambiarUsuario(
  id: string,
  cambios: Partial<{
    nombre: string;
    rol: Rol;
    activo: boolean;
    password: string;
    quitar_passkeys: boolean;
  }>
): Promise<Perfil> {
  const res = await fetch(`${API_URL}/usuarios/${id}`, {
    method: "PATCH",
    headers: cabecerasAdmin(),
    body: JSON.stringify(cambios),
  });
  return manejar<Perfil>(res);
}

export async function eliminarUsuario(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/usuarios/${id}`, {
    method: "DELETE",
    headers: cabecerasAdmin(),
  });
  return manejar<void>(res);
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

// ---------- pedidos ----------

export type EstadoPedido = "nuevo" | "confirmado" | "entregado" | "cancelado";

export interface ItemPedido {
  perfume_id: string;
  nombre: string;
  cantidad: number;
  precio_unitario: number;
}

export interface Pedido {
  id: string;
  creado: string;
  nombre: string;
  celular: string;
  pago: "contado" | "credito";
  envio: boolean;
  metodo_envio: string | null;
  direccion: string;
  items: ItemPedido[];
  total: number;
  estado: EstadoPedido;
  actualizado_por: string;
}

export interface PedidoNuevo {
  nombre: string;
  celular: string;
  pago: "contado" | "credito";
  envio: boolean;
  metodo_envio: string | null;
  direccion: string;
  items: { perfume_id: string; nombre: string; cantidad: number }[];
}

/**
 * Guarda una copia del pedido para el panel. `keepalive` deja que termine
 * aunque la pestaña cambie a WhatsApp; si falla, el pedido igual llegó por WhatsApp.
 */
export function registrarPedido(pedido: PedidoNuevo): void {
  fetch(`${API_URL}/pedidos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(pedido),
    keepalive: true,
  }).catch(() => {});
}

export async function listarPedidos(): Promise<Pedido[]> {
  const res = await fetch(`${API_URL}/pedidos`, {
    headers: cabecerasAdmin(),
    cache: "no-store",
  });
  return manejar<Pedido[]>(res);
}

export async function cambiarEstadoPedido(
  id: string,
  estado: EstadoPedido
): Promise<Pedido> {
  const res = await fetch(`${API_URL}/pedidos/${id}`, {
    method: "PATCH",
    headers: cabecerasAdmin(),
    body: JSON.stringify({ estado }),
  });
  return manejar<Pedido>(res);
}

export async function eliminarPedido(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/pedidos/${id}`, {
    method: "DELETE",
    headers: cabecerasAdmin(),
  });
  return manejar<void>(res);
}
