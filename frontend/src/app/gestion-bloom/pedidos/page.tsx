"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import PanelNav from "@/components/PanelNav";
import {
  cambiarEstadoPedido,
  eliminarPedido,
  leerToken,
  listarPedidos,
  normalizarNota as normalizar,
  type EstadoPedido,
  type Pedido,
} from "@/lib/api";
import { formatearPrecio, METODOS_ENVIO } from "@/lib/formato";
import { usePerfil } from "@/lib/usePerfil";

const ESTADOS: Record<EstadoPedido, { etiqueta: string; clase: string }> = {
  nuevo: { etiqueta: "Nuevo", clase: "bg-bloom-gold/15 text-bloom-gold-text" },
  confirmado: { etiqueta: "Confirmado", clase: "bg-bloom-soft text-bloom-primary" },
  entregado: { etiqueta: "Entregado", clase: "bg-bloom-primary text-white" },
  cancelado: { etiqueta: "Cancelado", clase: "bg-bloom-danger/10 text-bloom-danger" },
};

const campo =
  "w-full rounded-xl border border-bloom-border bg-white px-4 py-2.5 text-sm outline-none focus:border-bloom-primary";

function fechaHora(iso: string) {
  return new Date(iso).toLocaleString("es-CR", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function Pedidos() {
  const { perfil, salir } = usePerfil();
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const [cliente, setCliente] = useState("");
  const [perfume, setPerfume] = useState("");
  const [cantidadMin, setCantidadMin] = useState("");
  const [estado, setEstado] = useState<EstadoPedido | "">("");

  const cargar = useCallback(async () => {
    try {
      setPedidos(await listarPedidos());
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (!leerToken()) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargar();
  }, [cargar]);

  // Perfumes que aparecen en los pedidos, para sugerir en el filtro.
  const perfumesPedidos = useMemo(
    () =>
      [...new Set(pedidos.flatMap((p) => p.items.map((i) => i.nombre)))].sort((a, b) =>
        a.localeCompare(b, "es")
      ),
    [pedidos]
  );

  const qCliente = normalizar(cliente);
  const qPerfume = normalizar(perfume);
  const minimo = Number(cantidadMin) || 0;

  const coincide = useCallback(
    (nombre: string) => !qPerfume || qPerfume.split(" ").every((w) => normalizar(nombre).includes(w)),
    [qPerfume]
  );

  const visibles = useMemo(
    () =>
      pedidos.filter((p) => {
        if (estado && p.estado !== estado) return false;
        if (qCliente) {
          const texto = normalizar(`${p.nombre} ${p.celular}`);
          if (!qCliente.split(" ").every((w) => texto.includes(w))) return false;
        }
        const items = p.items.filter((i) => coincide(i.nombre));
        if (items.length === 0) return false;
        // Con filtro de perfume, la cantidad es la de ese perfume; si no, la del pedido.
        const unidades = items.reduce((s, i) => s + i.cantidad, 0);
        return unidades >= minimo;
      }),
    [pedidos, estado, qCliente, coincide, minimo]
  );

  const unidades = visibles.reduce(
    (s, p) => s + p.items.filter((i) => coincide(i.nombre)).reduce((t, i) => t + i.cantidad, 0),
    0
  );
  const total = visibles
    .filter((p) => p.estado !== "cancelado")
    .reduce((s, p) => s + p.total, 0);
  const hayFiltros = Boolean(cliente || perfume || cantidadMin || estado);

  const limpiar = () => {
    setCliente("");
    setPerfume("");
    setCantidadMin("");
    setEstado("");
  };

  const alCambiarEstado = async (p: Pedido, nuevo: EstadoPedido) => {
    try {
      const actualizado = await cambiarEstadoPedido(p.id, nuevo);
      setPedidos((lista) => lista.map((x) => (x.id === p.id ? actualizado : x)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cambiar");
    }
  };

  const alEliminar = async (p: Pedido) => {
    if (!confirm(`¿Eliminar el pedido de ${p.nombre}? No se puede deshacer.`)) return;
    try {
      await eliminarPedido(p.id);
      setPedidos((lista) => lista.filter((x) => x.id !== p.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar");
    }
  };

  const chip = (activo: boolean) =>
    `shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors ${
      activo
        ? "border-bloom-primary bg-bloom-primary text-white"
        : "border-bloom-border bg-white text-bloom-muted hover:border-bloom-primary hover:text-bloom-text"
    }`;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-10">
      <PanelNav perfil={perfil} actual="pedidos" onSalir={salir} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold sm:text-3xl">Pedidos</h1>
        <button
          onClick={() => {
            setCargando(true);
            cargar();
          }}
          className="rounded-full border border-bloom-border bg-white px-4 py-1.5 text-sm text-bloom-muted hover:border-bloom-primary hover:text-bloom-text"
        >
          ↻ Actualizar
        </button>
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-bloom-border bg-bloom-card p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_9rem]">
          <label className="flex flex-col gap-1 text-xs text-bloom-muted">
            Cliente
            <input
              type="search"
              value={cliente}
              onChange={(e) => setCliente(e.target.value)}
              placeholder="Nombre o celular"
              className={campo}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-bloom-muted">
            Perfume
            <input
              type="search"
              value={perfume}
              onChange={(e) => setPerfume(e.target.value)}
              placeholder="Ej: Sauvage"
              list="perfumes-pedidos"
              className={campo}
            />
            <datalist id="perfumes-pedidos">
              {perfumesPedidos.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </label>
          <label className="flex flex-col gap-1 text-xs text-bloom-muted">
            Cantidad mínima
            <input
              value={cantidadMin}
              onChange={(e) => setCantidadMin(e.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              placeholder="Ej: 3"
              className={campo}
            />
          </label>
        </div>
        <div className="sin-barra -mx-4 flex gap-2 overflow-x-auto px-4">
          <button onClick={() => setEstado("")} className={chip(estado === "")}>
            Todos
          </button>
          {(Object.keys(ESTADOS) as EstadoPedido[]).map((e) => (
            <button key={e} onClick={() => setEstado(estado === e ? "" : e)} className={chip(estado === e)}>
              {ESTADOS[e].etiqueta}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-bloom-danger/40 bg-bloom-danger/10 px-4 py-3 text-sm text-bloom-danger">
          {error}
        </p>
      )}

      {!cargando && pedidos.length > 0 && (
        <p className="mt-4 text-sm text-bloom-muted">
          <span className="font-medium text-bloom-text">
            {visibles.length} {visibles.length === 1 ? "pedido" : "pedidos"}
          </span>{" "}
          · {unidades} {unidades === 1 ? "unidad" : "unidades"}
          {perfume ? " de ese perfume" : ""}
          {total > 0 && ` · ${formatearPrecio(total)} (sin cancelados)`}
          {hayFiltros && (
            <>
              {" · "}
              <button onClick={limpiar} className="text-bloom-primary underline">
                quitar filtros
              </button>
            </>
          )}
        </p>
      )}

      {cargando ? (
        <p className="py-10 text-center text-bloom-muted">Cargando…</p>
      ) : pedidos.length === 0 ? (
        <p className="py-10 text-center text-bloom-muted">
          Todavía no hay pedidos. Aparecerán aquí cuando un cliente envíe uno por WhatsApp.
        </p>
      ) : visibles.length === 0 ? (
        <p className="py-10 text-center text-bloom-muted">Ningún pedido coincide con los filtros.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {visibles.map((p) => {
            const metodo = METODOS_ENVIO.find((m) => m.valor === p.metodo_envio);
            return (
              <li
                key={p.id}
                className={`flex flex-col gap-3 rounded-2xl border border-bloom-border bg-bloom-card p-4 shadow-sm ${
                  p.estado === "cancelado" ? "opacity-60" : ""
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">{p.nombre}</p>
                    <p className="text-sm text-bloom-muted">
                      <a
                        href={`https://wa.me/506${p.celular}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-bloom-primary underline"
                      >
                        +506 {p.celular}
                      </a>{" "}
                      · {fechaHora(p.creado)}
                    </p>
                  </div>
                  <select
                    value={p.estado}
                    onChange={(e) => alCambiarEstado(p, e.target.value as EstadoPedido)}
                    aria-label={`Estado del pedido de ${p.nombre}`}
                    className={`rounded-full border-0 px-3 py-1 text-sm font-medium ${ESTADOS[p.estado].clase}`}
                  >
                    {(Object.keys(ESTADOS) as EstadoPedido[]).map((e) => (
                      <option key={e} value={e}>
                        {ESTADOS[e].etiqueta}
                      </option>
                    ))}
                  </select>
                </div>

                <ul className="flex flex-col gap-1 text-sm">
                  {p.items.map((i) => (
                    <li
                      key={i.perfume_id + i.nombre}
                      className={`flex justify-between gap-3 rounded-lg px-2 py-1 ${
                        perfume && coincide(i.nombre) ? "bg-bloom-gold/15" : ""
                      }`}
                    >
                      <span className="min-w-0 break-words">
                        <span className="font-medium">{i.cantidad}×</span> {i.nombre}
                      </span>
                      <span className="shrink-0 text-bloom-muted">
                        {i.precio_unitario > 0
                          ? formatearPrecio(i.precio_unitario * i.cantidad)
                          : "a consultar"}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-end justify-between gap-2 border-t border-bloom-border pt-3 text-sm">
                  <div className="min-w-0 text-bloom-muted">
                    <p>
                      Pago {p.pago === "credito" ? "a crédito" : "de contado"} ·{" "}
                      {p.envio ? `Envío por ${metodo?.etiqueta ?? p.metodo_envio}` : "Retiro / coordinar"}
                    </p>
                    {p.envio && p.direccion && <p className="break-words">📍 {p.direccion}</p>}
                    {p.actualizado_por && (
                      <p className="text-xs">Último cambio: {p.actualizado_por}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    {p.total > 0 && (
                      <p className="font-semibold text-bloom-text">{formatearPrecio(p.total)}</p>
                    )}
                    {perfil?.rol === "admin" && (
                      <button
                        onClick={() => alEliminar(p)}
                        className="text-xs text-bloom-muted underline hover:text-bloom-danger"
                      >
                        Eliminar
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
