import { test } from "node:test";
import assert from "node:assert/strict";
import Grafo from "../src/estructuras/Grafo.js";

test("agregarArista es no dirigida: aparece en ambos nodos", () => {
  const g = new Grafo();
  g.agregarNodo("a");
  g.agregarNodo("b");
  g.agregarArista("a", "b", 2.5);
  assert.deepEqual(g.vecinos("a"), [{ destino: "b", km: 2.5 }]);
  assert.deepEqual(g.vecinos("b"), [{ destino: "a", km: 2.5 }]);
});

test("nodos lista todos los ids y agregarNodo no duplica", () => {
  const g = new Grafo();
  g.agregarNodo("a");
  g.agregarNodo("b");
  g.agregarNodo("a");
  assert.deepEqual(g.nodos(), ["a", "b"]);
});

test("no permite aristas hacia nodos inexistentes", () => {
  const g = new Grafo();
  g.agregarNodo("a");
  assert.throws(() => g.agregarArista("a", "zz", 1), /no existe/);
});

test("vecinos de un nodo inexistente es una lista vacía", () => {
  assert.deepEqual(new Grafo().vecinos("x"), []);
});
