"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import { buscarReferencias, type Referencia } from "@/lib/api";

interface Props {
  valor: string;
  onCambiar: (texto: string) => void;
  onElegir: (referencia: Referencia) => void;
  className?: string;
}

type Estado = "inactivo" | "buscando" | "listo" | "error";

/**
 * Campo de nombre con lista desplegable: busca en PerfumAPI mientras se escribe,
 * pero también acepta texto libre si el perfume no aparece.
 */
export default function BuscadorPerfume({ valor, onCambiar, onElegir, className }: Props) {
  const [resultados, setResultados] = useState<Referencia[]>([]);
  const [estado, setEstado] = useState<Estado>("inactivo");
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(-1);
  const [lento, setLento] = useState(false);
  // Solo se busca cuando la persona escribe, no cuando el formulario se rellena solo.
  const [consulta, setConsulta] = useState("");
  const contenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = consulta.trim();
    if (q.length < 2) return;
    const control = new AbortController();
    const espera = setTimeout(async () => {
      setEstado("buscando");
      setLento(false);
      const aviso = setTimeout(() => setLento(true), 4000);
      try {
        const encontrados = await buscarReferencias(q, control.signal);
        setResultados(encontrados);
        setActivo(-1);
        setEstado("listo");
      } catch {
        if (!control.signal.aborted) setEstado("error");
      } finally {
        clearTimeout(aviso);
      }
    }, 400);
    return () => {
      clearTimeout(espera);
      control.abort();
    };
  }, [consulta]);

  useEffect(() => {
    const alTocarFuera = (e: MouseEvent) => {
      if (!contenedor.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("mousedown", alTocarFuera);
    return () => document.removeEventListener("mousedown", alTocarFuera);
  }, []);

  const elegir = (r: Referencia) => {
    setAbierto(false);
    setResultados([]);
    setEstado("inactivo");
    onElegir(r);
  };

  const alEscribir = (texto: string) => {
    onCambiar(texto);
    setConsulta(texto);
    setAbierto(true);
    if (texto.trim().length < 2) {
      setResultados([]);
      setEstado("inactivo");
    }
  };

  const alTeclear = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!abierto || resultados.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActivo((i) => (i + 1) % resultados.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActivo((i) => (i <= 0 ? resultados.length - 1 : i - 1));
    } else if (e.key === "Enter" && activo >= 0) {
      e.preventDefault();
      elegir(resultados[activo]);
    } else if (e.key === "Escape") {
      setAbierto(false);
    }
  };

  const mostrarLista = abierto && estado !== "inactivo";

  return (
    <div ref={contenedor} className="relative">
      <input
        value={valor}
        onChange={(e) => alEscribir(e.target.value)}
        onFocus={() => setAbierto(true)}
        onKeyDown={alTeclear}
        placeholder="Escribe para buscar (ej. Sauvage)"
        autoComplete="off"
        role="combobox"
        aria-expanded={mostrarLista}
        aria-controls="buscador-perfume-lista"
        className={`w-full ${className ?? ""}`}
      />
      {mostrarLista && (
        <div
          id="buscador-perfume-lista"
          role="listbox"
          className="absolute z-20 mt-1 max-h-80 w-full overflow-y-auto rounded-xl border border-bloom-border bg-bloom-surface shadow-lg"
        >
          {estado === "buscando" && (
            <p className="px-4 py-3 text-sm text-bloom-muted">
              Buscando…
              {lento && " La primera búsqueda puede tardar hasta 1 minuto."}
            </p>
          )}
          {estado === "error" && (
            <p className="px-4 py-3 text-sm text-bloom-danger">
              No se pudo buscar. Escribe el nombre a mano.
            </p>
          )}
          {estado === "listo" && resultados.length === 0 && (
            <p className="px-4 py-3 text-sm text-bloom-muted">
              Sin resultados. Escribe el nombre y las notas a mano.
            </p>
          )}
          {estado === "listo" &&
            resultados.map((r, i) => (
              <button
                key={r.perfume_url}
                type="button"
                role="option"
                aria-selected={i === activo}
                onMouseEnter={() => setActivo(i)}
                onClick={() => elegir(r)}
                className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm ${
                  i === activo ? "bg-bloom-card" : ""
                }`}
              >
                {r.imagen_url ? (
                  <img
                    src={r.imagen_url}
                    alt=""
                    loading="lazy"
                    className="h-10 w-8 rounded bg-white object-contain"
                  />
                ) : (
                  <span className="h-10 w-8 rounded bg-bloom-card" />
                )}
                <span className="flex flex-col">
                  <span>{r.nombre}</span>
                  <span className="text-xs text-bloom-muted">{r.marca}</span>
                </span>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
