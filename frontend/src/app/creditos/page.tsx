/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import creditos from "../../../public/notas/creditos.json";

export const metadata: Metadata = { title: "Créditos de imágenes — Bloom Perfumes" };

interface Credito {
  nota: string;
  autor: string;
  licencia: string;
  fuente: string;
}

export default function Creditos() {
  const lista = Object.entries(creditos as Record<string, Credito>).sort((a, b) =>
    a[1].nota.localeCompare(b[1].nota, "es")
  );
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-display text-3xl font-semibold">Créditos de imágenes</h1>
      <p className="mt-2 text-sm text-bloom-muted">
        Las imágenes de las notas olfativas provienen de Wikimedia Commons y se usan
        según sus licencias libres.
      </p>
      {lista.length === 0 ? (
        <p className="mt-8 text-bloom-muted">Aún no hay imágenes con crédito.</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {lista.map(([ruta, c]) => (
            <li key={ruta} className="flex items-center gap-3 text-sm">
              <img
                src={ruta}
                alt={c.nota}
                loading="lazy"
                className="h-10 w-10 rounded-lg object-cover"
              />
              <span>
                <strong>{c.nota}</strong> — {c.autor},{" "}
                <a href={c.fuente} className="underline" target="_blank" rel="noreferrer">
                  {c.licencia}
                </a>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
