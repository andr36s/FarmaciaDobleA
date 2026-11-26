// ── Criterios de evaluación del proyecto final ───────────────────
// Los 6 criterios del docente con su peso y las páginas donde se ven.
// Lo usan el menú (secciones), Inicio (mapa del proyecto) y la barra
// "¿Cómo funciona?". Cada criterio tiene su color: clase .crit-<id> en index.css.

export const CRITERIOS = [
  {
    id: "algoritmos",
    nombre: "Algoritmos y análisis",
    peso: 30,
    icono: "⏱️",
    resumen: "Búsquedas, ordenamientos O(n²) y O(n log n) medidos en milisegundos, ranking, y una optimización O(n²) → O(n) documentada.",
    paginas: ["/algoritmos", "/benchmark", "/analisis", "/fidelizacion"],
  },
  {
    id: "ia",
    nombre: "Modelos de IA",
    peso: 30,
    icono: "🧠",
    resumen: "Red neuronal Keras que clasifica cada pago (normal o fraudulento), perfiles con Simple Statistics y predicción de demanda.",
    paginas: ["/modelo-ia", "/perfiles", "/prediccion"],
  },
  {
    id: "operativos",
    nombre: "Módulos operativos",
    peso: 15,
    icono: "📋",
    resumen: "Usuarios con roles, catálogo con inventario, pedidos por canal, facturas con IVA y pagos con comprobante. Despacho con cola, pila y Dijkstra.",
    paginas: ["/pedidos", "/catalogo", "/facturas", "/pagos", "/usuarios", "/despacho", "/mapa"],
  },
  {
    id: "integridad",
    nombre: "Integridad y seguridad",
    peso: 10,
    icono: "🔗",
    resumen: "Cadenas de hashes de pedidos, facturas y pagos, huella de los comprobantes y detección de fraude en tiempo real.",
    paginas: ["/integridad", "/transacciones", "/seguridad"],
  },
  {
    id: "limpieza",
    nombre: "Limpieza y calidad de datos",
    peso: 10,
    icono: "🧹",
    resumen: "Reglas de calidad por módulo: corrige lo que se puede (espacios, mayúsculas, duplicados) y deja el resto para revisión.",
    paginas: ["/calidad"],
  },
  {
    id: "bd",
    nombre: "Base de datos",
    peso: 5,
    icono: "🗄️",
    resumen: "MongoDB con Mongoose: esquemas con validaciones, índices, referencias y consecutivos atómicos. No tiene página propia: se ve en todas.",
    paginas: [],
  },
];

export const criterio = (id) => CRITERIOS.find((c) => c.id === id);

// Requisitos del enunciado del docente → páginas donde se pueden mostrar.
export const REQUISITOS_DOCENTE = [
  { codigo: "Obj. 1", texto: "Comparar algoritmos O(n), O(n²) y O(n log n)", paginas: ["/benchmark", "/algoritmos"] },
  { codigo: "Obj. 2", texto: "Módulos operativos: usuarios, categorías, ítems, pedidos, facturas y pagos", paginas: ["/usuarios", "/catalogo", "/pedidos", "/facturas", "/pagos"] },
  { codigo: "Obj. 3", texto: "Limpieza y normalización de los datos de cada módulo", paginas: ["/calidad"] },
  { codigo: "Obj. 4", texto: "Integridad de pedidos, facturas y pagos", paginas: ["/integridad"] },
  { codigo: "Obj. 5", texto: "Patrones de clientes, empleados y operaciones", paginas: ["/perfiles", "/seguridad", "/panel"] },
  { codigo: "Obj. 6", texto: "Optimizar un algoritmo crítico y documentar la mejora", paginas: ["/algoritmos"] },
  { codigo: "Obj. 7", texto: "Clasificar operaciones y predecir demanda o riesgo", paginas: ["/modelo-ia", "/prediccion", "/perfiles"] },
  { codigo: "RF1", texto: "CRUD de usuarios con roles, categorías e ítems", paginas: ["/usuarios", "/catalogo"] },
  { codigo: "RF2", texto: "Pedidos con varios ítems, canal, estado e inventario", paginas: ["/pedidos", "/despacho"] },
  { codigo: "RF3", texto: "Facturas con impuestos, descuentos y consecutivo", paginas: ["/facturas"] },
  { codigo: "RF4", texto: "Pagos con métodos y comprobante", paginas: ["/pagos"] },
  { codigo: "RF5", texto: "Validación, limpieza y reporte de calidad", paginas: ["/calidad"] },
  { codigo: "RF6", texto: "Hash encadenado de facturas y pagos", paginas: ["/integridad"] },
  { codigo: "RF7", texto: "Comportamiento anormal por usuario", paginas: ["/perfiles", "/transacciones"] },
  { codigo: "RF8", texto: "Clasificar cada operación como normal o fraudulenta", paginas: ["/modelo-ia", "/transacciones"] },
  { codigo: "RF9", texto: "Panel con ventas, alertas, calidad, benchmark y métricas", paginas: ["/panel"] },
];
