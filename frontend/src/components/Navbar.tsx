"use client";

import Link from "next/link";
import { useCart } from "@/context/CartContext";

export default function Navbar() {
  const { cantidadTotal } = useCart();

  return (
    <header
      className="sticky top-0 z-30 border-b border-bloom-border bg-bloom-bg/85 backdrop-blur"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:py-4">
        <Link href="/" className="flex min-w-0 items-baseline gap-2">
          <span className="font-display text-2xl font-semibold tracking-wide text-bloom-primary sm:text-3xl">
            Bloom
          </span>
          <span className="truncate text-[11px] uppercase tracking-[0.3em] text-bloom-gold-text sm:text-sm">
            perfumes
          </span>
        </Link>
        <Link
          href="/pedido"
          aria-label={`Mi pedido (${cantidadTotal})`}
          className="relative flex shrink-0 items-center gap-2 rounded-full border border-bloom-border bg-white px-3 py-2 text-sm transition-colors hover:border-bloom-primary sm:px-4"
        >
          <span aria-hidden>🛍️</span>
          <span className="hidden sm:inline">Mi pedido</span>
          {cantidadTotal > 0 && (
            <span className="absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-bloom-primary px-1 text-xs font-bold text-white">
              {cantidadTotal}
            </span>
          )}
        </Link>
      </div>
    </header>
  );
}
