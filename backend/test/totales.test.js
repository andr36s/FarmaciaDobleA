import { test } from "node:test";
import assert from "node:assert/strict";
import { totalProductos } from "../src/algoritmos/totales.js";
import { totalProductosRecursivo } from "../src/algoritmos/recursivo.js";
import { generarPedidos } from "../src/algoritmos/generador.js";
import { benchmark } from "../src/algoritmos/benchmark.js";

const ejemplo = [
  { codigo: 1, items: [{ cantidad: 2 }, { cantidad: 3 }] }, // 5
  { codigo: 2, items: [{ cantidad: 1 }] }, // 1
  { codigo: 3, items: [{ cantidad: 4 }, { cantidad: 4 }, { cantidad: 1 }] }, // 9
];

test("totalProductos suma todas las cantidades con n operaciones", () => {
  assert.deepEqual(totalProductos(ejemplo), { resultado: 15, operaciones: 3 });
});

test("recursivo da el mismo total con 2n − 1 llamadas y n − 1 sumas", () => {
  const r = totalProductosRecursivo(ejemplo);
  assert.equal(r.resultado, 15);
  assert.equal(r.llamadas, 5);
  assert.equal(r.sumas, 2);
  assert.equal(r.operaciones, r.llamadas);
});

test("recursivo con lista vacía y con un solo pedido", () => {
  assert.equal(totalProductosRecursivo([]).resultado, 0);
  const uno = totalProductosRecursivo([ejemplo[0]]);
  assert.equal(uno.resultado, 5);
  assert.equal(uno.llamadas, 1);
});

test("recursivo NO desborda la pila con 200.000 pedidos (profundidad ≈ log₂ n)", () => {
  const pedidos = generarPedidos(200000);
  const r = totalProductosRecursivo(pedidos);
  assert.equal(r.resultado, totalProductos(pedidos).resultado);
  assert.equal(r.llamadas, 2 * 200000 - 1);
  assert.equal(r.profundidad, Math.ceil(Math.log2(200000)) + 1);
});

test("benchmark: las operaciones coinciden con el valor teórico", () => {
  const { filas, bigO } = benchmark([10, 100, 1000, 10000]);
  for (const f of filas) {
    assert.equal(f.operaciones.linealPeor, f.teorico.lineal);
    assert.equal(f.operaciones.binariaPeor, f.teorico.binaria);
    assert.equal(f.operaciones.total, f.teorico.total);
    assert.equal(f.operaciones.recursivo, f.teorico.recursivo);
    assert.equal(f.razones.linealSobreN, 1);
    assert.ok(f.totalesCoinciden);
  }
  assert.equal(bigO.binaria, "O(log n)");
});
