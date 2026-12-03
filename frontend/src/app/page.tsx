"use client";

import { useEffect, useMemo, useState } from "react";
import PerfumeCard from "@/components/PerfumeCard";
import { listarPerfumes, normalizarNota as normalizar, type Genero, type Perfume } from "@/lib/api";
import { ETIQUETA_GENERO } from "@/lib/formato";

const GENEROS = Object.entries(ETIQUETA_GENERO) as [Genero, string][];

export default function Catalogo() {
  const [perfumes, setPerfumes] = useState<Perfume[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [genero, setGenero] = useState<Genero | "">("");
  const [marca, setMarca] = useState("");

  useEffect(() => {
    listarPerfumes()
      .then(setPerfumes)
      .catch(() => setError("No pudimos cargar el catálogo. Intenta de nuevo."))
      .finally(() => setCargando(false));
  }, []);

  const marcas = useMemo(
    () =>
      [...new Set(perfumes.map((p) => p.marca?.trim()).filter(Boolean) as string[])].sort(
        (a, b) => a.localeCompare(b, "es")
      ),
    [perfumes]
  );

  const visibles = useMemo(() => {
    const q = normalizar(busqueda);
    return perfumes.filter((p) => {
      if (genero && p.genero !== genero) return false;
      if (marca && p.marca !== marca) return false;
      if (!q) return true;
      const texto = normalizar(
        [p.nombre, p.marca, p.descripcion, ...p.notas_salida, ...p.notas_medias, ...p.notas_base]
          .filter(Boolean)
          .join(" ")
      );
      return q.split(" ").every((palabra) => texto.includes(palabra));
    });
  }, [perfumes, busqueda, genero, marca]);

  const hayFiltros = Boolean(busqueda || genero || marca);
  const limpiar = () => {
    setBusqueda("");
    setGenero("");
    setMarca("");
  };

  const chip = (activo: boolean) =>
    `shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors sm:px-4 ${
      activo
        ? "border-bloom-primary bg-bloom-primary text-white"
        : "border-bloom-border bg-white text-bloom-muted hover:border-bloom-primary hover:text-bloom-text"
    }`;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16">
      <section className="py-10 text-center sm:py-14">
        <p className="mb-3 text-xs uppercase tracking-[0.35em] text-bloom-gold-text sm:text-sm">
          Descubre tu fragancia
        </p>
        <h1 className="font-display text-4xl font-semibold leading-tight sm:text-6xl">
          Donde cada aroma{" "}
          <span className="bg-gradient-to-r from-bloom-primary to-bloom-gold bg-clip-text text-transparent">
            florece
          </span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-sm text-bloom-muted sm:text-base">
          Explora nuestro catálogo, arma tu pedido y recíbelo con solo un
          mensaje de WhatsApp.
        </p>
      </section>

      {perfumes.length > 0 && (
        <div className="sticky top-[calc(env(safe-area-inset-top)+3.6rem)] z-20 -mx-4 mb-6 flex flex-col gap-3 border-b border-bloom-border bg-bloom-bg/90 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:rounded-2xl sm:border sm:bg-white sm:p-4 sm:shadow-sm">
          <div className="flex gap-2">
            <label className="relative flex-1">
              <span className="sr-only">Buscar perfume</span>
              <span
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-bloom-muted"
              >
                🔍
              </span>
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por nombre, marca o nota…"
                enterKeyHint="search"
                className="w-full rounded-full border border-bloom-border bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-bloom-primary"
              />
            </label>
            {marcas.length > 0 && (
              <select
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
                aria-label="Filtrar por marca"
                className="w-32 shrink-0 rounded-full border border-bloom-border bg-white px-3 py-2.5 text-sm outline-none focus:border-bloom-primary sm:w-48"
              >
                <option value="">Todas las marcas</option>
                {marcas.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="sin-barra -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <button onClick={() => setGenero("")} className={chip(genero === "")}>
              Todos
            </button>
            {GENEROS.map(([valor, etiqueta]) => (
              <button
                key={valor}
                onClick={() => setGenero(genero === valor ? "" : valor)}
                className={chip(genero === valor)}
              >
                {etiqueta}
              </button>
            ))}
          </div>
        </div>
      )}

      {cargando && (
        <p className="py-10 text-center text-bloom-muted">Cargando catálogo…</p>
      )}
      {error && <p className="py-10 text-center text-bloom-danger">{error}</p>}
      {!cargando && !error && perfumes.length === 0 && (
        <p className="py-10 text-center text-bloom-muted">
          Pronto tendremos perfumes disponibles. 🌸
        </p>
      )}
      {perfumes.length > 0 && visibles.length === 0 && (
        <div className="py-10 text-center text-bloom-muted">
          <p>No encontramos perfumes con esos filtros.</p>
          <button onClick={limpiar} className="mt-3 text-bloom-primary underline">
            Quitar filtros
          </button>
        </div>
      )}
      {hayFiltros && visibles.length > 0 && (
        <p className="mb-3 text-sm text-bloom-muted">
          {visibles.length} {visibles.length === 1 ? "perfume" : "perfumes"} ·{" "}
          <button onClick={limpiar} className="text-bloom-primary underline">
            quitar filtros
          </button>
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
        {visibles.map((p) => (
          <PerfumeCard key={p.id} perfume={p} />
        ))}
      </div>
    </div>
  );
}
