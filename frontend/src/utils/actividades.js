// Las 3 actividades académicas que cubre el proyecto: color, textos y páginas.
// Lo usan la navegación (chips "Act n"), BannerActividad y la página de Inicio.
// Cada color tiene su clase CSS .act-1 / .act-2 / .act-3 en index.css.

export const ACTIVIDADES = {
  1: {
    numero: 1,
    icono: "📊",
    nombre: "Complejidad Computacional",
    titulo: "Complejidad Computacional — Big O, búsqueda, recursión, progresión, regresión",
    descripcion:
      "Big O midiendo operaciones reales: búsquedas, recursión, progresión y regresión.",
    paginas: [
      { ruta: "/analisis", texto: "Análisis" },
      { ruta: "/fidelizacion", texto: "Fidelización" },
      { ruta: "/prediccion", texto: "Predicción" },
    ],
  },
  2: {
    numero: 2,
    icono: "🚚",
    nombre: "Estructuras de Datos",
    titulo: "Estructuras de Datos — Pilas, Colas, Grafos, Dijkstra",
    descripcion:
      "Cola y pila para los pedidos; Dijkstra en el grafo de comunas para ruta y gasolina.",
    paginas: [
      { ruta: "/despacho", texto: "Despacho" },
      { ruta: "/mapa", texto: "Mapa" },
      { ruta: "/pedidos", texto: "Pedidos" },
    ],
  },
  3: {
    numero: 3,
    icono: "🔒",
    nombre: "Técnicas de Resolución",
    titulo: "Técnicas de Resolución — Ventana Deslizante, Hash SHA-256, Detección de Fraude",
    descripcion:
      "Firma HMAC-SHA256, ventana deslizante por usuario y límites por horario.",
    paginas: [
      { ruta: "/transacciones", texto: "Transacciones" },
      { ruta: "/seguridad", texto: "Seguridad" },
    ],
  },
};

/** Número de actividad de una ruta ("/mapa" → 2), o null si no pertenece a ninguna. */
export function actividadDeRuta(ruta) {
  const actividad = Object.values(ACTIVIDADES).find((a) => a.paginas.some((p) => p.ruta === ruta));
  return actividad?.numero ?? null;
}
