import { test } from "node:test";
import assert from "node:assert/strict";
import {
  progresion,
  terminoN,
  acumuladoN,
  semanaPorTermino,
  semanaPorAcumulado,
} from "../src/analisis/progresion.js";

test("semanaPorTermino: n = ⌈(L − a₁)/d⌉ + 1 coincide con recorrer semana a semana", () => {
  assert.equal(semanaPorTermino(2, 2, 42), 21);
  for (const [a1, d] of [[2, 2], [3, 1.5], [10, 7]]) {
    for (let limite = 1; limite <= 300; limite += 5) {
      let n = 1;
      while (terminoN(a1, d, n) < limite) n++;
      assert.equal(semanaPorTermino(a1, d, limite), n, `a1=${a1} d=${d} L=${limite}`);
    }
  }
});

test("fórmulas del término y del acumulado (a1 = 2, d = 2)", () => {
  assert.deepEqual([1, 2, 3, 4].map((n) => terminoN(2, 2, n)), [2, 4, 6, 8]);
  assert.deepEqual([1, 2, 3, 4].map((n) => acumuladoN(2, 2, n)), [2, 6, 12, 20]);
});

test("con a1 = 2, d = 2: semanas 21, 36 y 60 por término", () => {
  const r = progresion(2, 2, [42, 72, 120]);
  assert.deepEqual(r.beneficios.map((b) => b.semanaTermino), [21, 36, 60]);
  assert.deepEqual(r.beneficios.map((b) => b.descuento), [5, 10, 15]);
  assert.equal(r.tabla.length, 60);
});

test("semana por acumulado: primera semana con Sₙ ≥ límite", () => {
  const r = progresion(2, 2, [42, 72, 120]);
  // S6 = 42, S8 = 72, S10 = 110 < 120 ≤ S11 = 132
  assert.deepEqual(r.beneficios.map((b) => b.semanaAcumulado), [6, 8, 11]);
});

test("semanaPorAcumulado coincide con recorrer semana a semana", () => {
  for (const [a1, d] of [[2, 2], [3, 1.5], [10, 7], [1, 0.3]]) {
    for (let limite = 1; limite <= 500; limite += 7) {
      let n = 1;
      while (acumuladoN(a1, d, n) < limite) n++;
      assert.equal(semanaPorAcumulado(a1, d, limite), n, `a1=${a1} d=${d} L=${limite}`);
    }
  }
});

test("límite no exacto redondea hacia arriba y límite ≤ a1 es la semana 1", () => {
  const r = progresion(2, 2, [43, 1]);
  const porLimite = Object.fromEntries(r.beneficios.map((b) => [b.limite, b.semanaTermino]));
  assert.equal(porLimite[43], 22); // a21 = 42 < 43 ≤ a22 = 44
  assert.equal(porLimite[1], 1);
});

test("rechaza parámetros inválidos", () => {
  assert.throws(() => progresion(2, 0, [42]), /mayores que 0/);
  assert.throws(() => progresion(2, 2, []), /límites/);
});
