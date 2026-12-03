import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
  WebAuthnError,
} from "@simplewebauthn/browser";
import {
  entrarConPasskeyApi,
  opcionesEntrarConPasskey,
  opcionesPasskey,
  registrarPasskey,
  verificarSegundoFactor,
  type Perfil,
  type RespuestaLogin,
} from "./api";

type OpcionesRegistro = Parameters<typeof startRegistration>[0]["optionsJSON"];
type OpcionesLogin = Parameters<typeof startAuthentication>[0]["optionsJSON"];

export function soportaPasskeys(): boolean {
  return typeof window !== "undefined" && browserSupportsWebAuthn();
}

/** Nombre sugerido para el dispositivo actual ("iPhone", "Android", …). */
export function nombreDispositivo(): string {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  if (/iPhone/i.test(ua)) return "iPhone";
  if (/iPad/i.test(ua)) return "iPad";
  if (/Android/i.test(ua)) return "Celular Android";
  if (/Macintosh/i.test(ua)) return "Mac";
  if (/Windows/i.test(ua)) return "Computadora Windows";
  return "Mi dispositivo";
}

function mensajeError(err: unknown): string {
  if (err instanceof WebAuthnError) {
    if (err.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED") {
      return "Este dispositivo ya está activado.";
    }
    if (err.code === "ERROR_INVALID_DOMAIN" || err.code === "ERROR_INVALID_RP_ID") {
      return "Face ID / huella solo funciona en la dirección oficial del sitio.";
    }
  }
  // El usuario canceló o se agotó el tiempo (el navegador no distingue).
  if (err instanceof Error && err.name === "NotAllowedError") {
    return "Se canceló o se agotó el tiempo. Intenta de nuevo.";
  }
  return err instanceof Error ? err.message : "No se pudo completar";
}

/** Pide Face ID / huella / PIN y guarda la passkey en la cuenta. */
export async function activarPasskey(nombre: string): Promise<Perfil> {
  const { reto_id, opciones } = await opcionesPasskey();
  let credencial;
  try {
    credencial = await startRegistration({
      optionsJSON: opciones as unknown as OpcionesRegistro,
    });
  } catch (err) {
    throw new Error(mensajeError(err));
  }
  return registrarPasskey(reto_id, credencial, nombre);
}

/** Segundo paso del login: firma el reto con la passkey. */
export async function confirmarConPasskey(
  pendiente: RespuestaLogin
): Promise<RespuestaLogin> {
  let credencial;
  try {
    credencial = await startAuthentication({
      optionsJSON: pendiente.opciones as unknown as OpcionesLogin,
    });
  } catch (err) {
    throw new Error(mensajeError(err));
  }
  return verificarSegundoFactor(
    pendiente.token_2fa ?? "",
    pendiente.reto_id ?? "",
    credencial
  );
}

/** Entrar solo con Face ID / huella: el celular muestra las cuentas de Bloom que tenga. */
export async function entrarConPasskey(): Promise<RespuestaLogin> {
  const { reto_id, opciones } = await opcionesEntrarConPasskey();
  let credencial;
  try {
    credencial = await startAuthentication({
      optionsJSON: opciones as unknown as OpcionesLogin,
    });
  } catch (err) {
    throw new Error(mensajeError(err));
  }
  return entrarConPasskeyApi(reto_id, credencial);
}
