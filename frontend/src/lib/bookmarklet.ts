/**
 * Código del botón "Importar a Bloom" (bookmarklet).
 *
 * Se ejecuta en el navegador de la persona, sobre la página de Fragrantica que tiene abierta:
 * lee nombre, marca, género, descripción y la pirámide de notas, y abre el panel de Bloom en
 * una pestaña nueva con esos datos en el hash (#importar=...). No hace peticiones a Fragrantica.
 *
 * Debe ser autocontenida: se serializa con toString(), así que no puede usar nada de fuera.
 */
function importarDesdeFragrantica(origenBloom: string) {
  const q = (s: string, r: ParentNode = document) => r.querySelector(s);
  const texto = (e: Element | null | undefined) =>
    e ? (e.textContent || "").replace(/\s+/g, " ").trim() : "";

  const h1 = q("h1[itemprop=name]") || q("h1");
  if (!/fragrantica\./.test(location.host) || !h1 || !q("pyramid-level-new")) {
    alert("Abre primero la página de un perfume en Fragrantica.");
    return;
  }
  const genero = h1.querySelector("span");
  const copia = h1.cloneNode(true) as Element;
  copia.querySelectorAll("span").forEach((s) => s.remove());

  const notas: Record<string, { nombre: string; imagen: string }[]> = {};
  document.querySelectorAll("pyramid-level-new").forEach((nivel) => {
    const clave = nivel.getAttribute("notes") || "";
    if (!["top", "middle", "base"].includes(clave)) return;
    notas[clave] = Array.from(nivel.querySelectorAll("a.pyramid-note-link"))
      .map((a) => {
        const img = a.querySelector("img");
        return {
          nombre: texto(a.querySelector(".pyramid-note-label")) || img?.alt || "",
          imagen: img?.src || "",
        };
      })
      .filter((n) => n.nombre);
  });

  const id = (location.pathname.match(/-(\d+)\.html/) || [])[1];
  const datos = {
    url: location.origin + location.pathname,
    nombre: texto(copia),
    marca: texto(q("[itemprop=brand] [itemprop=name]")),
    genero: texto(genero),
    descripcion: texto(q("[itemprop=description]")).slice(0, 8000),
    imagen: id ? `https://fimgs.net/mdimg/perfume/o.${id}.jpg` : "",
    idioma: /\.es$/.test(location.host) ? "es" : document.documentElement.lang || "en",
    notas,
  };
  window.open(
    `${origenBloom}/gestion-bloom/panel#importar=${encodeURIComponent(JSON.stringify(datos))}`,
    "_blank"
  );
}

export function codigoBookmarklet(origenBloom: string): string {
  // En una sola línea: el navegador elimina los saltos de línea de las URL javascript:.
  const codigo = importarDesdeFragrantica.toString().replace(/\s*\n\s*/g, " ");
  return `javascript:(${codigo})(${JSON.stringify(origenBloom)});void 0`;
}
