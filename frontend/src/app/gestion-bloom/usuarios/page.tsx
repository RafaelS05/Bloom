"use client";

import { useCallback, useEffect, useState } from "react";
import PanelNav from "@/components/PanelNav";
import {
  cambiarUsuario,
  crearUsuario,
  eliminarUsuario,
  listarUsuarios,
  type Perfil,
  type Rol,
} from "@/lib/api";
import { usePerfil } from "@/lib/usePerfil";

const campo =
  "w-full rounded-xl border border-bloom-border bg-bloom-surface px-4 py-2.5 outline-none focus:border-bloom-primary";
const ETIQUETA_ROL: Record<Rol, string> = {
  admin: "Administrador",
  editor: "Editor (solo catálogo)",
};

export default function Usuarios() {
  const { perfil, salir } = usePerfil();
  const [usuarios, setUsuarios] = useState<Perfil[]>([]);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [rol, setRol] = useState<Rol>("editor");

  const esAdmin = perfil?.rol === "admin";

  const cargar = useCallback(async () => {
    try {
      setUsuarios(await listarUsuarios());
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (esAdmin) cargar();
  }, [esAdmin, cargar]);

  const ejecutar = async (accion: () => Promise<unknown>, ok: string) => {
    setError("");
    setAviso("");
    try {
      await accion();
      setAviso(ok);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo completar");
    }
  };

  const alCrear = (e: React.FormEvent) => {
    e.preventDefault();
    ejecutar(async () => {
      await crearUsuario({ nombre, usuario: correo, password, rol });
      setNombre("");
      setCorreo("");
      setPassword("");
      setRol("editor");
    }, `Cuenta creada. Pásale a ${nombre} su correo y la contraseña temporal; luego puede cambiarla en "Mi cuenta".`);
  };

  const restablecer = (u: Perfil) => {
    const temporal = prompt(
      `Contraseña temporal para ${u.nombre} (mínimo 8 caracteres).\n` +
        "También se quitan sus Face ID / huellas para que pueda activarlos en el celular nuevo."
    );
    if (!temporal) return;
    ejecutar(
      () => cambiarUsuario(u.id, { password: temporal, quitar_passkeys: true, activo: true }),
      `Acceso de ${u.nombre} restablecido.`
    );
  };

  if (perfil && !esAdmin) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
        <PanelNav perfil={perfil} actual="usuarios" onSalir={salir} />
        <p className="py-10 text-center text-bloom-muted">
          Solo un administrador puede ver esta sección.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <PanelNav perfil={perfil} actual="usuarios" onSalir={salir} />
      <h1 className="font-display text-2xl font-semibold sm:text-3xl">Usuarios</h1>
      <p className="mt-1 text-sm text-bloom-muted">
        Cada persona entra con su propio correo. Los editores manejan el catálogo;
        solo los administradores ven esta pantalla.
      </p>

      {error && (
        <p className="mt-4 rounded-xl border border-bloom-danger/40 bg-bloom-danger/10 px-4 py-3 text-sm text-bloom-danger">
          {error}
        </p>
      )}
      {aviso && (
        <p className="mt-4 rounded-xl border border-bloom-primary/30 bg-bloom-soft px-4 py-3 text-sm text-bloom-primary">
          {aviso}
        </p>
      )}

      <ul className="mt-6 flex flex-col gap-3">
        {usuarios.map((u) => {
          const soyYo = u.id === perfil?.id;
          return (
            <li
              key={u.id}
              className={`flex flex-col gap-3 rounded-2xl border border-bloom-border bg-bloom-card p-4 shadow-sm ${
                u.activo ? "" : "opacity-60"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium">
                    {u.nombre} {soyYo && <span className="text-bloom-muted">(tú)</span>}
                  </p>
                  <p className="break-all text-sm text-bloom-muted">{u.usuario}</p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  <span className="rounded-full bg-bloom-gold/15 px-2 py-0.5 text-bloom-gold-text">
                    {u.rol === "admin" ? "admin" : "editor"}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 ${
                      u.passkeys.length
                        ? "bg-bloom-soft text-bloom-primary"
                        : "bg-bloom-danger/10 text-bloom-danger"
                    }`}
                  >
                    {u.passkeys.length ? `🔐 ${u.passkeys.length} dispositivo(s)` : "sin Face ID / huella"}
                  </span>
                  {!u.activo && (
                    <span className="rounded-full bg-bloom-danger/10 px-2 py-0.5 text-bloom-danger">
                      desactivado
                    </span>
                  )}
                </div>
              </div>
              {!soyYo && (
                <div className="flex flex-wrap gap-2">
                  <select
                    value={u.rol}
                    onChange={(e) =>
                      ejecutar(
                        () => cambiarUsuario(u.id, { rol: e.target.value as Rol }),
                        `Rol de ${u.nombre} actualizado.`
                      )
                    }
                    aria-label={`Rol de ${u.nombre}`}
                    className="rounded-full border border-bloom-border bg-white px-3 py-1 text-sm"
                  >
                    <option value="editor">Editor</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button
                    onClick={() => restablecer(u)}
                    className="rounded-full border border-bloom-border px-3 py-1 text-sm text-bloom-muted hover:border-bloom-gold-text hover:text-bloom-gold-text"
                  >
                    Restablecer acceso
                  </button>
                  <button
                    onClick={() =>
                      ejecutar(
                        () => cambiarUsuario(u.id, { activo: !u.activo }),
                        u.activo ? `${u.nombre} ya no puede entrar.` : `${u.nombre} puede volver a entrar.`
                      )
                    }
                    className="rounded-full border border-bloom-border px-3 py-1 text-sm text-bloom-muted hover:border-bloom-primary hover:text-bloom-text"
                  >
                    {u.activo ? "Desactivar" : "Activar"}
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`¿Eliminar la cuenta de ${u.nombre}? No se puede deshacer.`)) {
                        ejecutar(() => eliminarUsuario(u.id), `Cuenta de ${u.nombre} eliminada.`);
                      }
                    }}
                    className="rounded-full border border-bloom-border px-3 py-1 text-sm text-bloom-muted hover:border-bloom-danger hover:text-bloom-danger"
                  >
                    Eliminar
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <form
        onSubmit={alCrear}
        className="mt-8 flex flex-col gap-4 rounded-2xl border border-bloom-border bg-bloom-card p-4 shadow-sm sm:p-6"
      >
        <h2 className="font-display text-xl">Agregar persona</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            Nombre
            <input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Mamá"
              required
              maxLength={60}
              className={campo}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Correo
            <input
              type="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              autoCapitalize="none"
              autoComplete="off"
              required
              className={campo}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Contraseña temporal (mínimo 8)
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
              className={campo}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Rol
            <select value={rol} onChange={(e) => setRol(e.target.value as Rol)} className={campo}>
              {(Object.keys(ETIQUETA_ROL) as Rol[]).map((r) => (
                <option key={r} value={r}>
                  {ETIQUETA_ROL[r]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="submit"
          className="rounded-full bg-bloom-primary py-2.5 font-medium text-white hover:bg-bloom-primary-dark"
        >
          Crear cuenta
        </button>
      </form>
    </div>
  );
}
