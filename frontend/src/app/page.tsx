"use client";

import { useEffect, useState } from "react";
import PerfumeCard from "@/components/PerfumeCard";
import { listarPerfumes, type Perfume } from "@/lib/api";

export default function Catalogo() {
  const [perfumes, setPerfumes] = useState<Perfume[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    listarPerfumes()
      .then(setPerfumes)
      .catch(() => setError("No pudimos cargar el catálogo. Intenta de nuevo."))
      .finally(() => setCargando(false));
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16">
      <section className="py-14 text-center">
        <p className="mb-3 text-sm uppercase tracking-[0.4em] text-bloom-lila">
          Descubre tu fragancia
        </p>
        <h1 className="font-display text-5xl font-semibold sm:text-6xl">
          Donde cada aroma{" "}
          <span className="bg-gradient-to-r from-bloom-pink via-bloom-rosa to-bloom-lila bg-clip-text text-transparent">
            florece
          </span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-bloom-muted">
          Explora nuestro catálogo, arma tu pedido y recíbelo con solo un
          mensaje de WhatsApp.
        </p>
      </section>

      {cargando && (
        <p className="py-10 text-center text-bloom-muted">Cargando catálogo…</p>
      )}
      {error && <p className="py-10 text-center text-bloom-rosa">{error}</p>}
      {!cargando && !error && perfumes.length === 0 && (
        <p className="py-10 text-center text-bloom-muted">
          Pronto tendremos perfumes disponibles. 🌸
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
        {perfumes.map((p) => (
          <PerfumeCard key={p.id} perfume={p} />
        ))}
      </div>
    </div>
  );
}
