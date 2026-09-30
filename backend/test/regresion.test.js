import { test } from "node:test";
import assert from "node:assert/strict";
import { regresion } from "../src/analisis/regresion.js";

test("recta perfecta: recupera m, b y R² = 1", () => {
  const puntos = Array.from({ length: 30 }, (_, x) => ({ x, y: 30 + 1.2 * x }));
  const r = regresion(puntos, [2, 5, 7], new Date("2026-01-10T12:00:00"));
  assert.equal(r.m, 1.2);
  assert.equal(r.b, 30);
  assert.equal(r.r2, 1);
  // hoy = x 29 → x 31, 34, 36
  assert.deepEqual(r.predicciones.map((p) => p.x), [31, 34, 36]);
  assert.deepEqual(r.predicciones.map((p) => p.pedidosEstimados), [67.2, 70.8, 73.2]);
  assert.deepEqual(r.predicciones.map((p) => p.fecha), ["2026-01-12", "2026-01-15", "2026-01-17"]);
});

test("ejemplo calculado a mano", () => {
  // x: 0,1,2  y: 1,3,2 → m = 0.5, b = 1.5, R² = 0.25
  const r = regresion([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 2 }], [1]);
  assert.equal(r.m, 0.5);
  assert.equal(r.b, 1.5);
  assert.equal(r.r2, 0.25);
});

test("rechaza menos de 2 puntos o todos con el mismo x", () => {
  assert.throws(() => regresion([{ x: 0, y: 1 }]), /al menos 2/);
  assert.throws(() => regresion([{ x: 1, y: 1 }, { x: 1, y: 2 }]), /mismo x/);
});
