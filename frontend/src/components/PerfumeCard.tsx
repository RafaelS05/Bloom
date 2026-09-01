"use client";

import Link from "next/link";
import { useCart } from "@/context/CartContext";
import type { Perfume } from "@/lib/api";
import { ETIQUETA_GENERO } from "@/lib/formato";

export default function PerfumeCard({ perfume }: { perfume: Perfume }) {
  const { agregar } = useCart();

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-bloom-border bg-bloom-card transition-all hover:-translate-y-1 hover:border-bloom-pink/60 hover:shadow-lg hover:shadow-bloom-pink/10">
      <Link href={`/perfume/${perfume.id}`} className="block">
        <div className="aspect-square w-full overflow-hidden bg-bloom-surface">
          {perfume.imagen ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={perfume.imagen}
              alt={perfume.nombre}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-5xl opacity-40">
              🌸
            </div>
          )}
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <Link href={`/perfume/${perfume.id}`}>
            <h3 className="font-display text-lg font-semibold leading-snug hover:text-bloom-rosa">
              {perfume.nombre}
            </h3>
          </Link>
          <span className="mt-0.5 shrink-0 rounded-full border border-bloom-border bg-bloom-surface px-2 py-0.5 text-[11px] uppercase tracking-wide text-bloom-lila">
            {ETIQUETA_GENERO[perfume.genero]}
          </span>
        </div>
        <p className="line-clamp-2 text-sm text-bloom-muted">
          {perfume.descripcion}
        </p>
        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="text-sm font-medium text-bloom-gold">
            Precio a consultar
          </span>
          <button
            onClick={() => agregar(perfume)}
            className="rounded-full bg-bloom-pink px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-bloom-rosa"
          >
            Agregar
          </button>
        </div>
      </div>
    </div>
  );
}
