// ── Predicción de demanda con Simple Statistics ──────────────────
// El docente pide: "Simple Statistics: … regresión lineal simple para
// predecir demanda". Se ajusta la MISMA recta que regresion.js (hecha a mano)
// pero con la librería, y se comparan los dos resultados:
//   - linearRegression(pares)   → { m, b } por mínimos cuadrados
//   - linearRegressionLine(…)   → función x ↦ m·x + b para predecir
//   - rSquared(pares, recta)    → R², qué tanto explica la recta
// Si las dos implementaciones dan la misma m, b y R², una valida a la otra:
// la versión a mano demuestra que entendemos la fórmula y la librería
// confirma que la aplicamos bien.
// Complejidad: O(n), igual que la versión a mano.

import { linearRegression, linearRegressionLine, rSquared } from "simple-statistics";

// Diferencia máxima aceptada entre las dos versiones (solo errores de redondeo).
const TOLERANCIA = 1e-6;

const redondear = (valor, decimales = 4) => {
  const factor = 10 ** decimales;
  return Math.round(valor * factor) / factor;
};

/**
 * @param {{ x: number, y: number }[]} puntos pedidos por día (x = índice del día)
 * @param {{ x: number, dias: number, fecha: string }[]} futuros días a predecir
 * @param {{ m: number, b: number, r2: number }} manual resultado de regresion.js
 */
export function demandaSimpleStatistics(puntos, futuros, manual) {
  const pares = puntos.map((p) => [p.x, p.y]);
  const { m, b } = linearRegression(pares);
  const recta = linearRegressionLine({ m, b });
  const r2 = rSquared(pares, recta);

  const diferencias = {
    m: Math.abs(m - manual.m),
    b: Math.abs(b - manual.b),
    r2: Math.abs(r2 - manual.r2),
  };

  return {
    m: redondear(m),
    b: redondear(b),
    r2: redondear(r2),
    ecuacion: `y = ${redondear(m, 2)}x + ${redondear(b, 2)}`,
    predicciones: futuros.map((f) => ({ ...f, pedidosEstimados: redondear(recta(f.x), 1) })),
    comparacion: {
      // manual viene redondeado a 4 decimales: se compara con esa misma precisión.
      coinciden: Object.values(diferencias).every((d) => d <= 0.5e-4 + TOLERANCIA),
      diferencias: {
        m: redondear(diferencias.m, 6),
        b: redondear(diferencias.b, 6),
        r2: redondear(diferencias.r2, 6),
      },
    },
  };
}
