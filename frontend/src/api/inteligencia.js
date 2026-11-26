// ── API de algoritmos, calidad, IA y panel (Solorzano) ───────────
// Contrato: docs/CONTRATOS.md §5. Usa la instancia compartida de cliente.js.

import { api } from "./cliente.js";

// Algoritmos
export const obtenerTiempos = (tamanos) =>
  api.get("/analisis/tiempos", { params: { n: tamanos?.join(",") }, timeout: 120000 });
export const obtenerRanking = ({ k = 10, dias = 30 } = {}) => api.get("/analisis/ranking", { params: { k, dias } });

// Algoritmos sobre los datos del sistema (búsqueda por ID, ventas, conteo, orden por fecha, optimización)
export const buscarPorId = (tipo, id) => api.get("/analisis/buscar", { params: { tipo, id } });
export const obtenerAlgoritmosDatos = () => api.get("/analisis/datos");
export const obtenerOptimizacion = (tamanos) =>
  api.get("/analisis/optimizacion", { params: { n: tamanos?.join(",") }, timeout: 120000 });

// Perfiles (Simple Statistics)
export const obtenerPerfiles = () => api.get("/perfiles/usuarios");
export const obtenerPerfil = (email) => api.get(`/perfiles/usuarios/${encodeURIComponent(email)}`);
export const obtenerAlertasPerfiles = () => api.get("/perfiles/alertas");

// Calidad de datos
export const obtenerCalidad = () => api.get("/calidad");
export const limpiarDatos = () => api.post("/calidad/limpiar");

// Modelo de IA
export const obtenerMetricasModelo = () => api.get("/ia/metricas");
export const obtenerClasificadas = (limite = 20) => api.get("/ia/clasificadas", { params: { limite } });
export const clasificarTransaccion = (idTxn) => api.post(`/ia/clasificar/${idTxn}`);
export const clasificarPendientes = () => api.post("/ia/clasificar-pendientes", null, { timeout: 60000 });
export const reentrenarModelo = () => api.post("/ia/reentrenar", null, { timeout: 300000 });

// Panel
export const obtenerResumenPanel = () => api.get("/panel/resumen");
