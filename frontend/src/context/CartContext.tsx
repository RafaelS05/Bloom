"use client";

import Link from "next/link";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Perfume } from "@/lib/api";

export interface ItemCarrito {
  id: string;
  nombre: string;
  imagen: string;
  cantidad: number;
  /** Precio unitario en colones (0 = a consultar). Puede faltar en carritos viejos. */
  precio?: number;
}

interface CartContextValue {
  items: ItemCarrito[];
  agregar: (perfume: Perfume) => void;
  quitar: (id: string) => void;
  cambiarCantidad: (id: string, cantidad: number) => void;
  vaciar: () => void;
  cantidadTotal: number;
}

const CartContext = createContext<CartContextValue | null>(null);

const STORAGE_KEY = "bloom_carrito";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ItemCarrito[]>([]);
  const [hidratado, setHidratado] = useState(false);
  const [aviso, setAviso] = useState<{ nombre: string; clave: number } | null>(
    null
  );
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined);

  const avisar = useCallback((nombre: string) => {
    clearTimeout(temporizador.current);
    setAviso({ nombre, clave: Date.now() });
    temporizador.current = setTimeout(() => setAviso(null), 2600);
  }, []);

  // Se hidrata desde localStorage tras montar para no romper el SSR
  useEffect(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (guardado) setItems(JSON.parse(guardado));
    } catch {}
    setHidratado(true);
  }, []);

  useEffect(() => {
    if (!hidratado) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {}
  }, [items, hidratado]);

  const agregar = (perfume: Perfume) => {
    if (!perfume.disponible) return; // agotado: no se puede pedir
    // La marca va en el nombre para que llegue en el mensaje de WhatsApp.
    const nombre = perfume.marca
      ? `${perfume.nombre} - ${perfume.marca}`
      : perfume.nombre;
    avisar(nombre);
    setItems((prev) => {
      const existente = prev.find((i) => i.id === perfume.id);
      if (existente) {
        return prev.map((i) =>
          i.id === perfume.id
            ? { ...i, precio: perfume.precio, cantidad: i.cantidad + 1 }
            : i
        );
      }
      return [
        ...prev,
        {
          id: perfume.id,
          nombre,
          imagen: perfume.imagen,
          precio: perfume.precio,
          cantidad: 1,
        },
      ];
    });
  };

  const quitar = (id: string) =>
    setItems((prev) => prev.filter((i) => i.id !== id));

  const cambiarCantidad = (id: string, cantidad: number) => {
    if (cantidad < 1) return quitar(id);
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, cantidad } : i))
    );
  };

  const vaciar = () => setItems([]);

  const cantidadTotal = useMemo(
    () => items.reduce((suma, i) => suma + i.cantidad, 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{ items, agregar, quitar, cambiarCantidad, vaciar, cantidadTotal }}
    >
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 1rem)" }}
      >
        {aviso && (
          <div
            key={aviso.clave}
            className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-bloom-gold/40 bg-bloom-primary px-4 py-3 text-sm text-white shadow-xl"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-bloom-gold font-bold text-bloom-primary-dark">
              ✓
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{aviso.nombre}</span>
              <span className="text-white/80">se agregó a tu pedido</span>
            </span>
            <Link
              href="/pedido"
              onClick={() => setAviso(null)}
              className="shrink-0 rounded-full bg-white px-3 py-1.5 font-medium text-bloom-primary"
            >
              Ver pedido
            </Link>
          </div>
        )}
      </div>
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart debe usarse dentro de CartProvider");
  return ctx;
}
