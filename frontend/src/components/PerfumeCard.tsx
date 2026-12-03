"use client";

import Link from "next/link";
import { useCart } from "@/context/CartContext";
import type { Perfume } from "@/lib/api";
import { ETIQUETA_GENERO, formatearPrecio } from "@/lib/formato";

export default function PerfumeCard({ perfume }: { perfume: Perfume }) {
  const { agregar } = useCart();
  const enlace = `/perfume/${perfume.id}`;
  const agotado = !perfume.disponible;

  return (
    <div className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-bloom-border bg-bloom-card shadow-sm transition-all hover:-translate-y-1 hover:border-bloom-gold/60 hover:shadow-lg">
      <Link href={enlace} className="relative block">
        <div className="aspect-square w-full overflow-hidden bg-white">
          {perfume.imagen ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={perfume.imagen}
              alt={perfume.nombre}
              loading="lazy"
              className={`h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-105 ${
                agotado ? "opacity-50 grayscale" : ""
              }`}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-5xl opacity-30">
              🌸
            </div>
          )}
        </div>
        <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-bloom-gold-text shadow-sm sm:text-[11px]">
          {ETIQUETA_GENERO[perfume.genero]}
        </span>
        {agotado && (
          <span className="absolute right-2 top-2 rounded-full bg-bloom-danger px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white shadow-sm sm:text-[11px]">
            Agotado
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
        {perfume.marca && (
          <p className="truncate text-[11px] uppercase tracking-widest text-bloom-gold-text sm:text-xs">
            {perfume.marca}
          </p>
        )}
        <Link href={enlace}>
          <h3 className="line-clamp-2 break-words font-display text-base font-semibold leading-snug hover:text-bloom-primary sm:text-lg">
            {perfume.nombre}
          </h3>
        </Link>
        <p className="hidden text-sm text-bloom-muted sm:line-clamp-2">
          {perfume.descripcion}
        </p>
        <div className="mt-auto flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-between">
          <span
            className={
              perfume.precio > 0
                ? "text-base font-semibold text-bloom-primary"
                : "text-xs font-medium text-bloom-gold-text sm:text-sm"
            }
          >
            {formatearPrecio(perfume.precio)}
          </span>
          <button
            onClick={() => agregar(perfume)}
            disabled={agotado}
            className="w-full rounded-full bg-bloom-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-bloom-primary-dark active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-bloom-border disabled:text-bloom-muted sm:w-auto sm:py-1.5"
          >
            {agotado ? "Agotado" : "Agregar"}
          </button>
        </div>
      </div>
    </div>
  );
}
