"use client";

import imageCompression from "browser-image-compression";
import { useState } from "react";
import BuscadorPerfume from "@/components/BuscadorPerfume";
import NotaChip from "@/components/NotaChip";
import {
  imagenDeNota,
  importarReferencia,
  type Borrador,
  type Genero,
  type Perfume,
  type PerfumeDatos,
  type Referencia,
} from "@/lib/api";
import { ETIQUETA_GENERO } from "@/lib/formato";

interface Props {
  inicial?: Perfume;
  /** Datos para rellenar un perfume nuevo (p. ej. importado con el bookmarklet). */
  borrador?: Borrador;
  onGuardar: (datos: PerfumeDatos) => Promise<void>;
  onCancelar: () => void;
}

function notasATexto(notas: string[]): string {
  return notas.join(", ");
}

function textoANotas(texto: string): string[] {
  return texto
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean);
}

export default function PerfumeForm({
  inicial,
  borrador,
  onGuardar,
  onCancelar,
}: Props) {
  const base = inicial ?? borrador;
  const [nombre, setNombre] = useState(base?.nombre ?? "");
  const [marca, setMarca] = useState(base?.marca ?? "");
  // Texto para que el campo pueda quedar vacío; 0 / vacío = "Precio a consultar".
  const [precio, setPrecio] = useState(
    inicial?.precio ? String(inicial.precio) : ""
  );
  const [descripcion, setDescripcion] = useState(base?.descripcion ?? "");
  const [notasSalida, setNotasSalida] = useState(
    notasATexto(base?.notas_salida ?? [])
  );
  const [notasMedias, setNotasMedias] = useState(
    notasATexto(base?.notas_medias ?? [])
  );
  const [notasBase, setNotasBase] = useState(
    notasATexto(base?.notas_base ?? [])
  );
  const [genero, setGenero] = useState<Genero>(base?.genero ?? "unisex");
  const [imagen, setImagen] = useState(inicial?.imagen ?? borrador?.imagen ?? "");
  const [disponible, setDisponible] = useState(inicial?.disponible ?? true);
  const [notasImagenes, setNotasImagenes] = useState<Record<string, string>>(
    base?.notas_imagenes ?? {}
  );
  const [importando, setImportando] = useState(false);
  const [procesandoImagen, setProcesandoImagen] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const alElegirImagen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    // Permite volver a elegir el mismo archivo después de quitarlo.
    e.target.value = "";
    if (!archivo) return;
    setProcesandoImagen(true);
    setError("");
    try {
      const comprimida = await imageCompression(archivo, {
        maxSizeMB: 0.15,
        maxWidthOrHeight: 900,
        useWebWorker: true,
      });
      const dataUrl = await imageCompression.getDataUrlFromFile(comprimida);
      setImagen(dataUrl);
    } catch {
      setError("No pudimos procesar la imagen. Intenta con otra.");
    } finally {
      setProcesandoImagen(false);
    }
  };

  const alElegirReferencia = async (ref: Referencia) => {
    setNombre(ref.nombre);
    setMarca(ref.marca);
    setImportando(true);
    setError("");
    try {
      const b = await importarReferencia(ref.perfume_url);
      setNombre(b.nombre);
      setMarca(b.marca);
      setDescripcion(b.descripcion);
      setGenero(b.genero);
      setNotasSalida(notasATexto(b.notas_salida));
      setNotasMedias(notasATexto(b.notas_medias));
      setNotasBase(notasATexto(b.notas_base));
      setNotasImagenes(b.notas_imagenes);
      // No reemplaza una foto propia ya subida.
      if (b.imagen && !imagen.startsWith("data:")) setImagen(b.imagen);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudieron traer los datos."
      );
    } finally {
      setImportando(false);
    }
  };

  const alEnviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      setError("El nombre es obligatorio.");
      return;
    }
    setError("");
    setGuardando(true);
    try {
      await onGuardar({
        nombre: nombre.trim(),
        marca: marca.trim(),
        descripcion: descripcion.trim(),
        notas_salida: textoANotas(notasSalida),
        notas_medias: textoANotas(notasMedias),
        notas_base: textoANotas(notasBase),
        precio: Number(precio.replace(/\D/g, "")) || 0,
        genero,
        imagen,
        disponible,
        notas_imagenes: notasImagenes,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar");
      setGuardando(false);
    }
  };

  const campo =
    "w-full rounded-xl border border-bloom-border bg-bloom-surface px-4 py-2.5 outline-none focus:border-bloom-primary";

  const columnasNotas = [
    ["Notas de salida", notasSalida, setNotasSalida, "bergamota, limón"],
    ["Notas medias", notasMedias, setNotasMedias, "jazmín, rosa"],
    ["Notas base", notasBase, setNotasBase, "vainilla, ámbar"],
  ] as const;

  return (
    <form
      onSubmit={alEnviar}
      className="flex flex-col gap-4 rounded-2xl border border-bloom-border bg-bloom-card p-4 shadow-sm sm:p-6"
    >
      <h2 className="font-display text-2xl">
        {inicial ? "Editar perfume" : "Nuevo perfume"}
      </h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          Nombre *
          <BuscadorPerfume
            valor={nombre}
            onCambiar={setNombre}
            onElegir={alElegirReferencia}
            className={campo}
          />
          {importando && (
            <span className="text-xs text-bloom-muted">Trayendo datos…</span>
          )}
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Marca
          <input
            value={marca}
            onChange={(e) => setMarca(e.target.value)}
            placeholder="Ej: Dior"
            className={campo}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Precio (colones)
          <div className="flex items-center overflow-hidden rounded-xl border border-bloom-border bg-bloom-surface focus-within:border-bloom-primary">
            <span className="border-r border-bloom-border px-3 py-2.5 text-bloom-muted">
              ₡
            </span>
            <input
              value={precio}
              onChange={(e) => setPrecio(e.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              placeholder="Vacío = precio a consultar"
              className="w-full min-w-0 bg-transparent px-3 py-2.5 outline-none"
            />
          </div>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Género
          <select
            value={genero}
            onChange={(e) => setGenero(e.target.value as Genero)}
            className={campo}
          >
            {Object.entries(ETIQUETA_GENERO).map(([valor, etiqueta]) => (
              <option key={valor} value={valor}>
                {etiqueta}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        Descripción
        <textarea
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          rows={4}
          className={campo}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-3">
        {columnasNotas.map(([titulo, texto, cambiar, ejemplo]) => (
          <div key={titulo} className="flex flex-col gap-2">
            <label className="flex flex-col gap-1 text-sm">
              {titulo}
              <input
                value={texto}
                onChange={(e) => cambiar(e.target.value)}
                placeholder={ejemplo}
                className={campo}
              />
            </label>
            {texto.trim() && (
              <div className="flex flex-wrap items-start gap-2">
                {textoANotas(texto).map((nota) => (
                  <NotaChip
                    key={nota}
                    nombre={nota}
                    imagen={imagenDeNota(nota, notasImagenes)}
                  />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="-mt-2 text-xs text-bloom-muted">
        Separa cada nota con una coma.
      </p>

      <div className="flex flex-col gap-2 text-sm">
        Imagen
        <div className="flex flex-wrap items-center gap-3">
          {imagen && !procesandoImagen && (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imagen}
                alt="Vista previa"
                className="h-24 w-24 rounded-xl border border-bloom-border bg-white object-cover"
              />
              <button
                type="button"
                onClick={() => setImagen("")}
                aria-label="Quitar imagen"
                className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border border-bloom-border bg-white text-bloom-danger shadow"
              >
                ✕
              </button>
            </div>
          )}
          {procesandoImagen && (
            <span className="text-bloom-muted">Procesando imagen…</span>
          )}
          <div className="flex flex-wrap gap-2">
            {/* En el celular abre directo la cámara trasera (fotos del stock). */}
            <label className="cursor-pointer rounded-full bg-bloom-primary px-4 py-2 text-white hover:bg-bloom-primary-dark">
              {imagen ? "Tomar otra foto" : "Tomar foto"}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={alElegirImagen}
                className="sr-only"
              />
            </label>
            <label className="cursor-pointer rounded-full border border-bloom-border bg-white px-4 py-2 text-bloom-muted hover:border-bloom-primary hover:text-bloom-text">
              Elegir de la galería
              <input
                type="file"
                accept="image/*"
                onChange={alElegirImagen}
                className="sr-only"
              />
            </label>
            {imagen && !procesandoImagen && (
              <button
                type="button"
                onClick={() => setImagen("")}
                className="rounded-full px-3 py-2 text-bloom-danger hover:underline"
              >
                Quitar imagen
              </button>
            )}
          </div>
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={disponible}
          onChange={(e) => setDisponible(e.target.checked)}
          className="h-5 w-5 accent-bloom-primary"
        />
        Disponible en el catálogo
      </label>

      {error && <p className="text-sm text-bloom-danger">{error}</p>}

      <div className="grid grid-cols-2 gap-3 sm:flex">
        <button
          type="submit"
          disabled={guardando || procesandoImagen || importando}
          className="rounded-full bg-bloom-primary px-6 py-2.5 font-medium text-white transition-colors hover:bg-bloom-primary-dark disabled:opacity-50"
        >
          {guardando ? "Guardando…" : "Guardar"}
        </button>
        <button
          type="button"
          onClick={onCancelar}
          className="rounded-full border border-bloom-border bg-white px-6 py-2.5 text-bloom-muted hover:border-bloom-primary hover:text-bloom-text"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
