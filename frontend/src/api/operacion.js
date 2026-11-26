// ── API de los módulos operativos (Gómez) ────────────────────────
// Auth, usuarios, categorías, productos, pedidos, facturas, pagos e integridad.
// Contrato: docs/CONTRATOS.md §2 y §4. Usa la instancia compartida de cliente.js.

import { api } from "./cliente.js";

// Sesión
export const iniciarSesion = (email, password) => api.post("/auth/login", { email, password });
export const obtenerUsuarioActual = () => api.get("/auth/yo");
export const actualizarMiPerfil = (datos) => api.patch("/auth/yo", datos);
export const cambiarMiPassword = (actual, nueva) => api.patch("/auth/yo/password", { actual, nueva });

// Usuarios
export const obtenerUsuarios = (rol) => api.get("/usuarios", { params: { rol: rol || undefined } });
export const crearUsuario = (datos) => api.post("/usuarios", datos);
export const actualizarUsuario = (id, datos) => api.patch(`/usuarios/${id}`, datos);
export const desactivarUsuario = (id) => api.delete(`/usuarios/${id}`);

// Categorías y productos
export const obtenerCategorias = () => api.get("/categorias");
export const crearCategoria = (datos) => api.post("/categorias", datos);
export const actualizarCategoria = (id, datos) => api.patch(`/categorias/${id}`, datos);
export const eliminarCategoria = (id) => api.delete(`/categorias/${id}`);
export const crearProducto = (datos) => api.post("/productos", datos);
export const actualizarProducto = (codigo, datos) => api.patch(`/productos/${codigo}`, datos);
export const ajustarStock = (codigo, ajuste) => api.patch(`/productos/${codigo}/stock`, { ajuste });
export const eliminarProducto = (codigo) => api.delete(`/productos/${codigo}`);

// Pedidos (cancelar uno pendiente desde cualquier lugar de la cola)
export const cancelarPedidoPendiente = (codigo) => api.patch(`/pedidos/${codigo}/cancelar`);

// Facturas
export const obtenerFacturas = ({ anulada, pedidoCodigo, limite } = {}) =>
  api.get("/facturas", { params: { anulada: anulada || undefined, pedidoCodigo: pedidoCodigo || undefined, limite } });
export const obtenerFactura = (numero) => api.get(`/facturas/${numero}`);
export const crearFactura = (datos) => api.post("/facturas", datos);
export const anularFactura = (numero, motivo) => api.patch(`/facturas/${numero}/anular`, { motivo });

// Pagos (multipart: el comprobante es un archivo opcional)
export const obtenerPagos = ({ facturaNumero, limite } = {}) =>
  api.get("/pagos", { params: { facturaNumero: facturaNumero || undefined, limite } });
export function registrarPago({ facturaNumero, metodo, valor, comprobante }) {
  const datos = new FormData();
  datos.append("facturaNumero", facturaNumero);
  datos.append("metodo", metodo);
  if (valor) datos.append("valor", valor);
  if (comprobante) datos.append("comprobante", comprobante);
  return api.post("/pagos", datos);
}
/** Descarga el comprobante con el token y devuelve una URL local para abrirlo. */
export async function abrirComprobante(numero) {
  const archivo = await api.get(`/pagos/${numero}/comprobante`, { responseType: "blob" });
  return URL.createObjectURL(archivo);
}

// Integridad
export const verificarIntegridad = (coleccion) => api.get("/integridad/verificar", { params: { coleccion } });
export const verificarComprobantes = () => api.get("/integridad/comprobantes");
