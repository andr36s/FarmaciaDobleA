import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularCombustible } from "../src/servicios/combustible.js";

test("calcula litros (2 decimales) y costo (pesos enteros)", () => {
  // 14.4 km / 35 km/L = 0.41142... L → 0.41 L ; 0.41142... × 4300 = 1769.14 → $1769
  assert.deepEqual(calcularCombustible(14.4, 35, 4300), { litros: 0.41, costo: 1769 });
});

test("0 km no consume gasolina", () => {
  assert.deepEqual(calcularCombustible(0, 35, 4300), { litros: 0, costo: 0 });
});

test("rechaza rendimiento 0 o negativo y valores negativos", () => {
  assert.throws(() => calcularCombustible(10, 0, 4300), /mayor que 0/);
  assert.throws(() => calcularCombustible(10, -5, 4300), /mayor que 0/);
  assert.throws(() => calcularCombustible(-1, 35, 4300), /negativos/);
});
