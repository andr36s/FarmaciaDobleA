// ── Regresión lineal por mínimos cuadrados ───────────────────────
// Ajusta la recta y = m·x + b que minimiza Σ (yᵢ − ŷᵢ)².
//   m = (n·Σxy − Σx·Σy) / (n·Σx² − (Σx)²)
//   b = (Σy − m·Σx) / n
//   R² = 1 − SSres/SStot   (1 = ajuste perfecto, 0 = la recta no explica nada)
// x = índice del día (0 = hace 29 días, 29 = hoy); y = cantidad de pedidos.
// Complejidad: O(n), dos recorridos de los puntos.

import { errorHttp } from "../utils/errorHttp.js";
import { fechaLocalISO } from "../utils/fechas.js";

export const DIAS_FUTUROS_POR_DEFECTO = [2, 5, 7];

const redondear = (valor, decimales = 4) => {
  const factor = 10 ** decimales;
  return Math.round(valor * factor) / factor;
};

/**
 * @param {{ x: number, y: number, fecha?: string }[]} puntos
 * @param {number[]} diasFuturos días a predecir contados desde hoy (ej. [2, 5, 7])
 * @param {Date} hoy fecha del último punto (x máximo)
 */
export function regresion(puntos, diasFuturos = DIAS_FUTUROS_POR_DEFECTO, hoy = new Date()) {
  const n = puntos.length;
  if (n < 2) throw errorHttp(400, "Se necesitan al menos 2 puntos para la regresión");

  // 1) Sumatorias.
  let sumaX = 0;
  let sumaY = 0;
  let sumaXY = 0;
  let sumaX2 = 0;
  for (const { x, y } of puntos) {
    sumaX += x;
    sumaY += y;
    sumaXY += x * y;
    sumaX2 += x * x;
  }

  const denominador = n * sumaX2 - sumaX * sumaX;
  if (denominador === 0) throw errorHttp(400, "Todos los puntos tienen el mismo x");

  const m = (n * sumaXY - sumaX * sumaY) / denominador;
  const b = (sumaY - m * sumaX) / n;

  // 2) Coeficiente de determinación R².
  const mediaY = sumaY / n;
  let ssRes = 0;
  let ssTot = 0;
  for (const { x, y } of puntos) {
    ssRes += (y - (m * x + b)) ** 2;
    ssTot += (y - mediaY) ** 2;
  }
  const r2 = ssTot === 0 ? 1 : 1 - ssRes / ssTot;

  // 3) Predicciones: x de hoy + días futuros.
  const xHoy = Math.max(...puntos.map((p) => p.x));
  const predicciones = diasFuturos.map((dias) => {
    const x = xHoy + dias;
    const fecha = new Date(hoy);
    fecha.setDate(fecha.getDate() + dias);
    return {
      dias,
      x,
      fecha: fechaLocalISO(fecha),
      pedidosEstimados: redondear(m * x + b, 1),
    };
  });

  return {
    m: redondear(m),
    b: redondear(b),
    r2: redondear(r2),
    ecuacion: `y = ${redondear(m, 2)}x + ${redondear(b, 2)}`,
    puntos: puntos.map((p) => ({ ...p, ajustado: redondear(m * p.x + b, 1) })),
    predicciones,
  };
}
