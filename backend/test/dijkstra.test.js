import { test } from "node:test";
import assert from "node:assert/strict";
import Grafo from "../src/estructuras/Grafo.js";
import { dijkstra, reconstruirCamino } from "../src/estructuras/dijkstra.js";
import { NODOS, ARISTAS } from "../src/seed/fijos.js";

const SEDE = "candelaria";

/** Construye el grafo real de Medellín con los datos fijos del seed. */
function crearGrafo() {
  const grafo = new Grafo();
  NODOS.forEach((n) => grafo.agregarNodo(n.id));
  ARISTAS.forEach((a) => grafo.agregarArista(a.origen, a.destino, a.km));
  return grafo;
}

/** km de la vía directa entre a y b, o undefined si no son vecinos. */
function kmVia(grafo, a, b) {
  return grafo.vecinos(a).find((v) => v.destino === b)?.km;
}

/**
 * Referencia independiente para comprobar la distancia MÍNIMA:
 * Bellman-Ford (relaja todas las aristas V-1 veces). Es más lento, O(V·E),
 * pero no comparte lógica con Dijkstra.
 */
function distanciasReferencia(origen) {
  const dist = Object.fromEntries(NODOS.map((n) => [n.id, Infinity]));
  dist[origen] = 0;
  for (let i = 0; i < NODOS.length - 1; i++) {
    for (const { origen: a, destino: b, km } of ARISTAS) {
      if (dist[a] + km < dist[b]) dist[b] = dist[a] + km;
      if (dist[b] + km < dist[a]) dist[a] = dist[b] + km;
    }
  }
  return dist;
}

const grafo = crearGrafo();
const resultado = dijkstra(grafo, SEDE);
const referencia = distanciasReferencia(SEDE);

// Valores esperados calculados a mano sobre el mapa:
const CASOS = [
  { destino: "popular", km: 7.2, camino: ["candelaria", "aranjuez", "santacruz", "popular"] },
  { destino: "sanjavier", km: 7.5, camino: ["candelaria", "laureles", "america", "sanjavier"] },
  { destino: "poblado", km: 4.5, camino: ["candelaria", "poblado"] },
];

for (const caso of CASOS) {
  test(`Dijkstra ${SEDE} → ${caso.destino}: camino válido y distancia mínima`, () => {
    const camino = reconstruirCamino(resultado.previos, caso.destino);

    // El camino empieza en la sede y termina en el destino.
    assert.equal(camino[0], SEDE);
    assert.equal(camino.at(-1), caso.destino);

    // Cada par consecutivo está unido por una vía real, y la suma de
    // esos tramos coincide con la distancia que reporta Dijkstra.
    let suma = 0;
    for (let i = 0; i < camino.length - 1; i++) {
      const km = kmVia(grafo, camino[i], camino[i + 1]);
      assert.notEqual(km, undefined, `No hay vía entre ${camino[i]} y ${camino[i + 1]}`);
      suma += km;
    }
    assert.ok(Math.abs(suma - resultado.distancias[caso.destino]) < 1e-9);

    // No repite comunas (un camino más corto nunca tiene ciclos).
    assert.equal(new Set(camino).size, camino.length);

    // Es la distancia MÍNIMA: coincide con el valor calculado a mano y con Bellman-Ford.
    assert.equal(resultado.distancias[caso.destino], caso.km);
    assert.ok(Math.abs(referencia[caso.destino] - caso.km) < 1e-9);
    assert.deepEqual(camino, caso.camino);
  });
}

test("Dijkstra: todas las distancias desde la sede coinciden con Bellman-Ford", () => {
  for (const { id } of NODOS) {
    assert.ok(
      Math.abs(resultado.distancias[id] - referencia[id]) < 1e-9,
      `${id}: Dijkstra=${resultado.distancias[id]} referencia=${referencia[id]}`
    );
  }
  assert.equal(resultado.distancias[SEDE], 0);
  assert.deepEqual(reconstruirCamino(resultado.previos, SEDE), [SEDE]);
});

test("Dijkstra cuenta operaciones y no supera el orden V² + 2E", () => {
  const V = NODOS.length;
  const E = ARISTAS.length;
  assert.ok(resultado.operaciones > 0);
  assert.ok(resultado.operaciones <= V * V + 2 * E);
});

test("Dijkstra marca como Infinity un nodo inalcanzable", () => {
  const g = new Grafo();
  g.agregarNodo("a");
  g.agregarNodo("b");
  g.agregarNodo("aislado");
  g.agregarArista("a", "b", 1);
  const r = dijkstra(g, "a");
  assert.equal(r.distancias.b, 1);
  assert.equal(r.distancias.aislado, Infinity);
});

test("Dijkstra y reconstruirCamino rechazan comunas inexistentes", () => {
  assert.throws(() => dijkstra(grafo, "narnia"), /no existe/);
  assert.throws(() => reconstruirCamino(resultado.previos, "narnia"), /no existe/);
});
