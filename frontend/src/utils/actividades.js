// Las 3 actividades académicas que cubre el proyecto: color, textos y páginas.
// Solo las muestra la Guía de presentación (sección «Actividades anteriores»),
// con los requisitos de la actividad que cumple cada página.
// Cada color tiene su clase CSS .act-1 / .act-2 / .act-3 en index.css.

export const ACTIVIDADES = {
  1: {
    numero: 1,
    icono: "complejidad",
    nombre: "Complejidad Computacional",
    titulo: "Complejidad Computacional — Big O, búsqueda, recursión, progresión, regresión",
    descripcion:
      "Big O midiendo operaciones reales: búsquedas, recursión, progresión y regresión.",
    paginas: [
      {
        ruta: "/analisis",
        texto: "Análisis",
        requisitos: [
          "Benchmark con diferentes tamaños de n",
          "Comparativa de operaciones reales vs teóricas",
          "Identificación de complejidades Big O",
          "Sumatoria del caso promedio",
        ],
      },
      {
        ruta: "/fidelizacion",
        texto: "Fidelización",
        requisitos: [
          "Progresión aritmética aₙ = a₁ + (n-1)d",
          "Cálculo de semana para cada umbral",
          "Sumatoria Sₙ = n/2 × (a₁ + aₙ)",
          "Descuentos por umbral (5 %, 10 %, 15 %) y comparación con el acumulado",
        ],
      },
      {
        ruta: "/prediccion",
        texto: "Predicción",
        requisitos: [
          "Regresión lineal por mínimos cuadrados",
          "Coeficiente R²",
          "Predicción a 2, 5 y 7 días",
        ],
      },
    ],
  },
  2: {
    numero: 2,
    icono: "despacho",
    nombre: "Estructuras de Datos",
    titulo: "Estructuras de Datos — Pilas, Colas, Grafos, Dijkstra",
    descripcion:
      "Cola y pila para los pedidos; Dijkstra en el grafo de comunas para ruta y gasolina.",
    paginas: [
      {
        ruta: "/despacho",
        texto: "Despacho",
        requisitos: [
          "Cola FIFO para gestionar pedidos",
          "Pila LIFO para deshacer acciones",
          "Grafo de 16 comunas de Medellín",
          "Dijkstra para ruta más corta",
          "Cálculo de distancia y combustible",
        ],
      },
      {
        ruta: "/mapa",
        texto: "Mapa",
        requisitos: [
          "Representación visual del grafo",
          "Dijkstra interactivo con selección de destino",
          "Tabla de distancias desde la sede a cada comuna",
        ],
      },
      {
        ruta: "/pedidos",
        texto: "Pedidos",
        requisitos: [
          "Búsqueda lineal O(n) vs binaria O(log n)",
          "Conteo de operaciones",
          "Creación de pedidos con código secuencial",
        ],
      },
    ],
  },
  3: {
    numero: 3,
    icono: "seguridad",
    nombre: "Técnicas de Resolución",
    titulo: "Técnicas de Resolución — Ventana Deslizante, Hash SHA-256, Detección de Fraude",
    descripcion:
      "Firma HMAC-SHA256, ventana deslizante por usuario y límites por horario.",
    paginas: [
      {
        ruta: "/transacciones",
        texto: "Transacciones",
        requisitos: [
          "Endpoint POST para recibir transacciones",
          "Validación de hash SHA-256 (HMAC)",
          "Ventana deslizante por usuario",
          "Detección de anomalías en tiempo real",
        ],
      },
      {
        ruta: "/seguridad",
        texto: "Seguridad",
        requisitos: [
          "Dashboard con estadísticas agregadas",
          "Filtro por periodo (hoy, semana, mes)",
          "Visualización de anomalías por hora",
          "Usuarios afectados y anomalías por usuario",
          "Límites por franja horaria (mañana 10, tarde 6, noche 3)",
        ],
      },
    ],
  },
};
