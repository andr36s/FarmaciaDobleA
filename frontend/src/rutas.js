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

// Secciones del menú, en orden: las áreas de la farmacia. Cada una tiene un
// ícono (nombre de components/Icono.jsx), un color (clase .area-<id> en index.css) y una frase para Inicio.
export const SECCIONES = [
  { id: "general", titulo: "General", icono: "inicio" },
  { id: "ventas", titulo: "Ventas", icono: "ventas", descripcion: "Pedidos por tienda, web, app, teléfono o domicilio; facturas con IVA y pagos con comprobante." },
  { id: "domicilios", titulo: "Domicilios", icono: "domicilios", descripcion: "Cola de pedidos por atender, ruta más corta a cada comuna y gasolina de la moto." },
  { id: "analisis", titulo: "Análisis", icono: "analisis", descripcion: "Demanda de los próximos días, perfiles de clientes y empleados, y consultas sobre los datos." },
  { id: "seguridad", titulo: "Seguridad", icono: "seguridad", descripcion: "Cada pago se revisa: firma, ráfagas, horarios y un modelo de IA que detecta fraude." },
  { id: "administracion", titulo: "Administración", icono: "administracion", descripcion: "Usuarios y permisos, y limpieza de los datos mal escritos o duplicados." },
];

// dueno: quién la implementa (A = Gómez, B = Solorzano, "hecha" = ya existía).
export const RUTAS = [
  // General
  { path: "/", etiqueta: "Inicio", icono: "inicio", roles: TODOS, seccion: "general", componente: Inicio, dueno: "hecha" },
  { path: "/panel", etiqueta: "Panel", icono: "panel", roles: PERSONAL, seccion: "general", componente: lazy(() => import("./pages/Panel.jsx")), dueno: "B" },

  // Ventas
  { path: "/pedidos", etiqueta: "Pedidos", icono: "pedidos", roles: TODOS, seccion: "ventas", componente: Pedidos, dueno: "hecha" },
  { path: "/catalogo", etiqueta: "Catálogo", icono: "catalogo", roles: TODOS, seccion: "ventas", componente: lazy(() => import("./pages/operacion/Catalogo.jsx")), dueno: "A" },
  { path: "/facturas", etiqueta: "Facturas", icono: "facturas", roles: TODOS, seccion: "ventas", componente: lazy(() => import("./pages/operacion/Facturas.jsx")), dueno: "A" },
  { path: "/pagos", etiqueta: "Pagos", icono: "pagos", roles: TODOS, seccion: "ventas", componente: lazy(() => import("./pages/operacion/Pagos.jsx")), dueno: "A" },

  // Domicilios (cola, pila y Dijkstra)
  { path: "/despacho", etiqueta: "Despacho", icono: "despacho", roles: PERSONAL, seccion: "domicilios", componente: Despacho, dueno: "hecha", destacado: true },
  { path: "/mapa", etiqueta: "Mapa de rutas", icono: "mapa", roles: PERSONAL, seccion: "domicilios", componente: Mapa, dueno: "hecha" },

  // Análisis: demanda, perfiles, algoritmos y complejidad
  { path: "/prediccion", etiqueta: "Demanda", icono: "demanda", roles: PERSONAL, seccion: "analisis", componente: lazy(() => import("./pages/Prediccion.jsx")), dueno: "hecha" },
  { path: "/perfiles", etiqueta: "Perfiles", icono: "perfiles", roles: PERSONAL, seccion: "analisis", componente: lazy(() => import("./pages/Perfiles.jsx")), dueno: "B" },
  { path: "/algoritmos", etiqueta: "Consultas de datos", icono: "consultas", roles: PERSONAL, seccion: "analisis", componente: lazy(() => import("./pages/AlgoritmosDatos.jsx")), dueno: "A" },
  { path: "/benchmark", etiqueta: "Rendimiento", icono: "rendimiento", roles: PERSONAL, seccion: "analisis", componente: lazy(() => import("./pages/Benchmark.jsx")), dueno: "B" },
  { path: "/analisis", etiqueta: "Complejidad", icono: "complejidad", roles: PERSONAL, seccion: "analisis", componente: lazy(() => import("./pages/Analisis.jsx")), dueno: "hecha" },
  { path: "/fidelizacion", etiqueta: "Fidelización", icono: "fidelizacion", roles: PERSONAL, seccion: "analisis", componente: lazy(() => import("./pages/Fidelizacion.jsx")), dueno: "hecha" },

  // Seguridad: fraude, alertas e integridad
  { path: "/transacciones", etiqueta: "Transacciones", icono: "transacciones", roles: PERSONAL, seccion: "seguridad", componente: Transacciones, dueno: "hecha" },
  { path: "/modelo-ia", etiqueta: "Detección de fraude", icono: "fraude", roles: PERSONAL, seccion: "seguridad", componente: lazy(() => import("./pages/ModeloIA.jsx")), dueno: "B" },
  { path: "/seguridad", etiqueta: "Alertas", icono: "alertas", roles: PERSONAL, seccion: "seguridad", componente: lazy(() => import("./pages/Seguridad.jsx")), dueno: "hecha" },
  { path: "/integridad", etiqueta: "Integridad", icono: "integridad", roles: SOLO_ADMIN, seccion: "seguridad", componente: lazy(() => import("./pages/Integridad.jsx")), dueno: "A" },

  // Administración
  { path: "/usuarios", etiqueta: "Usuarios", icono: "usuarios", roles: PERSONAL, seccion: "administracion", componente: lazy(() => import("./pages/operacion/Usuarios.jsx")), dueno: "A" },
  { path: "/calidad", etiqueta: "Calidad de datos", icono: "calidad", roles: PERSONAL, seccion: "administracion", componente: lazy(() => import("./pages/Calidad.jsx")), dueno: "B" },
  { path: "/guia", etiqueta: "Guía de presentación", icono: "guia", roles: PERSONAL, seccion: "administracion", componente: lazy(() => import("./pages/GuiaDemo.jsx")), dueno: "A" },
];

// Fuera del Layout y sin sesión.
export const RUTA_LOGIN = "/login";
