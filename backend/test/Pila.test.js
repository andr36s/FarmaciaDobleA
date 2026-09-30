import { test } from "node:test";
import assert from "node:assert/strict";
import Pila from "../src/estructuras/Pila.js";

test("una pila nueva está vacía", () => {
  const pila = new Pila();
  assert.equal(pila.estaVacia(), true);
  assert.equal(pila.tamano(), 0);
  assert.equal(pila.peek(), null);
  assert.equal(pila.pop(), null);
});

test("LIFO: sale primero el último que entró", () => {
  const pila = new Pila();
  pila.push({ tipo: "ATENDER", pedidoCodigo: 1001 });
  pila.push({ tipo: "CANCELAR", pedidoCodigo: 1002 });
  pila.push({ tipo: "ATENDER", pedidoCodigo: 1003 });

  assert.equal(pila.tamano(), 3);
  assert.equal(pila.pop().pedidoCodigo, 1003);
  assert.equal(pila.pop().pedidoCodigo, 1002);
  pila.push({ tipo: "ATENDER", pedidoCodigo: 1004 });
  assert.equal(pila.pop().pedidoCodigo, 1004);
  assert.equal(pila.pop().pedidoCodigo, 1001);
  assert.equal(pila.estaVacia(), true);
});

test("peek devuelve el tope sin sacarlo", () => {
  const pila = new Pila();
  pila.push("a");
  pila.push("b");
  assert.equal(pila.peek(), "b");
  assert.equal(pila.tamano(), 2);
});

test("toArray devuelve del tope a la base (más reciente primero)", () => {
  const pila = new Pila();
  pila.push(1);
  pila.push(2);
  pila.push(3);
  assert.deepEqual(pila.toArray(), [3, 2, 1]);
});
