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

// Secciones del menú, en orden: una por criterio de evaluación del docente
// (utils/criterios.js), con su peso, para saber qué se está mostrando.
export const SECCIONES = [
  { id: "general", titulo: "General" },
  { id: "operativos", titulo: "Operación · 15 %" },
  { id: "algoritmos", titulo: "Algoritmos y análisis · 30 %" },
  { id: "ia", titulo: "Modelos de IA · 30 %" },
  { id: "limpieza", titulo: "Limpieza de datos · 10 %" },
  { id: "integridad", titulo: "Integridad y seguridad · 10 %" },
];

// dueno: quién la implementa (A = Gómez, B = Solorzano, "hecha" = ya existía).
export const RUTAS = [
  // General
  { path: "/", etiqueta: "Inicio", icono: "🏠", roles: TODOS, seccion: "general", componente: Inicio, dueno: "hecha" },
  { path: "/guia", etiqueta: "Guía de la demo", icono: "🎤", roles: PERSONAL, seccion: "general", componente: lazy(() => import("./pages/GuiaDemo.jsx")), dueno: "A" },
  { path: "/panel", etiqueta: "Panel", icono: "🧭", roles: PERSONAL, seccion: "general", componente: lazy(() => import("./pages/Panel.jsx")), dueno: "B" },

  // Operación: usuarios, catálogo, pedidos, facturas, pagos y despacho (Actividad 2)
  { path: "/pedidos", etiqueta: "Pedidos", icono: "📋", roles: TODOS, seccion: "operativos", componente: Pedidos, dueno: "hecha" },
  { path: "/catalogo", etiqueta: "Catálogo", icono: "💊", roles: TODOS, seccion: "operativos", componente: lazy(() => import("./pages/operacion/Catalogo.jsx")), dueno: "A" },
  { path: "/facturas", etiqueta: "Facturas", icono: "🧾", roles: TODOS, seccion: "operativos", componente: lazy(() => import("./pages/operacion/Facturas.jsx")), dueno: "A" },
  { path: "/pagos", etiqueta: "Pagos", icono: "💵", roles: TODOS, seccion: "operativos", componente: lazy(() => import("./pages/operacion/Pagos.jsx")), dueno: "A" },
  { path: "/usuarios", etiqueta: "Usuarios", icono: "👥", roles: PERSONAL, seccion: "operativos", componente: lazy(() => import("./pages/operacion/Usuarios.jsx")), dueno: "A" },
  { path: "/despacho", etiqueta: "Despacho", icono: "🛵", roles: PERSONAL, seccion: "operativos", componente: Despacho, dueno: "hecha", destacado: true },
  { path: "/mapa", etiqueta: "Mapa", icono: "🗺️", roles: PERSONAL, seccion: "operativos", componente: Mapa, dueno: "hecha" },

  // Algoritmos y análisis experimental (Actividad 1 + proyecto final)
  { path: "/algoritmos", etiqueta: "Algoritmos", icono: "🔎", roles: PERSONAL, seccion: "algoritmos", componente: lazy(() => import("./pages/AlgoritmosDatos.jsx")), dueno: "A" },
  { path: "/benchmark", etiqueta: "Benchmark", icono: "⏱️", roles: PERSONAL, seccion: "algoritmos", componente: lazy(() => import("./pages/Benchmark.jsx")), dueno: "B" },
  { path: "/analisis", etiqueta: "Análisis", icono: "📊", roles: PERSONAL, seccion: "algoritmos", componente: lazy(() => import("./pages/Analisis.jsx")), dueno: "hecha" },
  { path: "/fidelizacion", etiqueta: "Fidelización", icono: "🎁", roles: PERSONAL, seccion: "algoritmos", componente: lazy(() => import("./pages/Fidelizacion.jsx")), dueno: "hecha" },

  // Modelos de IA
  { path: "/modelo-ia", etiqueta: "Modelo IA", icono: "🧠", roles: PERSONAL, seccion: "ia", componente: lazy(() => import("./pages/ModeloIA.jsx")), dueno: "B" },
  { path: "/perfiles", etiqueta: "Perfiles", icono: "🧮", roles: PERSONAL, seccion: "ia", componente: lazy(() => import("./pages/Perfiles.jsx")), dueno: "B" },
  { path: "/prediccion", etiqueta: "Predicción", icono: "📈", roles: PERSONAL, seccion: "ia", componente: lazy(() => import("./pages/Prediccion.jsx")), dueno: "hecha" },

  // Limpieza y calidad de datos
  { path: "/calidad", etiqueta: "Calidad", icono: "🧹", roles: PERSONAL, seccion: "limpieza", componente: lazy(() => import("./pages/Calidad.jsx")), dueno: "B" },

  // Integridad y seguridad (Actividad 3 + hash encadenado)
  { path: "/integridad", etiqueta: "Integridad", icono: "🔗", roles: SOLO_ADMIN, seccion: "integridad", componente: lazy(() => import("./pages/Integridad.jsx")), dueno: "A" },
  { path: "/transacciones", etiqueta: "Transacciones", icono: "💳", roles: PERSONAL, seccion: "integridad", componente: Transacciones, dueno: "hecha" },
  { path: "/seguridad", etiqueta: "Seguridad", icono: "🛡️", roles: PERSONAL, seccion: "integridad", componente: lazy(() => import("./pages/Seguridad.jsx")), dueno: "hecha" },
];

// Fuera del Layout y sin sesión.
export const RUTA_LOGIN = "/login";
