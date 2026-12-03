export const ETIQUETA_GENERO = {
  masculino: "Masculino",
  femenino: "Femenino",
  unisex: "Unisex",
} as const;

const COLONES = new Intl.NumberFormat("es-CR", {
  style: "currency",
  currency: "CRC",
  maximumFractionDigits: 0,
});

/** "₡25 000", o "Precio a consultar" si no tiene precio. */
export function formatearPrecio(precio: number | undefined): string {
  return precio && precio > 0 ? COLONES.format(precio) : "Precio a consultar";
}

/** Formas de envío que se ofrecen en el pedido (editar aquí para cambiarlas). */
export const METODOS_ENVIO = [
  { valor: "correos", etiqueta: "Correos de Costa Rica", detalle: "A todo el país" },
  { valor: "encomienda", etiqueta: "Encomienda", detalle: "Por bus a tu terminal" },
  { valor: "mensajero", etiqueta: "Mensajero", detalle: "Entrega a domicilio (GAM)" },
] as const;

export type MetodoEnvio = (typeof METODOS_ENVIO)[number]["valor"];
