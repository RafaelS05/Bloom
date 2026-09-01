"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { guardarToken, iniciarSesion } from "@/lib/api";

export default function LoginAdmin() {
  const router = useRouter();
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  const alEnviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setCargando(true);
    try {
      const token = await iniciarSesion(usuario, password);
      guardarToken(token);
      router.push("/gestion-bloom/panel");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al iniciar sesión");
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <form
        onSubmit={alEnviar}
        className="flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-bloom-border bg-bloom-card p-8"
      >
        <div className="text-center">
          <p className="text-3xl">🌸</p>
          <h1 className="mt-2 font-display text-2xl">Panel Bloom</h1>
          <p className="text-sm text-bloom-muted">Acceso administrador</p>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          Correo
          <input
            type="email"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            autoComplete="username"
            className="rounded-xl border border-bloom-border bg-bloom-surface px-4 py-2.5 outline-none focus:border-bloom-pink"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Contraseña
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className="rounded-xl border border-bloom-border bg-bloom-surface px-4 py-2.5 outline-none focus:border-bloom-pink"
          />
        </label>
        {error && <p className="text-sm text-bloom-rosa">{error}</p>}
        <button
          type="submit"
          disabled={cargando}
          className="mt-2 rounded-full bg-bloom-pink py-2.5 font-medium text-white transition-colors hover:bg-bloom-rosa disabled:opacity-50"
        >
          {cargando ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </div>
  );
}
