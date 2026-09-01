"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/context/CartContext";
import { WHATSAPP_NUMBER } from "@/lib/api";

export default function Pedido() {
  const { items, quitar, cambiarCantidad, vaciar, cantidadTotal } = useCart();
  const [nombre, setNombre] = useState("");
  const [celular, setCelular] = useState("");
  const [pago, setPago] = useState<"contado" | "credito">("contado");
  const [error, setError] = useState("");
  const [enviado, setEnviado] = useState(false);

  const enviarPedido = () => {
    if (!nombre.trim() || !celular.trim()) {
      setError("Por favor escribe tu nombre y tu número de celular.");
      return;
    }
    setError("");
    const lineas = [
      "*Pedido Bloom*",
      "",
      `*Nombre:* ${nombre.trim()}`,
      `*Celular:* +506 ${celular.trim()}`,
      `*Pago:* ${pago === "credito" ? "Crédito" : "Contado"}`,
      "",
      "*Perfumes:*",
      ...items.map((i) => `- ${i.nombre} (x${i.cantidad})`),
    ];
    // wa.me solo acepta dígitos (sin '+', espacios ni guiones)
    const numero = WHATSAPP_NUMBER.replace(/\D/g, "");
    const url = `https://wa.me/${numero}?text=${encodeURIComponent(
      lineas.join("\n")
    )}`;
    window.open(url, "_blank");
    vaciar();
    setEnviado(true);
  };

  if (enviado) {
    return (
      <div className="py-24 text-center">
        <p className="text-4xl">🌸</p>
        <h1 className="mt-4 font-display text-3xl">¡Pedido enviado!</h1>
        <p className="mx-auto mt-2 max-w-md text-bloom-muted">
          Se abrió WhatsApp con tu pedido. Si no se abrió, revisa que tu
          navegador no haya bloqueado la ventana. En breve te confirmaremos el
          precio y la entrega.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-full bg-bloom-pink px-6 py-2.5 font-medium text-white hover:bg-bloom-rosa"
        >
          Volver al catálogo
        </Link>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="py-24 text-center">
        <p className="text-4xl">🛍️</p>
        <h1 className="mt-4 font-display text-3xl">Tu pedido está vacío</h1>
        <p className="mt-2 text-bloom-muted">
          Agrega perfumes desde el catálogo para armar tu pedido.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-full bg-bloom-pink px-6 py-2.5 font-medium text-white hover:bg-bloom-rosa"
        >
          Ver catálogo
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-display text-4xl font-semibold">Mi pedido</h1>

      <ul className="mt-8 flex flex-col gap-4">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-4 rounded-2xl border border-bloom-border bg-bloom-card p-4"
          >
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-bloom-surface">
              {item.imagen ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.imagen}
                  alt={item.nombre}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center opacity-40">
                  🌸
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{item.nombre}</p>
              <p className="text-sm text-bloom-gold">Precio a consultar</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => cambiarCantidad(item.id, item.cantidad - 1)}
                className="h-8 w-8 rounded-full border border-bloom-border hover:border-bloom-pink"
                aria-label="Quitar uno"
              >
                −
              </button>
              <span className="w-6 text-center">{item.cantidad}</span>
              <button
                onClick={() => cambiarCantidad(item.id, item.cantidad + 1)}
                className="h-8 w-8 rounded-full border border-bloom-border hover:border-bloom-pink"
                aria-label="Agregar uno"
              >
                +
              </button>
            </div>
            <button
              onClick={() => quitar(item.id)}
              className="text-bloom-muted transition-colors hover:text-bloom-rosa"
              aria-label={`Quitar ${item.nombre}`}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex items-center justify-between px-2">
        <button
          onClick={vaciar}
          className="text-sm text-bloom-muted underline hover:text-bloom-rosa"
        >
          Vaciar pedido
        </button>
        <p className="text-sm text-bloom-muted">
          {cantidadTotal} {cantidadTotal === 1 ? "perfume" : "perfumes"} · el
          precio se confirma por WhatsApp
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-bloom-border bg-bloom-card p-6">
        <h2 className="font-display text-2xl">Datos para tu pedido</h2>
        <label className="flex flex-col gap-1 text-sm">
          Tu nombre
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej: María Pérez"
            className="rounded-xl border border-bloom-border bg-bloom-surface px-4 py-2.5 outline-none focus:border-bloom-pink"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Tu celular
          <div className="flex items-center overflow-hidden rounded-xl border border-bloom-border bg-bloom-surface focus-within:border-bloom-pink">
            <span className="border-r border-bloom-border px-3 py-2.5 text-bloom-muted">
              +506
            </span>
            <input
              value={celular}
              onChange={(e) => setCelular(e.target.value)}
              placeholder="Ej: 1234 5678"
              inputMode="tel"
              className="w-full bg-transparent px-4 py-2.5 outline-none"
            />
          </div>
        </label>
        <fieldset className="flex flex-col gap-2 text-sm">
          <legend className="mb-1">Forma de pago</legend>
          <div className="flex gap-3">
            {(
              [
                ["contado", "De contado"],
                ["credito", "A crédito"],
              ] as const
            ).map(([valor, etiqueta]) => (
              <label
                key={valor}
                className={`flex-1 cursor-pointer rounded-xl border px-4 py-2.5 text-center transition-colors ${
                  pago === valor
                    ? "border-bloom-pink bg-bloom-pink/15 text-bloom-rosa"
                    : "border-bloom-border bg-bloom-surface hover:border-bloom-pink/50"
                }`}
              >
                <input
                  type="radio"
                  name="pago"
                  value={valor}
                  checked={pago === valor}
                  onChange={() => setPago(valor)}
                  className="sr-only"
                />
                {etiqueta}
              </label>
            ))}
          </div>
        </fieldset>
        {error && <p className="text-sm text-bloom-rosa">{error}</p>}
        <button
          onClick={enviarPedido}
          className="mt-2 flex items-center justify-center gap-2 rounded-full bg-[#25D366] py-3 text-lg font-semibold text-[#0b3d24] transition-opacity hover:opacity-90"
        >
          Enviar pedido por WhatsApp
        </button>
        <p className="text-center text-xs text-bloom-muted">
          Se abrirá WhatsApp con tu pedido y te confirmaremos el precio.
        </p>
      </div>
    </div>
  );
}
