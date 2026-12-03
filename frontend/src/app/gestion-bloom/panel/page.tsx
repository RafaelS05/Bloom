"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import BotonImportar from "@/components/BotonImportar";
import PerfumeForm from "@/components/PerfumeForm";
import {
  actualizarPerfume,
  borrarToken,
  crearPerfume,
  eliminarPerfume,
  importarDesdePagina,
  leerToken,
  listarTodosPerfumes,
  type Borrador,
  type Perfume,
  type PerfumeDatos,
} from "@/lib/api";
import { ETIQUETA_GENERO } from "@/lib/formato";

export default function PanelAdmin() {
  const router = useRouter();
  const [perfumes, setPerfumes] = useState<Perfume[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mostrarForm, setMostrarForm] = useState(false);
  const [editando, setEditando] = useState<Perfume | null>(null);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [importando, setImportando] = useState(false);

  const salir = useCallback(() => {
    borrarToken();
    router.push("/gestion-bloom");
  }, [router]);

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
    if (!leerToken()) {
      router.replace("/gestion-bloom");
      return;
    }
    // cargar() solo actualiza estado tras resolver el fetch (no es síncrono)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargar();
  }, [router, cargar]);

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
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold">Panel Bloom 🌸</h1>
        <div className="flex gap-3">
          <button
            onClick={() => {
              setEditando(null);
              setBorrador(null);
              setMostrarForm(true);
            }}
            className="rounded-full bg-bloom-pink px-5 py-2 font-medium text-white hover:bg-bloom-rosa"
          >
            + Nuevo perfume
          </button>
          <button
            onClick={salir}
            className="rounded-full border border-bloom-border px-5 py-2 text-bloom-muted hover:border-bloom-pink hover:text-bloom-text"
          >
            Salir
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-bloom-rosa/40 bg-bloom-rosa/10 px-4 py-3 text-sm text-bloom-rosa">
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
              className="flex items-center gap-4 rounded-2xl border border-bloom-border bg-bloom-card p-4"
            >
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-bloom-surface">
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
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{perfume.nombre}</p>
                <p className="text-sm text-bloom-lila">
                  {ETIQUETA_GENERO[perfume.genero]}
                </p>
              </div>
              <button
                onClick={() => alternarDisponible(perfume)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  perfume.disponible
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-bloom-rosa/15 text-bloom-rosa"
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
                className="rounded-full border border-bloom-border px-3 py-1 text-sm text-bloom-muted hover:border-bloom-lila hover:text-bloom-lila"
              >
                Editar
              </button>
              <button
                onClick={() => alEliminar(perfume)}
                className="rounded-full border border-bloom-border px-3 py-1 text-sm text-bloom-muted hover:border-bloom-rosa hover:text-bloom-rosa"
              >
                Eliminar
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
