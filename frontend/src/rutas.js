// ── Rutas, menú y permisos del frontend (una sola fuente) ─────────
// App.jsx crea las rutas y Layout.jsx arma el menú a partir de este arreglo.
// "roles" sigue la matriz de docs/CONTRATOS.md §3. Ocultar una página del
// menú es solo comodidad: quien hace cumplir los permisos es el backend.
//
// Para agregar una página: crear el componente y añadir UNA línea aquí.
// Las páginas con gráficas (recharts) o de módulos nuevos se cargan con lazy()
// para que la app abra más rápido.

import { lazy } from "react";
import Inicio from "./pages/Inicio.jsx";
import Pedidos from "./pages/Pedidos.jsx";
import Despacho from "./pages/Despacho.jsx";
import Mapa from "./pages/Mapa.jsx";
import Transacciones from "./pages/Transacciones.jsx";

export const TODOS = ["admin", "empleado", "cliente"];
export const PERSONAL = ["admin", "empleado"];
export const SOLO_ADMIN = ["admin"];

// Secciones del menú, en orden.
export const SECCIONES = [
  { id: "general", titulo: "General" },
  { id: "operacion", titulo: "Operación" },
  { id: "despacho", titulo: "Despacho" },
  { id: "analisis", titulo: "Análisis e IA" },
  { id: "seguridad", titulo: "Seguridad" },
];

// dueno: quién la implementa (A = Gómez, B = Solorzano, "hecha" = ya existía).
export const RUTAS = [
  // General
  { path: "/", etiqueta: "Inicio", icono: "🏠", roles: TODOS, seccion: "general", componente: Inicio, dueno: "hecha" },
  { path: "/panel", etiqueta: "Panel", icono: "🧭", roles: PERSONAL, seccion: "general", componente: lazy(() => import("./pages/Panel.jsx")), dueno: "B" },

  // Operación (Gómez)
  { path: "/pedidos", etiqueta: "Pedidos", icono: "📋", roles: TODOS, seccion: "operacion", componente: Pedidos, dueno: "hecha" },
  { path: "/catalogo", etiqueta: "Catálogo", icono: "💊", roles: TODOS, seccion: "operacion", componente: lazy(() => import("./pages/operacion/Catalogo.jsx")), dueno: "A" },
  { path: "/facturas", etiqueta: "Facturas", icono: "🧾", roles: TODOS, seccion: "operacion", componente: lazy(() => import("./pages/operacion/Facturas.jsx")), dueno: "A" },
  { path: "/pagos", etiqueta: "Pagos", icono: "💵", roles: TODOS, seccion: "operacion", componente: lazy(() => import("./pages/operacion/Pagos.jsx")), dueno: "A" },
  { path: "/usuarios", etiqueta: "Usuarios", icono: "👥", roles: PERSONAL, seccion: "operacion", componente: lazy(() => import("./pages/operacion/Usuarios.jsx")), dueno: "A" },

  // Despacho (Actividad 2)
  { path: "/despacho", etiqueta: "Despacho", icono: "🛵", roles: PERSONAL, seccion: "despacho", componente: Despacho, dueno: "hecha", destacado: true },
  { path: "/mapa", etiqueta: "Mapa", icono: "🗺️", roles: PERSONAL, seccion: "despacho", componente: Mapa, dueno: "hecha" },

  // Análisis e IA (Solorzano + Actividad 1)
  { path: "/benchmark", etiqueta: "Benchmark", icono: "⏱️", roles: PERSONAL, seccion: "analisis", componente: lazy(() => import("./pages/Benchmark.jsx")), dueno: "B" },
  { path: "/algoritmos", etiqueta: "Algoritmos", icono: "🔎", roles: PERSONAL, seccion: "analisis", componente: lazy(() => import("./pages/AlgoritmosDatos.jsx")), dueno: "A" },
  { path: "/analisis", etiqueta: "Análisis", icono: "📊", roles: PERSONAL, seccion: "analisis", componente: lazy(() => import("./pages/Analisis.jsx")), dueno: "hecha" },
  { path: "/fidelizacion", etiqueta: "Fidelización", icono: "🎁", roles: PERSONAL, seccion: "analisis", componente: lazy(() => import("./pages/Fidelizacion.jsx")), dueno: "hecha" },
  { path: "/prediccion", etiqueta: "Predicción", icono: "📈", roles: PERSONAL, seccion: "analisis", componente: lazy(() => import("./pages/Prediccion.jsx")), dueno: "hecha" },
  { path: "/perfiles", etiqueta: "Perfiles", icono: "🧮", roles: PERSONAL, seccion: "analisis", componente: lazy(() => import("./pages/Perfiles.jsx")), dueno: "B" },
  { path: "/modelo-ia", etiqueta: "Modelo IA", icono: "🧠", roles: PERSONAL, seccion: "analisis", componente: lazy(() => import("./pages/ModeloIA.jsx")), dueno: "B" },
  { path: "/calidad", etiqueta: "Calidad", icono: "🧹", roles: PERSONAL, seccion: "analisis", componente: lazy(() => import("./pages/Calidad.jsx")), dueno: "B" },

  // Seguridad (Actividad 3 + integridad)
  { path: "/transacciones", etiqueta: "Transacciones", icono: "💳", roles: PERSONAL, seccion: "seguridad", componente: Transacciones, dueno: "hecha" },
  { path: "/seguridad", etiqueta: "Seguridad", icono: "🛡️", roles: PERSONAL, seccion: "seguridad", componente: lazy(() => import("./pages/Seguridad.jsx")), dueno: "hecha" },
  { path: "/integridad", etiqueta: "Integridad", icono: "🔗", roles: SOLO_ADMIN, seccion: "seguridad", componente: lazy(() => import("./pages/Integridad.jsx")), dueno: "A" },
];

// Fuera del Layout y sin sesión.
export const RUTA_LOGIN = "/login";
