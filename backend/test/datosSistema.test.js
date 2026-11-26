// Pruebas de los algoritmos sobre los datos del sistema (proyecto final):
// búsqueda lineal por ID, suma de ventas, conteo por cliente (O(n²) y O(n)),
// orden por fecha y el benchmark de la optimización. Sin Mongo.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  busquedaLinealPorCampo,
  sumaVentas,
  conteoPorClienteCuadratico,
  conteoPorClienteLineal,
  ordenarPorFecha,
  benchmarkOptimizacion,
  muestraDePedidos,
} from "../src/algoritmos/datosSistema.js";

const facturas = [
  { numero: 1, total: 1000, anulada: false },
  { numero: 2, total: 500, anulada: true },
  { numero: 3, total: 2500, anulada: false },
];
// Clientes 7, 8, 7, 9, 7 → 7 tiene 3 pedidos.
const pedidos = [7, 8, 7, 9, 7].map((clienteCodigo, i) => ({
  codigo: 1001 + i,
  clienteCodigo,
  fechaCreacion: new Date(2026, 10, 1 + ((i * 3) % 5)),
}));

test("búsqueda lineal por ID: encuentra y cuenta comparaciones", () => {
  const r = busquedaLinealPorCampo(facturas, "numero", 3);
  assert.equal(r.resultado.total, 2500);
  assert.equal(r.posicion, 2);
  assert.equal(r.operaciones, 3);
});

test("búsqueda lineal por ID: peor caso (no existe) revisa los n", () => {
  const r = busquedaLinealPorCampo(facturas, "numero", 99);
  assert.equal(r.resultado, null);
  assert.equal(r.posicion, -1);
  assert.equal(r.operaciones, facturas.length);
});

test("suma de ventas: solo facturas vigentes, n operaciones", () => {
  const { resultado, operaciones } = sumaVentas(facturas);
  assert.equal(resultado.total, 3500);
  assert.equal(resultado.vigentes, 2);
  assert.equal(resultado.anuladas, 1);
  assert.equal(resultado.promedio, 1750);
  assert.equal(operaciones, 3);
});

test("conteo por cliente: las dos versiones dan el mismo resultado", () => {
  const esperado = [
    { clienteCodigo: 7, pedidos: 3 },
    { clienteCodigo: 8, pedidos: 1 },
    { clienteCodigo: 9, pedidos: 1 },
  ];
  assert.deepEqual(conteoPorClienteCuadratico(pedidos).resultado, esperado);
  assert.deepEqual(conteoPorClienteLineal(pedidos).resultado, esperado);
});

test("conteo por cliente: la ingenua hace ≥ n² operaciones y la optimizada exactamente n", () => {
  const n = 200;
  const lista = Array.from({ length: n }, (_, i) => ({ clienteCodigo: i % 13 }));
  assert.ok(conteoPorClienteCuadratico(lista).operaciones >= n * n);
  assert.equal(conteoPorClienteLineal(lista).operaciones, n);
});

test("ordenar por fecha: descendente, ascendente y estable", () => {
  const desc = ordenarPorFecha(pedidos, "fechaCreacion", "desc").resultado.map((p) => p.fechaCreacion.getTime());
  for (let i = 1; i < desc.length; i++) assert.ok(desc[i - 1] >= desc[i]);

  const asc = ordenarPorFecha(pedidos, "fechaCreacion", "asc").resultado.map((p) => p.fechaCreacion.getTime());
  for (let i = 1; i < asc.length; i++) assert.ok(asc[i - 1] <= asc[i]);

  // Misma fecha → conserva el orden original (estable).
  const iguales = [{ id: "a", f: "2026-11-01" }, { id: "b", f: "2026-11-01" }, { id: "c", f: "2026-10-01" }];
  assert.deepEqual(ordenarPorFecha(iguales, "f", "desc").resultado.map((x) => x.id), ["a", "b", "c"]);
});

test("ordenar por fecha: no pasa de n·log₂ n comparaciones y no modifica la entrada", () => {
  const n = 1024;
  const lista = Array.from({ length: n }, (_, i) => ({ fecha: new Date(2026, 0, 1 + ((i * 7919) % 365)) }));
  const copia = [...lista];
  const { resultado, operaciones } = ordenarPorFecha(lista, "fecha", "asc");
  assert.ok(operaciones <= n * Math.log2(n));
  assert.equal(resultado.length, n);
  assert.deepEqual(lista, copia);
});

test("benchmark de la optimización: mismo resultado y la optimizada hace n operaciones", () => {
  const { filas } = benchmarkOptimizacion(pedidos, [10, 50]);
  for (const f of filas) {
    assert.equal(f.iguales, true);
    assert.equal(f.despues.operaciones, f.n);
    assert.ok(f.antes.operaciones >= f.n * f.n);
  }
  assert.equal(muestraDePedidos(pedidos, 12).length, 12);
});
