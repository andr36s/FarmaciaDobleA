// ── Criterios de evaluación del proyecto final ───────────────────
// Los 6 criterios del docente y los requisitos del enunciado con la página
// donde se ve cada uno. Solo los usa la Guía de presentación: el resto de la
// app se organiza por áreas de la farmacia (rutas.js), no por la nota.

export const CRITERIOS = [
  {
    id: "algoritmos",
    nombre: "Algoritmos y análisis",
    peso: 30,
    icono: "rendimiento",
    resumen: "Búsquedas, ordenamientos O(n²) y O(n log n) medidos en milisegundos, ranking, y una optimización O(n²) → O(n) documentada.",
    paginas: ["/algoritmos", "/benchmark", "/analisis", "/fidelizacion"],
  },
  {
    id: "ia",
    nombre: "Modelos de IA",
    peso: 30,
    icono: "ia",
    resumen: "Red neuronal Keras que clasifica cada pago (normal o fraudulento), perfiles con Simple Statistics y predicción de demanda.",
    paginas: ["/modelo-ia", "/perfiles", "/prediccion"],
  },
  {
    id: "operativos",
    nombre: "Módulos operativos",
    peso: 15,
    icono: "pedidos",
    resumen: "Usuarios con roles, catálogo con inventario, pedidos por canal, facturas con IVA y pagos con comprobante. Despacho con cola, pila y Dijkstra.",
    paginas: ["/pedidos", "/catalogo", "/facturas", "/pagos", "/usuarios", "/despacho", "/mapa"],
  },
  {
    id: "integridad",
    nombre: "Integridad y seguridad",
    peso: 10,
    icono: "integridad",
    resumen: "Cadenas de hashes de pedidos, facturas y pagos, huella de los comprobantes y detección de fraude en tiempo real.",
    paginas: ["/integridad", "/transacciones", "/seguridad"],
  },
  {
    id: "limpieza",
    nombre: "Limpieza y calidad de datos",
    peso: 10,
    icono: "calidad",
    resumen: "Reglas de calidad por módulo: corrige lo que se puede (espacios, mayúsculas, duplicados) y deja el resto para revisión.",
    paginas: ["/calidad"],
  },
  {
    id: "bd",
    nombre: "Base de datos",
    peso: 5,
    icono: "basedatos",
    resumen: "MongoDB con Mongoose: esquemas con validaciones, índices, referencias y consecutivos atómicos. No tiene página propia: se ve en todas.",
    paginas: [],
  },
];

export const criterio = (id) => CRITERIOS.find((c) => c.id === id);

// Requisitos del enunciado del docente → criterio al que suman y páginas donde se
// pueden mostrar. RF9 (el panel) reúne todo: se marca como "transversal".
export const REQUISITOS_DOCENTE = [
  { codigo: "Obj. 1", criterio: "algoritmos", texto: "Comparar algoritmos O(n), O(n²) y O(n log n)", paginas: ["/benchmark", "/algoritmos"] },
  { codigo: "Obj. 2", criterio: "operativos", texto: "Módulos operativos: usuarios, categorías, ítems, pedidos, facturas y pagos", paginas: ["/usuarios", "/catalogo", "/pedidos", "/facturas", "/pagos"] },
  { codigo: "Obj. 3", criterio: "limpieza", texto: "Limpieza y normalización de los datos de cada módulo", paginas: ["/calidad"] },
  { codigo: "Obj. 4", criterio: "integridad", texto: "Integridad de pedidos, facturas y pagos", paginas: ["/integridad"] },
  { codigo: "Obj. 5", criterio: "algoritmos", texto: "Patrones de clientes, empleados y operaciones", paginas: ["/perfiles", "/seguridad", "/panel"] },
  { codigo: "Obj. 6", criterio: "algoritmos", texto: "Optimizar un algoritmo crítico y documentar la mejora", paginas: ["/algoritmos"] },
  { codigo: "Obj. 7", criterio: "ia", texto: "Clasificar operaciones y predecir demanda o riesgo", paginas: ["/modelo-ia", "/prediccion", "/perfiles"] },
  { codigo: "RF1", criterio: "operativos", texto: "CRUD de usuarios con roles, categorías e ítems", paginas: ["/usuarios", "/catalogo"] },
  { codigo: "RF2", criterio: "operativos", texto: "Pedidos con varios ítems, canal, estado e inventario", paginas: ["/pedidos", "/despacho"] },
  { codigo: "RF3", criterio: "operativos", texto: "Facturas con impuestos, descuentos y consecutivo", paginas: ["/facturas"] },
  { codigo: "RF4", criterio: "operativos", texto: "Pagos con métodos y comprobante", paginas: ["/pagos"] },
  { codigo: "RF5", criterio: "limpieza", texto: "Validación, limpieza y reporte de calidad", paginas: ["/calidad"] },
  { codigo: "RF6", criterio: "integridad", texto: "Hash encadenado de facturas y pagos", paginas: ["/integridad"] },
  { codigo: "RF7", criterio: "ia", texto: "Comportamiento anormal por usuario", paginas: ["/perfiles", "/transacciones"] },
  { codigo: "RF8", criterio: "ia", texto: "Clasificar cada operación como normal o fraudulenta", paginas: ["/modelo-ia", "/transacciones"] },
  { codigo: "RF9", criterio: "transversal", texto: "Panel con ventas, alertas, calidad, benchmark y métricas", paginas: ["/panel"] },
];
