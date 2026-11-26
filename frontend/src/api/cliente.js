// ── Cliente HTTP para la API del backend ─────────────────────────
// Todas las funciones devuelven directamente los datos (response.data).
// Si la API responde con error, se lanza un Error con el mensaje en español
// que envía el backend (campo "error"), listo para mostrarlo en pantalla.

//
// Proyecto final (docs/CONTRATOS.md §2): la instancia "api" se exporta para
// que cada módulo tenga su propio archivo (api/operacion.js de Gómez,
// api/inteligencia.js de Solorzano) sin editar este.

import axios from "axios";

// Llave de localStorage donde AuthContext guarda el JWT.
export const CLAVE_TOKEN = "fda_token";
// Evento que se emite cuando el backend responde 401 (sesión vencida o inválida).
export const EVENTO_SESION_EXPIRADA = "fda:sesion-expirada";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:3000/api",
  timeout: 20000,
});

/** Token guardado, o null (localStorage puede fallar en modo privado). */
export function leerToken() {
  try {
    return localStorage.getItem(CLAVE_TOKEN);
  } catch {
    return null;
  }
}

// Si hay sesión, cada petición lleva "Authorization: Bearer <token>".
api.interceptors.request.use((config) => {
  const token = leerToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (respuesta) => respuesta.data,
  (error) => {
    // Un 401 fuera del login significa que la sesión ya no sirve: AuthContext
    // escucha este evento, cierra la sesión y lleva a /login.
    if (error.response?.status === 401 && error.config?.url !== "/auth/login") {
      window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA));
    }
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
