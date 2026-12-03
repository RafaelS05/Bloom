"use client";

import { useEffect, useState } from "react";
import PanelNav from "@/components/PanelNav";
import { cambiarPassword, guardarToken, quitarPasskey } from "@/lib/api";
import { activarPasskey, nombreDispositivo, soportaPasskeys } from "@/lib/passkeys";
import { usePerfil } from "@/lib/usePerfil";

const campo =
  "w-full rounded-xl border border-bloom-border bg-bloom-surface px-4 py-2.5 outline-none focus:border-bloom-primary";
const tarjeta =
  "flex flex-col gap-4 rounded-2xl border border-bloom-border bg-bloom-card p-4 shadow-sm sm:p-6";

function fecha(iso: string | null) {
  return iso
    ? new Date(iso).toLocaleDateString("es-CR", { day: "numeric", month: "short", year: "numeric" })
    : "nunca";
}

export default function MiCuenta() {
  const { perfil, setPerfil, salir } = usePerfil();
  const [soporta, setSoporta] = useState(false);
  const [nombreEquipo, setNombreEquipo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [msgPasskey, setMsgPasskey] = useState<{ ok: boolean; texto: string } | null>(null);

  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [repetida, setRepetida] = useState("");
  const [msgPassword, setMsgPassword] = useState<{ ok: boolean; texto: string } | null>(null);

  useEffect(() => {
    // Solo existe en el navegador (no en el render del servidor).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSoporta(soportaPasskeys());
    setNombreEquipo(nombreDispositivo());
  }, []);

  const activar = async () => {
    setOcupado(true);
    setMsgPasskey(null);
    try {
      setPerfil(await activarPasskey(nombreEquipo));
      setMsgPasskey({
        ok: true,
        texto: "¡Listo! La próxima vez que entres te pedirá Face ID / huella.",
      });
    } catch (err) {
      setMsgPasskey({ ok: false, texto: err instanceof Error ? err.message : "No se pudo activar" });
    } finally {
      setOcupado(false);
    }
  };

  const quitar = async (id: string, nombre: string) => {
    const ultimo = perfil?.passkeys.length === 1;
    const aviso = ultimo
      ? `¿Quitar "${nombre}"? Es el último: tu cuenta quedará solo con contraseña.`
      : `¿Quitar "${nombre}"? Ese dispositivo ya no podrá confirmar tu acceso.`;
    if (!confirm(aviso)) return;
    try {
      setPerfil(await quitarPasskey(id));
    } catch (err) {
      setMsgPasskey({ ok: false, texto: err instanceof Error ? err.message : "No se pudo quitar" });
    }
  };

  const alCambiarPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsgPassword(null);
    if (nueva !== repetida) {
      setMsgPassword({ ok: false, texto: "Las contraseñas nuevas no coinciden." });
      return;
    }
    try {
      const r = await cambiarPassword(actual, nueva);
      if (r.token) guardarToken(r.token);
      if (r.usuario) setPerfil(r.usuario);
      setActual("");
      setNueva("");
      setRepetida("");
      setMsgPassword({
        ok: true,
        texto: "Contraseña cambiada. Se cerró la sesión en tus otros dispositivos.",
      });
    } catch (err) {
      setMsgPassword({ ok: false, texto: err instanceof Error ? err.message : "No se pudo cambiar" });
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
      <PanelNav perfil={perfil} actual="cuenta" onSalir={salir} />
      <h1 className="mb-6 font-display text-2xl font-semibold sm:text-3xl">Mi cuenta</h1>

      <section className={tarjeta}>
        <div>
          <h2 className="font-display text-xl">Face ID / huella</h2>
          <p className="mt-1 text-sm text-bloom-muted">
            Después de la contraseña, el panel te pedirá confirmar con tu cara, tu
            huella o el PIN de tu celular. Así nadie entra aunque sepa tu contraseña.
          </p>
        </div>

        {perfil && perfil.passkeys.length > 0 && (
          <ul className="flex flex-col gap-2">
            {perfil.passkeys.map((p) => (
              <li
                key={p.id}
                className="flex items-center gap-3 rounded-xl border border-bloom-border bg-bloom-surface px-4 py-3"
              >
                <span className="text-xl" aria-hidden>
                  📱
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.nombre}</span>
                  <span className="block text-xs text-bloom-muted">
                    Activado {fecha(p.creada)} · último uso {fecha(p.ultimo_uso)}
                  </span>
                </span>
                <button
                  onClick={() => quitar(p.id, p.nombre)}
                  className="shrink-0 rounded-full border border-bloom-border px-3 py-1 text-sm text-bloom-muted hover:border-bloom-danger hover:text-bloom-danger"
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        )}

        {soporta ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="flex flex-1 flex-col gap-1 text-sm">
              Nombre de este dispositivo
              <input
                value={nombreEquipo}
                onChange={(e) => setNombreEquipo(e.target.value)}
                maxLength={40}
                className={campo}
              />
            </label>
            <button
              onClick={activar}
              disabled={ocupado || !perfil}
              className="rounded-full bg-bloom-primary px-5 py-2.5 font-medium text-white hover:bg-bloom-primary-dark disabled:opacity-50"
            >
              {ocupado ? "Esperando…" : "Activar en este dispositivo"}
            </button>
          </div>
        ) : (
          <p className="text-sm text-bloom-gold-text">
            Este navegador no permite Face ID / huella. Ábrelo en Safari (iPhone) o
            Chrome (Android).
          </p>
        )}
        {msgPasskey && (
          <p className={`text-sm ${msgPasskey.ok ? "text-bloom-primary" : "text-bloom-danger"}`}>
            {msgPasskey.texto}
          </p>
        )}
      </section>

      <form onSubmit={alCambiarPassword} className={`${tarjeta} mt-6`}>
        <h2 className="font-display text-xl">Cambiar contraseña</h2>
        {/* Campo oculto para que el gestor de contraseñas sepa de qué cuenta es */}
        <input type="hidden" autoComplete="username" value={perfil?.usuario ?? ""} readOnly />
        <label className="flex flex-col gap-1 text-sm">
          Contraseña actual
          <input
            type="password"
            value={actual}
            onChange={(e) => setActual(e.target.value)}
            autoComplete="current-password"
            required
            className={campo}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Contraseña nueva (mínimo 8 caracteres)
          <input
            type="password"
            value={nueva}
            onChange={(e) => setNueva(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
            className={campo}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Repite la contraseña nueva
          <input
            type="password"
            value={repetida}
            onChange={(e) => setRepetida(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
            className={campo}
          />
        </label>
        {msgPassword && (
          <p className={`text-sm ${msgPassword.ok ? "text-bloom-primary" : "text-bloom-danger"}`}>
            {msgPassword.texto}
          </p>
        )}
        <button
          type="submit"
          className="rounded-full bg-bloom-primary py-2.5 font-medium text-white hover:bg-bloom-primary-dark"
        >
          Cambiar contraseña
        </button>
      </form>
    </div>
  );
}
