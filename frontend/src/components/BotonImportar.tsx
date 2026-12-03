"use client";

import { useEffect, useRef, useState } from "react";
import { codigoBookmarklet } from "@/lib/bookmarklet";

/** Explica e instala el botón "Importar a Bloom" para la barra de favoritos. */
export default function BotonImportar() {
  const enlace = useRef<HTMLAnchorElement>(null);
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    // React no permite href="javascript:..." como prop, así que se asigna directo al elemento.
    enlace.current?.setAttribute("href", codigoBookmarklet(window.location.origin));
  }, [abierto]);

  return (
    <div className="mt-6 rounded-2xl border border-bloom-border bg-bloom-card p-4 text-sm">
      <button
        type="button"
        onClick={() => setAbierto((a) => !a)}
        className="font-medium text-bloom-lila hover:underline"
      >
        {abierto ? "▾" : "▸"} Importar perfumes desde Fragrantica (computadora)
      </button>
      {abierto && (
        <div className="mt-3 flex flex-col gap-3 text-bloom-muted">
          <p>
            Para perfumes que no aparecen en el buscador. Se instala una sola vez:
          </p>
          <ol className="ml-5 list-decimal space-y-1">
            <li>
              Muestra la barra de favoritos del navegador (Ctrl + Shift + B).
            </li>
            <li>
              Arrastra este botón a la barra:{" "}
              <a
                ref={enlace}
                onClick={(e) => e.preventDefault()}
                className="inline-block cursor-grab rounded-full bg-bloom-pink px-4 py-1.5 font-medium text-white"
              >
                Importar a Bloom
              </a>
            </li>
            <li>
              Abre el perfume en Fragrantica (mejor fragrantica.es, que ya viene
              en español) y haz clic en «Importar a Bloom» en la barra.
            </li>
            <li>
              Se abre este panel con el formulario lleno. Revisa y guarda.
            </li>
          </ol>
        </div>
      )}
    </div>
  );
}
