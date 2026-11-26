// Pruebas de la parte de Solorzano, sin base de datos ni servicio de IA:
// ordenamientos, ranking con montículo, mediana, perfiles estadísticos,
// reglas de calidad y características para el modelo.

import { test } from "node:test";
import assert from "node:assert/strict";
import { burbuja, insercion, mergeSort, quickSort, conteo, ALGORITMOS_ORDENAMIENTO } from "../src/algoritmos/ordenamientos.js";
import { MonticuloMin, rankingProductos } from "../src/algoritmos/ranking.js";
import { mediana } from "../src/algoritmos/tiempos.js";
import { estadisticosMontos, construirPerfil, alertasDePerfiles, calcularScore } from "../src/analisis/perfilUsuario.js";
import * as reglas from "../src/calidad/reglas.js";
import { caracteristicasLote, primerIndiceDesde } from "../src/ia/caracteristicas.js";

const aleatoria = (n, max = 1000) => Array.from({ length: n }, () => Math.floor(Math.random() * max));
const ordenada = (a) => [...a].sort((x, y) => x - y);

// ── Ordenamientos ────────────────────────────────────────────────

test("los cinco ordenamientos dan el mismo resultado que Array.sort", () => {
  for (const lista of [[], [7], [3, 1, 2], aleatoria(500), aleatoria(2000, 5)]) {
    for (const { nombre, fn } of ALGORITMOS_ORDENAMIENTO) {
      assert.deepEqual(fn(lista).resultado, ordenada(lista), nombre);
    }
  }
});

test("no modifican la lista original", () => {
  const lista = [5, 4, 3, 2, 1];
  for (const { fn } of ALGORITMOS_ORDENAMIENTO) fn(lista);
  assert.deepEqual(lista, [5, 4, 3, 2, 1]);
});

test("burbuja: una lista ya ordenada termina en una pasada (n − 1 comparaciones)", () => {
  assert.equal(burbuja([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).operaciones, 9);
});

test("inserción al revés hace n(n−1)/2 desplazamientos (peor caso O(n²))", () => {
  const n = 100;
  const alReves = Array.from({ length: n }, (_, i) => n - i);
  // comparaciones n(n−1)/2 + escrituras n(n−1)/2 + n−1 colocaciones finales
  assert.equal(insercion(alReves).operaciones, n * (n - 1) + (n - 1));
});

test("crecimiento: duplicar n cuadruplica burbuja pero solo ~duplica merge sort", () => {
  const n = 2000;
  const a = aleatoria(n);
  const b = aleatoria(2 * n);
  const razonBurbuja = burbuja(b).operaciones / burbuja(a).operaciones;
  const razonMerge = mergeSort(b).operaciones / mergeSort(a).operaciones;
  assert.ok(razonBurbuja > 3.5 && razonBurbuja < 4.5, `burbuja ×${razonBurbuja}`);
  assert.ok(razonMerge > 1.9 && razonMerge < 2.5, `merge ×${razonMerge}`);
});

test("quick sort con lista ya ordenada no cae en O(n²) (mediana de tres)", () => {
  const n = 20000;
  const ops = quickSort(Array.from({ length: n }, (_, i) => i)).operaciones;
  assert.ok(ops < 20 * n * Math.log2(n), `ops = ${ops}`);
});

test("conteo: O(n + k) y solo enteros", () => {
  const r = conteo([3, 1, 2, 1]);
  assert.deepEqual(r.resultado, [1, 1, 2, 3]);
  assert.equal(r.operaciones, 4 + 4 + 3 + 4); // min/max + contar + recorrer k=3 + escribir
  assert.throws(() => conteo([1.5]), /enteros/);
});

test("mediana de corridas", () => {
  assert.equal(mediana([5, 1, 3]), 3);
  assert.equal(mediana([4, 1, 3, 2]), 2.5);
});

// ── Ranking ──────────────────────────────────────────────────────

test("el montículo de mínimos siempre tiene el menor en la raíz", () => {
  const m = new MonticuloMin();
  for (const v of [9, 4, 7, 1, 8, 2]) m.insertar(v);
  assert.equal(m.minimo(), 1);
  m.reemplazarMinimo(10);
  assert.equal(m.minimo(), 2);
});

test("ranking: suma unidades por producto y devuelve el top-k en orden", () => {
  const item = (productoCodigo, cantidad) => ({ productoCodigo, nombre: `P${productoCodigo}`, cantidad, precioUnitario: 1000 });
  const pedidos = [
    { items: [item(1, 2), item(2, 5)] },
    { items: [item(3, 1), item(1, 4)] },
    { items: [item(4, 3), item(2, 1)] },
  ];
  const r = rankingProductos(pedidos, 2);
  assert.deepEqual(r.ranking.map((p) => [p.productoCodigo, p.unidades]), [[1, 6], [2, 6]]); // empate: menor código primero
  assert.equal(r.productosDistintos, 4);
  assert.equal(r.ranking[0].valor, 6000);
});

// ── Perfiles ─────────────────────────────────────────────────────

test("estadísticos de montos: cuartiles, IQR y límites de Tukey", () => {
  const e = estadisticosMontos([10, 20, 30, 40, 50, 60, 70, 80]);
  assert.equal(e.n, 8);
  assert.equal(e.media, 45);
  assert.equal(e.q2, 45);
  assert.equal(e.iqr, e.q3 - e.q1);
  assert.equal(e.limiteSuperior, e.q3 + 1.5 * e.iqr);
  assert.equal(estadisticosMontos([]).media, null);
  assert.equal(estadisticosMontos([5]).desviacion, null);
});

test("un monto muy por encima del historial del usuario es atípico", () => {
  const valores = [20000, 22000, 25000, 18000, 21000, 23000, 19000, 1500000];
  const p = construirPerfil("ana@correo.com", valores);
  assert.equal(p.atipicas, 1);
  assert.ok(p.score > 0);
});

test("score: 0 sin señales y 100 con todas saturadas", () => {
  assert.equal(calcularScore({ n: 10, atipicas: 0, anomalias: 0, tasaAnulaciones: 0, tasaDescuentos: 0 }), 0);
  assert.equal(calcularScore({ n: 10, atipicas: 5, anomalias: 5, tasaAnulaciones: 0.5, tasaDescuentos: 0.9 }), 100);
});

test("alertas: ATIPICO_MONTO reciente y ANULACIONES_EXCESIVAS de un empleado", () => {
  const base = construirPerfil("ana@correo.com", [20000, 22000, 25000, 18000, 21000, 23000]);
  const empleado = construirPerfil("emp@farmacia.co", [], { facturas: 100, anuladas: 12, conDescuento: 5 }, 0, "empleado");
  const tipos = alertasDePerfiles([
    { ...base, recientes: [900000] },
    { ...empleado, recientes: [] },
  ]).map((a) => a.tipo);
  assert.deepEqual(tipos, ["ANULACIONES_EXCESIVAS", "ATIPICO_MONTO"]);
});

// ── Calidad ──────────────────────────────────────────────────────

test("calidad: nombres, teléfonos, correos y métodos se normalizan", () => {
  assert.deepEqual(reglas.nombrePersona("  maría   DE la  hoz "), {
    valor: "María de la Hoz",
    problema: { tipo: "no_normalizado", corregible: true },
  });
  assert.equal(reglas.nombrePersona("   ").problema.tipo, "vacio");
  assert.equal(reglas.telefono("+57 300-123-4567").valor, "300 123 4567");
  assert.deepEqual(reglas.telefono("12345").problema, { tipo: "formato", corregible: false });
  assert.equal(reglas.telefono("300 123 4567").problema, null);
  assert.equal(reglas.email("  Ana@Correo.COM ").valor, "ana@correo.com");
  assert.equal(reglas.metodoPago("debito").valor, "Débito");
  assert.equal(reglas.metodoPago("Bitcoin").problema.tipo, "formato");
  assert.equal(reglas.ip("999.1.1.1").valor, "");
  assert.equal(reglas.rango(0, 1, 100).problema.tipo, "fuera_de_rango");
});

test("calidad: duplicados conservan el primero", () => {
  assert.deepEqual([...reglas.duplicados(["a", "b", "a", "c", "b"], (x) => x)], [2, 4]);
});

// ── Características para el modelo ───────────────────────────────

test("búsqueda binaria del primer índice desde una fecha", () => {
  assert.equal(primerIndiceDesde([1, 3, 5, 7], 4), 2);
  assert.equal(primerIndiceDesde([1, 3, 5, 7], 0), 0);
  assert.equal(primerIndiceDesde([1, 3, 5, 7], 8), 4);
});

test("características: ráfaga, z del monto e IP nueva usan solo el historial ANTERIOR", () => {
  const t0 = new Date(2026, 0, 15, 10, 0, 0).getTime();
  const txn = (idTxn, segundos, value, ip = "1.1.1.1") => ({
    idTxn, user: "ana@correo.com", date: new Date(t0 + segundos * 1000), value, ip, paymentMethod: "nequi", estado: "procesada",
  });
  const lista = [txn(1, 0, 20000), txn(2, 100, 21000), txn(3, 200, 19000), txn(4, 201, 20000), txn(5, 202, 900000, "9.9.9.9")];
  const c = caracteristicasLote(lista);
  assert.equal(c[0].txn24h, 0);
  assert.equal(c[0].ipNueva, true); // primera vez desde esa IP
  assert.equal(c[1].ipNueva, false);
  assert.equal(c[4].txn3s, 2); // las de 200 s y 201 s están a ≤ 3 s
  assert.equal(c[4].txn1h, 4);
  assert.equal(c[4].ipNueva, true);
  assert.ok(c[4].zMontoUsuario > 100); // 900.000 frente a ~20.000
  assert.equal(c[4].metodo, "Nequi"); // normalizado
  assert.equal(c[4].canal, "externo");
});
