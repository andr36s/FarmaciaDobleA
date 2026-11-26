// ── Características de una transacción para el modelo de IA ──────
// Dueño: Solorzano. Contrato: docs/CONTRATOS.md §5.
//
//   valor, hora, diaSemana, metodo, canal, firmaValida,
//   txn3s, txn1h, txn24h   → transacciones ANTERIORES del mismo usuario en
//                            los últimos 3 s, 1 h y 24 h
//   zMontoUsuario          → (valor − media) / desviación de sus montos anteriores
//   ipNueva                → nunca había pagado desde esa IP
//
// Se calculan en memoria a partir del historial ORDENADO por fecha de cada
// usuario. Para contar cuántas caen en una ventana se usa búsqueda binaria
// sobre las fechas (hecha a mano): O(log k) por ventana, k = historial.

import { mean, sampleStandardDeviation } from "simple-statistics";
import { metodoPago } from "../calidad/reglas.js";

const VENTANAS_MS = { txn3s: 3000, txn1h: 3600 * 1000, txn24h: 24 * 3600 * 1000 };
const MINIMO_PARA_Z = 3; // con menos montos la desviación no es confiable

/** Primer índice de `fechas` (ordenadas) con valor >= objetivo. Búsqueda binaria. */
export function primerIndiceDesde(fechas, objetivo) {
  let bajo = 0;
  let alto = fechas.length;
  while (bajo < alto) {
    const medio = (bajo + alto) >> 1;
    if (fechas[medio] < objetivo) bajo = medio + 1;
    else alto = medio;
  }
  return bajo;
}

/** Método de pago con el nombre canónico que conoce el modelo, o "otro". */
function metodoCanonico(texto) {
  const { valor, problema } = metodoPago(texto);
  return !problema ? texto : problema.corregible ? valor : "otro";
}

/**
 * Características de UNA transacción dado el historial previo del usuario.
 * @param {object} txn { idTxn, user, date, value, ip, paymentMethod, estado }
 * @param {{ fechas: number[], valores: number[], ips: Set<string> }} previo historial anterior a txn
 * @param {string} canal tienda | web | app | telefono | domicilio | externo
 */
export function caracteristicasDe(txn, previo, canal = "externo") {
  const fecha = new Date(txn.date);
  const t = fecha.getTime();
  const contar = (ms) => previo.fechas.length - primerIndiceDesde(previo.fechas, t - ms);

  let z = 0;
  if (previo.valores.length >= MINIMO_PARA_Z) {
    const desviacion = sampleStandardDeviation(previo.valores);
    if (desviacion > 0) z = (txn.value - mean(previo.valores)) / desviacion;
  }

  return {
    idTxn: txn.idTxn,
    valor: txn.value,
    hora: fecha.getHours(),
    diaSemana: fecha.getDay(),
    metodo: metodoCanonico(txn.paymentMethod),
    canal,
    firmaValida: txn.estado !== "rechazada",
    txn3s: contar(VENTANAS_MS.txn3s),
    txn1h: contar(VENTANAS_MS.txn1h),
    txn24h: contar(VENTANAS_MS.txn24h),
    zMontoUsuario: Math.round(z * 1000) / 1000,
    ipNueva: Boolean(txn.ip) && !previo.ips.has(txn.ip),
  };
}

/**
 * Características de MUCHAS transacciones en un solo recorrido. Deben venir
 * ordenadas por fecha: cada una solo "ve" las anteriores de su usuario.
 * @param {object[]} transacciones ordenadas por date ascendente
 * @param {Map<number, string>} canalPorTxn idTxn → canal (las que vienen de un Pago)
 */
export function caracteristicasLote(transacciones, canalPorTxn = new Map()) {
  const historial = new Map(); // email → { fechas, valores, ips }
  return transacciones.map((txn) => {
    const email = String(txn.user).trim().toLowerCase();
    if (!historial.has(email)) historial.set(email, { fechas: [], valores: [], ips: new Set() });
    const previo = historial.get(email);
    const fila = caracteristicasDe(txn, previo, canalPorTxn.get(txn.idTxn) ?? "externo");
    previo.fechas.push(new Date(txn.date).getTime());
    previo.valores.push(txn.value);
    if (txn.ip) previo.ips.add(txn.ip);
    return fila;
  });
}
