"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "@/context/CartContext";
import NotaChip from "@/components/NotaChip";
import { imagenDeNota, obtenerPerfume, type Perfume } from "@/lib/api";
import { ETIQUETA_GENERO } from "@/lib/formato";

function Notas({
  titulo,
  notas,
  imagenes,
}: {
  titulo: string;
  notas: string[];
  imagenes?: Record<string, string>;
}) {
  if (notas.length === 0) return null;
  return (
    <div>
      <h3 className="mb-2 text-sm uppercase tracking-widest text-bloom-lila">
        {titulo}
      </h3>
      <div className="flex flex-wrap items-start gap-3">
        {notas.map((nota) => (
          <NotaChip
            key={nota}
            nombre={nota}
            imagen={imagenDeNota(nota, imagenes)}
            tamano="grande"
          />
        ))}
      </div>
    </div>
  );
}

export default function DetallePerfume() {
  const { id } = useParams<{ id: string }>();
  const { agregar } = useCart();
  const [perfume, setPerfume] = useState<Perfume | null>(null);
  const [error, setError] = useState("");
  const [agregado, setAgregado] = useState(false);

  useEffect(() => {
    if (!id) return;
    obtenerPerfume(id)
      .then(setPerfume)
      .catch(() => setError("No encontramos este perfume."));
  }, [id]);

  if (error) {
    return (
      <div className="py-20 text-center">
        <p className="text-bloom-rosa">{error}</p>
        <Link href="/" className="mt-4 inline-block text-bloom-lila underline">
          Volver al catálogo
        </Link>
      </div>
    );
  }

  if (!perfume) {
    return <p className="py-20 text-center text-bloom-muted">Cargando…</p>;
  }

  const alAgregar = () => {
    agregar(perfume);
    setAgregado(true);
    setTimeout(() => setAgregado(false), 1500);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link href="/" className="text-sm text-bloom-muted hover:text-bloom-text">
        ← Volver al catálogo
      </Link>
      <div className="mt-6 grid gap-10 md:grid-cols-2">
        <div className="overflow-hidden rounded-3xl border border-bloom-border bg-bloom-card">
          {perfume.imagen ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={perfume.imagen}
              alt={perfume.nombre}
              className="aspect-square w-full object-cover"
            />
          ) : (
            <div className="flex aspect-square items-center justify-center text-7xl opacity-40">
              🌸
            </div>
          )}
        </div>
        <div className="flex flex-col gap-6">
          <div>
            <span className="rounded-full border border-bloom-border bg-bloom-surface px-3 py-1 text-xs uppercase tracking-widest text-bloom-lila">
              {ETIQUETA_GENERO[perfume.genero]}
            </span>
            <h1 className="mt-3 font-display text-4xl font-semibold">
              {perfume.nombre}
            </h1>
            <p className="mt-2 text-lg font-medium text-bloom-gold">
              Precio a consultar por WhatsApp
            </p>
          </div>
          {perfume.descripcion && (
            <p className="leading-relaxed text-bloom-muted">
              {perfume.descripcion}
            </p>
          )}
          <div className="flex flex-col gap-5 rounded-2xl border border-bloom-border bg-bloom-card p-5">
            <h2 className="font-display text-xl">Pirámide olfativa</h2>
            <Notas titulo="Notas de salida" notas={perfume.notas_salida} imagenes={perfume.notas_imagenes} />
            <Notas titulo="Notas medias" notas={perfume.notas_medias} imagenes={perfume.notas_imagenes} />
            <Notas titulo="Notas base" notas={perfume.notas_base} imagenes={perfume.notas_imagenes} />
          </div>
          <button
            onClick={alAgregar}
            className="rounded-full bg-bloom-pink py-3 text-lg font-medium text-white transition-colors hover:bg-bloom-rosa"
          >
            {agregado ? "✓ Agregado al pedido" : "Agregar al pedido"}
          </button>
        </div>
      </div>
    </div>
  );
}
