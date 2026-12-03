"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "@/context/CartContext";
import NotaChip from "@/components/NotaChip";
import { imagenDeNota, obtenerPerfume, type Perfume } from "@/lib/api";
import { ETIQUETA_GENERO, formatearPrecio } from "@/lib/formato";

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
      <h3 className="mb-2 text-sm uppercase tracking-widest text-bloom-gold-text">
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
        <p className="text-bloom-danger">{error}</p>
        <Link href="/" className="mt-4 inline-block text-bloom-gold-text underline">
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
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
      <Link href="/" className="text-sm text-bloom-muted hover:text-bloom-text">
        ← Volver al catálogo
      </Link>
      <div className="mt-4 grid gap-6 sm:mt-6 md:grid-cols-2 md:gap-10">
        <div className="overflow-hidden rounded-3xl border border-bloom-border bg-white md:sticky md:top-24 md:self-start">
          {perfume.imagen ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={perfume.imagen}
              alt={perfume.nombre}
              className={`aspect-square w-full object-contain p-4 ${
                perfume.disponible ? "" : "opacity-50 grayscale"
              }`}
            />
          ) : (
            <div className="flex aspect-square items-center justify-center text-7xl opacity-40">
              🌸
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
          <div>
            <span className="rounded-full border border-bloom-border bg-bloom-surface px-3 py-1 text-xs uppercase tracking-widest text-bloom-gold-text">
              {ETIQUETA_GENERO[perfume.genero]}
            </span>
            {!perfume.disponible && (
              <span className="ml-2 rounded-full bg-bloom-danger px-3 py-1 text-xs font-semibold uppercase tracking-widest text-white">
                Agotado
              </span>
            )}
            {perfume.marca && (
              <p className="mt-3 text-sm uppercase tracking-widest text-bloom-gold-text">
                {perfume.marca}
              </p>
            )}
            <h1 className="mt-1 break-words font-display text-3xl font-semibold leading-tight sm:text-4xl">
              {perfume.nombre}
            </h1>
            {perfume.precio > 0 ? (
              <p className="mt-2 text-2xl font-semibold text-bloom-primary">
                {formatearPrecio(perfume.precio)}
                <span className="ml-2 align-middle text-sm font-normal text-bloom-muted">
                  · precio por mayor por WhatsApp
                </span>
              </p>
            ) : (
              <p className="mt-2 font-medium text-bloom-gold-text sm:text-lg">
                Precio a consultar por WhatsApp
              </p>
            )}
          </div>
          {perfume.descripcion && (
            <p className="leading-relaxed text-bloom-muted">
              {perfume.descripcion}
            </p>
          )}
          <div className="flex flex-col gap-5 rounded-2xl border border-bloom-border bg-bloom-card p-4 shadow-sm sm:p-5">
            <h2 className="font-display text-xl">Pirámide olfativa</h2>
            <Notas titulo="Notas de salida" notas={perfume.notas_salida} imagenes={perfume.notas_imagenes} />
            <Notas titulo="Notas medias" notas={perfume.notas_medias} imagenes={perfume.notas_imagenes} />
            <Notas titulo="Notas base" notas={perfume.notas_base} imagenes={perfume.notas_imagenes} />
          </div>
          {!perfume.disponible && (
            <p className="rounded-xl border border-bloom-danger/30 bg-bloom-danger/5 px-4 py-3 text-sm text-bloom-danger">
              Este perfume está agotado por ahora. Escríbenos por WhatsApp si quieres
              que te avisemos cuando vuelva.
            </p>
          )}
          <button
            onClick={alAgregar}
            disabled={!perfume.disponible}
            className="disabled:cursor-not-allowed disabled:bg-bloom-border disabled:text-bloom-muted disabled:shadow-none sticky bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-10 rounded-full bg-bloom-primary py-3 text-lg font-medium text-white shadow-lg transition-colors hover:bg-bloom-primary-dark md:static md:shadow-none"
          >
            {!perfume.disponible
              ? "Agotado"
              : agregado
                ? "✓ Agregado al pedido"
                : "Agregar al pedido"}
          </button>
        </div>
      </div>
    </div>
  );
}
