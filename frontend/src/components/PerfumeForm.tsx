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
    setNombre(`${ref.nombre} ${ref.marca}`.trim());
    setImportando(true);
    setError("");
    try {
      const b = await importarReferencia(ref.perfume_url);
      setNombre(b.nombre);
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
        descripcion: descripcion.trim(),
        notas_salida: textoANotas(notasSalida),
        notas_medias: textoANotas(notasMedias),
        notas_base: textoANotas(notasBase),
        precio: inicial?.precio ?? 0,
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
    "rounded-xl border border-bloom-border bg-bloom-surface px-4 py-2.5 outline-none focus:border-bloom-pink";

  return (
    <form
      onSubmit={alEnviar}
      className="flex flex-col gap-4 rounded-2xl border border-bloom-border bg-bloom-card p-6"
    >
      <h2 className="font-display text-2xl">
        {inicial ? "Editar perfume" : "Nuevo perfume"}
      </h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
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
          Género
          <select
            value={genero}
            onChange={(e) => setGenero(e.target.value as Genero)}
            className={campo}
          >
            {Object.entries(ETIQUETA_GENERO).map(([valor, etiqueta]) => (
              <option key={valor} value={valor} className="bg-bloom-surface">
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
          rows={3}
          className={campo}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm">
          Notas de salida
          <input
            value={notasSalida}
            onChange={(e) => setNotasSalida(e.target.value)}
            placeholder="bergamota, limón"
            className={campo}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Notas medias
          <input
            value={notasMedias}
            onChange={(e) => setNotasMedias(e.target.value)}
            placeholder="jazmín, rosa"
            className={campo}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Notas base
          <input
            value={notasBase}
            onChange={(e) => setNotasBase(e.target.value)}
            placeholder="vainilla, ámbar"
            className={campo}
          />
        </label>
      </div>
      <p className="-mt-2 text-xs text-bloom-muted">
        Separa cada nota con una coma.
      </p>
      {[notasSalida, notasMedias, notasBase].some((t) => t.trim()) && (
        <div className="grid gap-4 sm:grid-cols-3">
          {[notasSalida, notasMedias, notasBase].map((texto, i) => (
            <div key={i} className="flex flex-wrap items-start gap-2">
              {textoANotas(texto).map((nota) => (
                <NotaChip
                  key={nota}
                  nombre={nota}
                  imagen={imagenDeNota(nota, notasImagenes)}
                />
              ))}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex flex-col gap-1 text-sm">
          Imagen
          <div className="flex flex-wrap gap-2">
            {/* En el celular abre directo la cámara trasera (fotos del stock). */}
            <label className="cursor-pointer rounded-full bg-bloom-pink px-4 py-2 text-white hover:bg-bloom-rosa">
              Tomar foto
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={alElegirImagen}
                className="sr-only"
              />
            </label>
            <label className="cursor-pointer rounded-full border border-bloom-border px-4 py-2 text-bloom-muted hover:border-bloom-pink hover:text-bloom-text">
              Elegir de la galería
              <input
                type="file"
                accept="image/*"
                onChange={alElegirImagen}
                className="sr-only"
              />
            </label>
          </div>
        </div>
        {procesandoImagen && (
          <span className="text-sm text-bloom-muted">Procesando imagen…</span>
        )}
        {imagen && !procesandoImagen && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imagen}
            alt="Vista previa"
            className="h-20 w-20 rounded-xl border border-bloom-border object-cover"
          />
        )}
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={disponible}
          onChange={(e) => setDisponible(e.target.checked)}
          className="h-4 w-4 accent-bloom-pink"
        />
        Disponible en el catálogo
      </label>

      {error && <p className="text-sm text-bloom-rosa">{error}</p>}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={guardando || procesandoImagen || importando}
          className="rounded-full bg-bloom-pink px-6 py-2.5 font-medium text-white transition-colors hover:bg-bloom-rosa disabled:opacity-50"
        >
          {guardando ? "Guardando…" : "Guardar"}
        </button>
        <button
          type="button"
          onClick={onCancelar}
          className="rounded-full border border-bloom-border px-6 py-2.5 text-bloom-muted hover:border-bloom-pink hover:text-bloom-text"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
