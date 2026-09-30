import { test } from "node:test";
import assert from "node:assert/strict";
import { busquedaLineal, busquedaBinaria } from "../src/algoritmos/busqueda.js";
import { generarPedidos } from "../src/algoritmos/generador.js";

const pedidos = generarPedidos(1000); // códigos 1001 … 2000, ordenados

test("lineal: encuentra el pedido y cuenta posición + 1 comparaciones", () => {
  const r = busquedaLineal(pedidos, 1500);
  assert.equal(r.resultado.codigo, 1500);
  assert.equal(r.posicion, 499);
  assert.equal(r.operaciones, 500);
});

test("lineal: peor caso (inexistente) hace n comparaciones", () => {
  const r = busquedaLineal(pedidos, 99999);
  assert.equal(r.resultado, null);
  assert.equal(r.posicion, -1);
  assert.equal(r.operaciones, 1000);
});

test("binaria: encuentra TODOS los códigos con ≤ ⌊log₂ n⌋ + 1 comparaciones", () => {
  const maximo = Math.floor(Math.log2(pedidos.length)) + 1; // 10
  for (const p of pedidos) {
    const r = busquedaBinaria(pedidos, p.codigo);
    assert.equal(r.resultado.codigo, p.codigo);
    assert.ok(r.operaciones <= maximo);
  }
});

test("binaria: inexistente (menor, mayor o en medio) devuelve null", () => {
  for (const codigo of [5, 99999]) {
    const r = busquedaBinaria(pedidos, codigo);
    assert.equal(r.resultado, null);
    assert.ok(r.operaciones <= 10);
  }
  const conHueco = [{ codigo: 1 }, { codigo: 3 }, { codigo: 5 }];
  assert.equal(busquedaBinaria(conHueco, 4).resultado, null);
});

test("ambas búsquedas manejan la lista vacía", () => {
  assert.deepEqual(busquedaLineal([], 1), { resultado: null, posicion: -1, operaciones: 0 });
  assert.deepEqual(busquedaBinaria([], 1), { resultado: null, posicion: -1, operaciones: 0 });
});
