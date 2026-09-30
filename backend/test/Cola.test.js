import { test } from "node:test";
import assert from "node:assert/strict";
import Cola from "../src/estructuras/Cola.js";

test("una cola nueva está vacía", () => {
  const cola = new Cola();
  assert.equal(cola.estaVacia(), true);
  assert.equal(cola.tamano(), 0);
  assert.equal(cola.frente(), null);
  assert.equal(cola.desencolar(), null);
});

test("FIFO: sale primero el que entró primero", () => {
  const cola = new Cola();
  cola.encolar(1001);
  cola.encolar(1002);
  cola.encolar(1003);

  assert.equal(cola.tamano(), 3);
  assert.equal(cola.frente(), 1001);
  assert.deepEqual(cola.toArray(), [1001, 1002, 1003]);

  assert.equal(cola.desencolar(), 1001);
  assert.equal(cola.desencolar(), 1002);
  cola.encolar(1004); // entra al final, detrás de 1003
  assert.equal(cola.desencolar(), 1003);
  assert.equal(cola.desencolar(), 1004);
  assert.equal(cola.estaVacia(), true);
});

test("frente no saca el elemento", () => {
  const cola = new Cola();
  cola.encolar("A");
  assert.equal(cola.frente(), "A");
  assert.equal(cola.tamano(), 1);
});

test("devolverAlFrente: el elemento recupera el primer lugar", () => {
  const cola = new Cola();
  cola.encolar(1001);
  cola.encolar(1002);
  cola.encolar(1003);

  const atendido = cola.desencolar(); // 1001 sale...
  cola.devolverAlFrente(atendido); // ...y al deshacer vuelve adelante, no al final

  assert.equal(cola.frente(), 1001);
  assert.deepEqual(cola.toArray(), [1001, 1002, 1003]);
  assert.equal(cola.tamano(), 3);
});

test("devolverAlFrente funciona con la cola vacía y con índices negativos", () => {
  const cola = new Cola();
  cola.encolar(1);
  cola.desencolar(); // queda vacía (índices reiniciados en 0)

  cola.devolverAlFrente(1); // cabeza pasa a -1
  cola.devolverAlFrente(0); // cabeza pasa a -2
  cola.encolar(2);

  assert.deepEqual(cola.toArray(), [0, 1, 2]);
  assert.equal(cola.desencolar(), 0);
  assert.equal(cola.desencolar(), 1);
  assert.equal(cola.desencolar(), 2);
  assert.equal(cola.estaVacia(), true);
});

test("encolar y desencolar muchos elementos mantiene el orden", () => {
  const cola = new Cola();
  for (let i = 0; i < 10000; i++) cola.encolar(i);
  for (let i = 0; i < 10000; i++) assert.equal(cola.desencolar(), i);
  assert.equal(cola.estaVacia(), true);
});
