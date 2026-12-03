"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import CampoPassword from "@/components/CampoPassword";
import { guardarToken, iniciarSesion, leerToken, type RespuestaLogin } from "@/lib/api";
import { confirmarConPasskey, entrarConPasskey, soportaPasskeys } from "@/lib/passkeys";

export default function LoginAdmin() {
  const router = useRouter();
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  // Paso 2: la contraseña fue correcta y la cuenta tiene Face ID / huella.
  const [pendiente, setPendiente] = useState<RespuestaLogin | null>(null);
  const [soporta, setSoporta] = useState(false);

  useEffect(() => {
    // Ya con sesión: directo al panel (si expiró, el panel la manda de vuelta aquí).
    if (leerToken()) {
      router.replace("/gestion-bloom/panel");
      return;
    }
    // Solo existe en el navegador (no en el render del servidor).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSoporta(soportaPasskeys());
  }, [router]);

  const entrarSinPassword = async () => {
    setError("");
    setCargando(true);
    try {
      entrar(await entrarConPasskey());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo entrar");
    } finally {
      setCargando(false);
    }
  };

  const entrar = (r: RespuestaLogin) => {
    if (!r.token) return false;
    guardarToken(r.token);
    router.push("/gestion-bloom/panel");
    return true;
  };

  const alEnviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setCargando(true);
    try {
      const r = await iniciarSesion(usuario, password);
      if (!entrar(r) && r.requiere_2fa) setPendiente(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al iniciar sesión");
    } finally {
      setCargando(false);
    }
  };

  const verificar = async () => {
    if (!pendiente) return;
    setError("");
    setCargando(true);
    try {
      entrar(await confirmarConPasskey(pendiente));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo verificar");
      // Cada reto sirve una sola vez: se pide uno nuevo para reintentar.
      try {
        const nuevo = await iniciarSesion(usuario, password);
        if (nuevo.requiere_2fa) setPendiente(nuevo);
      } catch (e2) {
        setPendiente(null);
        setError(e2 instanceof Error ? e2.message : "Vuelve a iniciar sesión");
      }
    } finally {
      setCargando(false);
    }
  };

  const tarjeta =
    "flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-bloom-border bg-bloom-card p-6 shadow-sm sm:p-8";
  const botonPrincipal =
    "mt-2 rounded-full bg-bloom-primary py-3 font-medium text-white transition-colors hover:bg-bloom-primary-dark disabled:opacity-50";

  if (pendiente) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4">
        <div className={tarjeta}>
          <div className="text-center">
            <p className="text-4xl">🔐</p>
            <h1 className="mt-2 font-display text-2xl">Confirma que eres tú</h1>
            <p className="mt-1 text-sm text-bloom-muted">
              Usa Face ID, tu huella o el PIN de tu celular.
            </p>
          </div>
          {error && <p className="text-sm text-bloom-danger">{error}</p>}
          <button onClick={verificar} disabled={cargando} className={botonPrincipal}>
            {cargando ? "Verificando…" : "Usar Face ID / huella"}
          </button>
          <button
            onClick={() => {
              setPendiente(null);
              setPassword("");
              setError("");
            }}
            className="text-sm text-bloom-muted underline"
          >
            Volver
          </button>
          <p className="text-center text-xs text-bloom-muted">
            ¿Perdiste o cambiaste el celular? Pide al administrador que restablezca tu acceso.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <form onSubmit={alEnviar} className={tarjeta}>
        <div className="text-center">
          <p className="text-3xl">🌸</p>
          <h1 className="mt-2 font-display text-2xl">Panel Bloom</h1>
          <p className="text-sm text-bloom-muted">Acceso para el equipo</p>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          Correo
          <input
            type="email"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            className="rounded-xl border border-bloom-border bg-bloom-surface px-4 py-2.5 outline-none focus:border-bloom-primary"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Contraseña
          <CampoPassword
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
          />
        </label>
        {error && <p className="text-sm text-bloom-danger">{error}</p>}
        <button type="submit" disabled={cargando} className={botonPrincipal}>
          {cargando ? "Entrando…" : "Entrar"}
        </button>
        {soporta && (
          <>
            <div className="flex items-center gap-3 text-xs text-bloom-muted">
              <span className="h-px flex-1 bg-bloom-border" />o
              <span className="h-px flex-1 bg-bloom-border" />
            </div>
            <button
              type="button"
              onClick={entrarSinPassword}
              disabled={cargando}
              className="flex items-center justify-center gap-2 rounded-full border border-bloom-primary py-3 font-medium text-bloom-primary transition-colors hover:bg-bloom-soft disabled:opacity-50"
            >
              <span aria-hidden>🔐</span> Entrar con Face ID / huella
            </button>
            <p className="-mt-2 text-center text-xs text-bloom-muted">
              Funciona después de activarlo en &quot;Mi cuenta&quot;.
            </p>
          </>
        )}
      </form>
    </div>
  );
}
