"use client";

import Link from "next/link";
import { useCart } from "@/context/CartContext";

export default function Navbar() {
  const { cantidadTotal } = useCart();

  return (
    <header className="sticky top-0 z-20 border-b border-bloom-border bg-bloom-bg/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="font-display text-3xl font-semibold tracking-wide text-bloom-text">
            Bloom
          </span>
          <span className="text-sm uppercase tracking-[0.3em] text-bloom-pink">
            perfumes
          </span>
        </Link>
        <Link
          href="/pedido"
          className="relative flex items-center gap-2 rounded-full border border-bloom-border bg-bloom-surface px-4 py-2 text-sm transition-colors hover:border-bloom-pink"
        >
          <span aria-hidden>🛍️</span>
          <span>Mi pedido</span>
          {cantidadTotal > 0 && (
            <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-bloom-pink text-xs font-bold text-white">
              {cantidadTotal}
            </span>
          )}
        </Link>
      </div>
    </header>
  );
}
