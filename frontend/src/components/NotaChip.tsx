/* eslint-disable @next/next/no-img-element */

interface Props {
  nombre: string;
  imagen?: string;
  /** "chico" para el formulario, "grande" para la ficha del perfume. */
  tamano?: "chico" | "grande";
}

export default function NotaChip({ nombre, imagen, tamano = "chico" }: Props) {
  if (!imagen) {
    return (
      <span className="self-center rounded-full border border-bloom-border bg-bloom-surface px-3 py-1 text-sm">
        {nombre}
      </span>
    );
  }
  const lado = tamano === "grande" ? "h-16 w-16" : "h-10 w-10";
  return (
    <span
      className={`flex flex-col items-center gap-1 text-center ${
        tamano === "grande" ? "w-20 text-sm" : "w-14 text-xs"
      }`}
    >
      <img
        src={imagen}
        alt={nombre}
        loading="lazy"
        className={`${lado} rounded-lg border border-bloom-border bg-white object-cover`}
      />
      <span className="leading-tight">{nombre}</span>
    </span>
  );
}
