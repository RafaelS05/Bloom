"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/context/CartContext";
import { listarPerfumes, registrarPedido, WHATSAPP_NUMBER } from "@/lib/api";
import { formatearPrecio, METODOS_ENVIO, type MetodoEnvio } from "@/lib/formato";

export default function Pedido() {
  const { items, quitar, cambiarCantidad, vaciar, cantidadTotal } = useCart();
  const [nombre, setNombre] = useState("");
  const [celular, setCelular] = useState("");
  const [pago, setPago] = useState<"contado" | "credito">("contado");
  const [envio, setEnvio] = useState(false);
  const [metodoEnvio, setMetodoEnvio] = useState<MetodoEnvio | "">("");
  const [direccion, setDireccion] = useState("");
  const [error, setError] = useState("");
  // Perfumes del carrito que se agotaron después de agregarlos.
  const [agotados, setAgotados] = useState<Set<string>>(new Set());

  useEffect(() => {
    listarPerfumes()
      .then((lista) => setAgotados(new Set(lista.filter((p) => !p.disponible).map((p) => p.id))))
      .catch(() => {});
  }, []);

  const conPrecio = items.filter((i) => (i.precio ?? 0) > 0 && !agotados.has(i.id));
  const total = conPrecio.reduce((s, i) => s + (i.precio ?? 0) * i.cantidad, 0);
  const faltanPrecios = conPrecio.length < items.length;
  const [enviado, setEnviado] = useState(false);

  const enviarPedido = () => {
    if (!nombre.trim() || !celular.trim()) {
      setError("Por favor escribe tu nombre y tu número de celular.");
      return;
    }
    if (items.some((i) => agotados.has(i.id))) {
      setError("Quita del pedido los perfumes agotados para poder enviarlo.");
      return;
    }
    if (envio && !metodoEnvio) {
      setError("Elige el método de envío.");
      return;
    }
    if (envio && direccion.trim().length < 10) {
      setError("Escribe la dirección completa para el envío.");
      return;
    }
    setError("");
    const metodo = METODOS_ENVIO.find((m) => m.valor === metodoEnvio);
    const lineas = [
      "*Pedido Bloom*",
      "",
      `*Nombre:* ${nombre.trim()}`,
      `*Celular:* +506 ${celular.trim()}`,
      `*Pago:* ${pago === "credito" ? "Crédito" : "Contado"}`,
      `*Entrega:* ${envio && metodo ? `Envío por ${metodo.etiqueta}` : "Retiro / coordinar"}`,
      ...(envio ? [`*Dirección:* ${direccion.trim()}`] : []),
      "",
      "*Perfumes:*",
      ...items.map((i) =>
        (i.precio ?? 0) > 0
          ? `- ${i.nombre} (x${i.cantidad}) · ${formatearPrecio((i.precio ?? 0) * i.cantidad)}`
          : `- ${i.nombre} (x${i.cantidad}) · precio a consultar`
      ),
      ...(total > 0
        ? [
            "",
            `*Total${faltanPrecios ? " parcial" : ""}:* ${formatearPrecio(total)}${
              envio ? " + envío" : ""
            }`,
          ]
        : []),
    ];
    // wa.me solo acepta dígitos (sin '+', espacios ni guiones)
    const numero = WHATSAPP_NUMBER.replace(/\D/g, "");
    const url = `https://wa.me/${numero}?text=${encodeURIComponent(
      lineas.join("\n")
    )}`;
    // Primero WhatsApp (dentro del clic, si no Safari bloquea la ventana);
    // la copia para el panel se manda en segundo plano.
    window.open(url, "_blank");
    registrarPedido({
      nombre: nombre.trim(),
      celular: celular.trim(),
      pago,
      envio,
      metodo_envio: envio ? metodoEnvio || null : null,
      direccion: envio ? direccion.trim() : "",
      items: items.map((i) => ({ perfume_id: i.id, nombre: i.nombre, cantidad: i.cantidad })),
    });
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
          className="mt-6 inline-block rounded-full bg-bloom-primary px-6 py-2.5 font-medium text-white hover:bg-bloom-primary-dark"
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
          className="mt-6 inline-block rounded-full bg-bloom-primary px-6 py-2.5 font-medium text-white hover:bg-bloom-primary-dark"
        >
          Ver catálogo
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">Mi pedido</h1>

      <ul className="mt-6 flex flex-col gap-3 sm:mt-8 sm:gap-4">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center gap-3 rounded-2xl border border-bloom-border bg-bloom-card p-3 shadow-sm sm:flex-nowrap sm:gap-4 sm:p-4"
          >
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white">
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
            <div className="min-w-[11rem] flex-1 sm:min-w-0">
              <p className="line-clamp-2 break-words font-medium">{item.nombre}</p>
              <p
                className={`text-sm ${
                  (item.precio ?? 0) > 0 ? "font-medium text-bloom-primary" : "text-bloom-gold-text"
                }`}
              >
                {agotados.has(item.id) ? (
                  <span className="font-semibold text-bloom-danger">Agotado · quítalo del pedido</span>
                ) : (
                  formatearPrecio(item.precio)
                )}
                {!agotados.has(item.id) && (item.precio ?? 0) > 0 && item.cantidad > 1 && (
                  <span className="font-normal text-bloom-muted"> c/u</span>
                )}
              </p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <button
                onClick={() => cambiarCantidad(item.id, item.cantidad - 1)}
                className="h-9 w-9 rounded-full border border-bloom-border bg-white hover:border-bloom-primary"
                aria-label="Quitar uno"
              >
                −
              </button>
              <span className="w-6 text-center">{item.cantidad}</span>
              <button
                onClick={() => cambiarCantidad(item.id, item.cantidad + 1)}
                className="h-9 w-9 rounded-full border border-bloom-border bg-white hover:border-bloom-primary"
                aria-label="Agregar uno"
              >
                +
              </button>
            </div>
            <button
              onClick={() => quitar(item.id)}
              className="flex h-9 w-9 items-center justify-center text-bloom-muted transition-colors hover:text-bloom-danger"
              aria-label={`Quitar ${item.nombre}`}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-col-reverse items-start gap-2 px-2 sm:flex-row sm:items-center sm:justify-between">
        <button
          onClick={vaciar}
          className="text-sm text-bloom-muted underline hover:text-bloom-danger"
        >
          Vaciar pedido
        </button>
        <div className="text-sm text-bloom-muted sm:text-right">
          {total > 0 && (
            <p className="text-lg font-semibold text-bloom-text">
              Total{faltanPrecios ? " parcial" : ""}: {formatearPrecio(total)}
            </p>
          )}
          <p>
            {cantidadTotal} {cantidadTotal === 1 ? "perfume" : "perfumes"}
            {faltanPrecios ? " · algunos precios se confirman por WhatsApp" : ""}
            {envio ? " · envío aparte" : ""}
          </p>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-bloom-border bg-bloom-card p-4 shadow-sm sm:p-6">
        <h2 className="font-display text-2xl">Datos para tu pedido</h2>
        <label className="flex flex-col gap-1 text-sm">
          Tu nombre
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej: María Pérez"
            className="w-full rounded-xl border border-bloom-border bg-bloom-surface px-4 py-2.5 outline-none focus:border-bloom-primary"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Tu celular
          <div className="flex items-center overflow-hidden rounded-xl border border-bloom-border bg-bloom-surface focus-within:border-bloom-primary">
            <span className="border-r border-bloom-border px-3 py-2.5 text-bloom-muted">
              +506
            </span>
            <input
              value={celular}
              onChange={(e) => setCelular(e.target.value)}
              placeholder="Ej: 1234 5678"
              inputMode="tel"
              className="w-full min-w-0 bg-transparent px-4 py-2.5 outline-none"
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
                    ? "border-bloom-primary bg-bloom-soft text-bloom-primary"
                    : "border-bloom-border bg-bloom-surface hover:border-bloom-primary/50"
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
        <div className="flex flex-col gap-3 text-sm">
          <label
            className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors ${
              envio
                ? "border-bloom-primary bg-bloom-soft"
                : "border-bloom-border bg-bloom-surface hover:border-bloom-primary/50"
            }`}
          >
            <input
              type="checkbox"
              checked={envio}
              onChange={(e) => setEnvio(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-bloom-primary"
            />
            <span>
              <span className="font-medium">Envío</span>
              <span className="block text-xs text-bloom-muted">
                Márcalo si quieres que te lo enviemos
              </span>
            </span>
          </label>
          {envio && (
            <>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1">Método de envío</legend>
                {METODOS_ENVIO.map((m) => (
                  <label
                    key={m.valor}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 transition-colors ${
                      metodoEnvio === m.valor
                        ? "border-bloom-primary bg-bloom-soft"
                        : "border-bloom-border bg-bloom-surface hover:border-bloom-primary/50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={metodoEnvio === m.valor}
                      onChange={(e) => setMetodoEnvio(e.target.checked ? m.valor : "")}
                      className="h-5 w-5 shrink-0 accent-bloom-primary"
                    />
                    <span>
                      <span className="font-medium">{m.etiqueta}</span>
                      <span className="block text-xs text-bloom-muted">{m.detalle}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <label className="flex flex-col gap-1">
                Dirección de envío
                <textarea
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  rows={3}
                  autoComplete="street-address"
                  placeholder="Provincia, cantón, distrito y otras señas"
                  className="w-full resize-y rounded-xl border border-bloom-border bg-bloom-surface px-4 py-2.5 outline-none focus:border-bloom-primary"
                />
              </label>
            </>
          )}
        </div>
        {error && <p className="text-sm text-bloom-danger">{error}</p>}
        <button
          onClick={enviarPedido}
          className="mt-2 flex items-center justify-center gap-2 rounded-full bg-[#25D366] py-3 text-lg font-semibold text-[#0b3d24] transition-opacity hover:opacity-90"
        >
          Enviar pedido por WhatsApp
        </button>
        <p className="text-center text-xs text-bloom-muted">
          Se abrirá WhatsApp con tu pedido; ahí confirmamos precios por mayor
          {envio ? " y el costo del envío" : ""}.
        </p>
      </div>
    </div>
  );
}
