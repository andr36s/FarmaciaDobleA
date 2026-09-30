import { test } from "node:test";
import assert from "node:assert/strict";
import VentanaDeslizante from "../src/estructuras/VentanaDeslizante.js";

const T0 = Date.UTC(2026, 8, 30, 14, 0, 0);

test("un usuario sin transacciones cuenta 0", () => {
  const v = new VentanaDeslizante(3);
  assert.equal(v.contarEnVentana("ana@correo.com"), 0);
  assert.deepEqual(v.obtenerTransacciones("ana@correo.com"), []);
  assert.equal(v.limpiarFueraDeVentana("ana@correo.com"), 0);
});

test("ráfaga de 3 transacciones dentro de 3 s: quedan las 3", () => {
  const v = new VentanaDeslizante(3);
  for (const ms of [0, 1500, 3000]) {
    v.agregar("ana@correo.com", T0 + ms);
    v.limpiarFueraDeVentana("ana@correo.com");
  }
  assert.equal(v.contarEnVentana("ana@correo.com"), 3); // 3000 ms justos siguen dentro
});

test("la ventana se desliza y descarta lo viejo", () => {
  const v = new VentanaDeslizante(3);
  v.agregar("ana@correo.com", T0);
  v.agregar("ana@correo.com", T0 + 2000);
  v.agregar("ana@correo.com", T0 + 4000);
  assert.equal(v.limpiarFueraDeVentana("ana@correo.com"), 1); // T0 quedó a 4 s
  assert.deepEqual(v.obtenerTransacciones("ana@correo.com"), [T0 + 2000, T0 + 4000]);
});

test("cada usuario tiene su propia ventana", () => {
  const v = new VentanaDeslizante(3);
  v.agregar("ana@correo.com", T0);
  v.agregar("luis@correo.com", T0 + 500);
  v.agregar("ana@correo.com", T0 + 1000);
  assert.equal(v.contarEnVentana("ana@correo.com"), 2);
  assert.equal(v.contarEnVentana("luis@correo.com"), 1);
});

test("una transacción atrasada se inserta en orden", () => {
  const v = new VentanaDeslizante(3);
  v.agregar("ana@correo.com", T0 + 2000);
  v.agregar("ana@correo.com", new Date(T0)); // también acepta Date
  v.agregar("ana@correo.com", T0 + 1000);
  assert.deepEqual(v.obtenerTransacciones("ana@correo.com"), [T0, T0 + 1000, T0 + 2000]);
});

test("la ventana es configurable y limpiar acepta otro tamaño", () => {
  const v = new VentanaDeslizante(10);
  v.agregar("ana@correo.com", T0);
  v.agregar("ana@correo.com", T0 + 8000);
  assert.equal(v.limpiarFueraDeVentana("ana@correo.com"), 0); // 8 s < 10 s
  assert.equal(v.limpiarFueraDeVentana("ana@correo.com", 5000), 1); // con 5 s sí sale
  assert.throws(() => new VentanaDeslizante(0));
});

test("obtenerTransacciones devuelve una copia", () => {
  const v = new VentanaDeslizante(3);
  v.agregar("ana@correo.com", T0);
  v.obtenerTransacciones("ana@correo.com").push(123);
  assert.equal(v.contarEnVentana("ana@correo.com"), 1);
});
