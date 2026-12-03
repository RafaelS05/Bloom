"use client";

import Link from "next/link";
import type { Perfil } from "@/lib/api";

type Seccion = "perfumes" | "pedidos" | "cuenta" | "usuarios";

export default function PanelNav({
  perfil,
  actual,
  onSalir,
}: {
  perfil: Perfil | null;
  actual: Seccion;
  onSalir: () => void;
}) {
  const enlaces: [Seccion, string, string][] = [
    ["perfumes", "Perfumes", "/gestion-bloom/panel"],
    ["pedidos", "Pedidos", "/gestion-bloom/pedidos"],
    ["cuenta", "Mi cuenta", "/gestion-bloom/cuenta"],
    ...(perfil?.rol === "admin"
      ? ([["usuarios", "Usuarios", "/gestion-bloom/usuarios"]] as [Seccion, string, string][])
      : []),
  ];

  return (
    <div className="mb-6 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-sm text-bloom-muted">
          {perfil ? (
            <>
              Hola, <span className="font-medium text-bloom-text">{perfil.nombre}</span>
              {perfil.rol === "admin" && (
                <span className="ml-2 rounded-full bg-bloom-gold/15 px-2 py-0.5 text-xs text-bloom-gold-text">
                  admin
                </span>
              )}
            </>
          ) : (
            "Cargando…"
          )}
        </p>
        <button
          onClick={onSalir}
          className="shrink-0 rounded-full border border-bloom-border bg-white px-4 py-1.5 text-sm text-bloom-muted hover:border-bloom-primary hover:text-bloom-text"
        >
          Salir
        </button>
      </div>
      <nav className="sin-barra -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {enlaces.map(([clave, etiqueta, href]) => (
          <Link
            key={clave}
            href={href}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-sm transition-colors ${
              actual === clave
                ? "border-bloom-primary bg-bloom-primary text-white"
                : "border-bloom-border bg-white text-bloom-muted hover:border-bloom-primary hover:text-bloom-text"
            }`}
          >
            {etiqueta}
          </Link>
        ))}
      </nav>
    </div>
  );
}
