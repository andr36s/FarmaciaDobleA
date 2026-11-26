// Pruebas de la predicción de demanda con Simple Statistics (proyecto final).
// Se compara con la regresión hecha a mano: deben dar la misma recta.

import { test } from "node:test";
import assert from "node:assert/strict";
import { regresion } from "../src/analisis/regresion.js";
import { demandaSimpleStatistics } from "../src/analisis/demanda.js";

test("Simple Statistics da la misma recta que la regresión a mano", () => {
  // Datos con tendencia y algo de ruido: y ≈ 30 + 1,2x.
  const ruido = [2, -3, 1, 0, -1, 4, -2, 3, -4, 1];
  const puntos = ruido.map((r, x) => ({ x, y: 30 + 1.2 * x + r }));
  const manual = regresion(puntos, [2, 5], new Date(2026, 10, 25));
  const ss = demandaSimpleStatistics(puntos, manual.predicciones, manual);

  assert.ok(Math.abs(ss.m - manual.m) < 1e-4);
  assert.ok(Math.abs(ss.b - manual.b) < 1e-4);
  assert.ok(Math.abs(ss.r2 - manual.r2) < 1e-4);
  assert.equal(ss.comparacion.coinciden, true);
  assert.deepEqual(
    ss.predicciones.map((p) => p.pedidosEstimados),
    manual.predicciones.map((p) => p.pedidosEstimados)
  );
});

test("con una recta perfecta, R² = 1 en las dos versiones", () => {
  const puntos = [0, 1, 2, 3, 4].map((x) => ({ x, y: 10 + 2 * x }));
  const manual = regresion(puntos, [1], new Date(2026, 10, 25));
  const ss = demandaSimpleStatistics(puntos, manual.predicciones, manual);
  assert.equal(ss.m, 2);
  assert.equal(ss.b, 10);
  assert.equal(ss.r2, 1);
  assert.equal(ss.predicciones[0].pedidosEstimados, 20); // x = 5 → 10 + 2·5
});

test("si la versión a mano estuviera mal, la comparación lo detecta", () => {
  const puntos = [0, 1, 2, 3].map((x) => ({ x, y: 5 + x }));
  const malo = { m: 3, b: 5, r2: 1 }; // pendiente equivocada a propósito
  const ss = demandaSimpleStatistics(puntos, [], malo);
  assert.equal(ss.comparacion.coinciden, false);
});
