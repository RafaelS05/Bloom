"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Perfume } from "@/lib/api";

export interface ItemCarrito {
  id: string;
  nombre: string;
  imagen: string;
  cantidad: number;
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
    setItems((prev) => {
      const existente = prev.find((i) => i.id === perfume.id);
      if (existente) {
        return prev.map((i) =>
          i.id === perfume.id ? { ...i, cantidad: i.cantidad + 1 } : i
        );
      }
      return [
        ...prev,
        {
          id: perfume.id,
          nombre: perfume.nombre,
          imagen: perfume.imagen,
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
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart debe usarse dentro de CartProvider");
  return ctx;
}
