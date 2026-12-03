"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import BotonImportar from "@/components/BotonImportar";
import PanelNav from "@/components/PanelNav";
import PerfumeForm from "@/components/PerfumeForm";
import {
  actualizarPerfume,
  crearPerfume,
  eliminarPerfume,
  importarDesdePagina,
  leerToken,
  listarTodosPerfumes,
  type Borrador,
  type Perfume,
  type PerfumeDatos,
} from "@/lib/api";
import { ETIQUETA_GENERO, formatearPrecio } from "@/lib/formato";
import { soportaPasskeys } from "@/lib/passkeys";
import { usePerfil } from "@/lib/usePerfil";

export default function PanelAdmin() {
  const { perfil, salir } = usePerfil();
  const [perfumes, setPerfumes] = useState<Perfume[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mostrarForm, setMostrarForm] = useState(false);
  const [editando, setEditando] = useState<Perfume | null>(null);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [importando, setImportando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setPerfumes(await listarTodosPerfumes());
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    // Sin token usePerfil() ya manda al login.
    if (!leerToken()) return;
    // cargar() solo actualiza estado tras resolver el fetch (no es síncrono)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargar();
  }, [cargar]);

  // Datos enviados por el botón "Importar a Bloom" desde Fragrantica (#importar=...).
  useEffect(() => {
    const prefijo = "#importar=";
    if (!leerToken() || !window.location.hash.startsWith(prefijo)) return;
    let datos: Record<string, unknown>;
    try {
      datos = JSON.parse(
        decodeURIComponent(window.location.hash.slice(prefijo.length))
      );
    } catch {
      return;
    }
    // Quita los datos de la URL para que recargar no vuelva a importar.
    history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setImportando(true);
    importarDesdePagina(datos)
      .then((b) => {
        setEditando(null);
        setBorrador(b);
        setMostrarForm(true);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "No se pudo importar")
      )
      .finally(() => setImportando(false));
  }, []);

  const alGuardar = async (datos: PerfumeDatos) => {
    if (editando) {
      await actualizarPerfume(editando.id, datos);
    } else {
      await crearPerfume(datos);
    }
    setMostrarForm(false);
    setEditando(null);
    setBorrador(null);
    await cargar();
  };

  const alternarDisponible = async (perfume: Perfume) => {
    try {
      await actualizarPerfume(perfume.id, {
        ...perfume,
        disponible: !perfume.disponible,
      });
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al actualizar");
    }
  };

  const alEliminar = async (perfume: Perfume) => {
    if (!confirm(`¿Eliminar "${perfume.nombre}"? Esta acción no se puede deshacer.`)) {
      return;
    }
    try {
      await eliminarPerfume(perfume.id);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al eliminar");
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
      <PanelNav perfil={perfil} actual="perfumes" onSalir={salir} />

      {perfil && perfil.passkeys.length === 0 && soportaPasskeys() && (
        <Link
          href="/gestion-bloom/cuenta"
          className="mb-6 flex items-center gap-3 rounded-2xl border border-bloom-gold/50 bg-bloom-gold/10 px-4 py-3 text-sm transition-colors hover:border-bloom-gold"
        >
          <span className="text-2xl" aria-hidden>
            🔐
          </span>
          <span className="flex-1">
            <span className="font-medium">Protege tu cuenta con Face ID o tu huella</span>
            <span className="block text-bloom-muted">
              Así nadie entra aunque sepa tu contraseña. Toma 10 segundos.
            </span>
          </span>
          <span className="shrink-0 text-bloom-gold-text">Activar →</span>
        </Link>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold sm:text-3xl">Perfumes 🌸</h1>
        <div className="flex gap-2 sm:gap-3">
          <button
            onClick={() => {
              setEditando(null);
              setBorrador(null);
              setMostrarForm(true);
            }}
            className="rounded-full bg-bloom-primary px-4 py-2 text-sm font-medium text-white hover:bg-bloom-primary-dark sm:px-5 sm:text-base"
          >
            + Nuevo perfume
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-bloom-danger/40 bg-bloom-danger/10 px-4 py-3 text-sm text-bloom-danger">
          {error} — si tu sesión expiró,{" "}
          <button onClick={salir} className="underline">
            vuelve a iniciar sesión
          </button>
          .
        </p>
      )}

      <BotonImportar />

      {importando && (
        <p className="mt-4 text-sm text-bloom-muted">
          Importando y traduciendo el perfume…
        </p>
      )}

      {mostrarForm && (
        <div className="mt-6">
          <PerfumeForm
            key={editando?.id ?? borrador?.perfume_url ?? "nuevo"}
            inicial={editando ?? undefined}
            borrador={borrador ?? undefined}
            onGuardar={alGuardar}
            onCancelar={() => {
              setMostrarForm(false);
              setEditando(null);
              setBorrador(null);
            }}
          />
        </div>
      )}

      {cargando ? (
        <p className="py-10 text-center text-bloom-muted">Cargando…</p>
      ) : (
        <ul className="mt-8 flex flex-col gap-3">
          {perfumes.length === 0 && !mostrarForm && (
            <p className="py-10 text-center text-bloom-muted">
              Aún no hay perfumes. ¡Crea el primero!
            </p>
          )}
          {perfumes.map((perfume) => (
            <li
              key={perfume.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-bloom-border bg-bloom-card p-3 shadow-sm sm:flex-nowrap sm:gap-4 sm:p-4"
            >
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-white">
                {perfume.imagen ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={perfume.imagen}
                    alt={perfume.nombre}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center opacity-40">
                    🌸
                  </div>
                )}
              </div>
              <div className="min-w-[10rem] flex-1 sm:min-w-0">
                <p className="line-clamp-2 break-words font-medium">{perfume.nombre}</p>
                <p className="text-sm text-bloom-gold-text">
                  {[perfume.marca, ETIQUETA_GENERO[perfume.genero], formatearPrecio(perfume.precio)]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {perfume.actualizado_por && (
                  <p className="text-xs text-bloom-muted">
                    Editado por {perfume.actualizado_por}
                    {perfume.actualizado_en &&
                      ` · ${new Date(perfume.actualizado_en).toLocaleDateString("es-CR", {
                        day: "numeric",
                        month: "short",
                      })}`}
                  </p>
                )}
              </div>
              <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto sm:flex-nowrap">
              <button
                onClick={() => alternarDisponible(perfume)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  perfume.disponible
                    ? "bg-bloom-soft text-bloom-primary"
                    : "bg-bloom-danger/10 text-bloom-danger"
                }`}
              >
                {perfume.disponible ? "Disponible" : "Agotado"}
              </button>
              <button
                onClick={() => {
                  setBorrador(null);
                  setEditando(perfume);
                  setMostrarForm(true);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="rounded-full border border-bloom-border px-3 py-1 text-sm text-bloom-muted hover:border-bloom-gold-text hover:text-bloom-gold-text"
              >
                Editar
              </button>
              <button
                onClick={() => alEliminar(perfume)}
                className="rounded-full border border-bloom-border px-3 py-1 text-sm text-bloom-muted hover:border-bloom-danger hover:text-bloom-danger"
              >
                Eliminar
              </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
