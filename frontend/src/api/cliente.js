// ── Cliente HTTP para la API del backend ─────────────────────────
// Todas las funciones devuelven directamente los datos (response.data).
// Si la API responde con error, se lanza un Error con el mensaje en español
// que envía el backend (campo "error"), listo para mostrarlo en pantalla.

import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:3000/api",
  timeout: 20000,
});

api.interceptors.response.use(
  (respuesta) => respuesta.data,
  (error) => {
    const mensaje = error.response
      ? error.response.data?.error ?? `Error ${error.response.status}`
      : "No se pudo conectar con el servidor. ¿Está corriendo el backend (npm run dev)?";
    return Promise.reject(new Error(mensaje));
  }
);

// Salud
export const obtenerSalud = () => api.get("/salud");

// Pedidos
export const obtenerPedidos = ({ estado, limite } = {}) =>
  api.get("/pedidos", { params: { estado: estado || undefined, limite } });
export const buscarPedido = (codigo, metodo) =>
  api.get(`/pedidos/buscar/${codigo}`, { params: { metodo } });
export const crearPedido = (datos) => api.post("/pedidos", datos);

// Despacho (cola + pila + Dijkstra)
export const obtenerEstadoDespacho = () => api.get("/despacho/estado");
export const atenderPedido = () => api.post("/despacho/atender");
export const cancelarPedido = () => api.post("/despacho/cancelar");
export const deshacerAccion = () => api.post("/despacho/deshacer");

// Grafo
export const obtenerGrafo = () => api.get("/grafo");
export const obtenerRuta = (destino) => api.get(`/grafo/ruta/${destino}`);

// Análisis
export const obtenerBenchmark = (tamanos) =>
  api.get("/analisis/benchmark", { params: { n: tamanos?.join(",") } });
export const obtenerProgresion = ({ a1, d, limites }) =>
  api.get("/analisis/progresion", { params: { a1, d, limites: limites?.join(",") } });
export const obtenerRegresion = (dias) =>
  api.get("/analisis/regresion", { params: { dias: dias?.join(",") } });

// Configuración
export const obtenerConfig = () => api.get("/config");

// Catálogo (para el formulario de pedidos)
export const obtenerClientes = () => api.get("/clientes");
export const obtenerProductos = () => api.get("/productos");

// Transacciones y detección de fraude
export const firmarTransaccion = (datos) => api.post("/transacciones/firmar", datos);
export const enviarTransaccion = (transaccion) => api.post("/transacciones", transaccion);
export const obtenerTransacciones = ({ user, estado, desde, hasta, limite } = {}) =>
  api.get("/transacciones", {
    params: { user: user || undefined, estado: estado || undefined, desde, hasta, limite },
  });
export const obtenerEstadisticasTxn = ({ desde, hasta } = {}) =>
  api.get("/transacciones/estadisticas", { params: { desde, hasta } });
export const obtenerAnomalias = ({ tipo, nivel, user, estado, desde, hasta, limite } = {}) =>
  api.get("/anomalias", {
    params: {
      tipo: tipo || undefined,
      nivel: nivel || undefined,
      user: user || undefined,
      estado: estado || undefined,
      desde,
      hasta,
      limite,
    },
  });
export const cambiarEstadoAnomalia = (id, estado) => api.patch(`/anomalias/${id}`, { estado });
