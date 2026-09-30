import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { serializarTransaccion, generarHash, verificarHash } from "../src/utils/hashTransaccion.js";
import { franjaHoraria } from "../src/servicios/transacciones.js";

const TXN = {
  idTxn: 7,
  user: "ana@correo.com",
  date: "2026-09-30T14:05:00.000Z",
  value: 25000,
  paymentMethod: "Nequi",
  ip: "10.0.0.1", // no forma parte de la firma
};

test("serializa con llaves en orden alfabético y sin espacios", () => {
  assert.equal(
    serializarTransaccion(TXN),
    '{"date":"2026-09-30T14:05:00.000Z","idTxn":7,"paymentMethod":"Nequi","user":"ana@correo.com","value":25000}'
  );
});

test("el hash es el HMAC-SHA256 del texto serializado", () => {
  const esperado = crypto.createHmac("sha256", "llave").update(serializarTransaccion(TXN)).digest("hex");
  assert.equal(generarHash(TXN, "llave"), esperado);
  assert.match(generarHash(TXN), /^[0-9a-f]{64}$/);
});

test("verificar acepta el hash correcto, también con la fecha como Date", () => {
  const hash = generarHash(TXN);
  assert.equal(verificarHash(TXN, hash), true);
  assert.equal(verificarHash({ ...TXN, date: new Date(TXN.date) }, hash), true);
});

test("verificar rechaza datos alterados, otra llave o un hash mal formado", () => {
  const hash = generarHash(TXN);
  assert.equal(verificarHash({ ...TXN, value: 250000 }, hash), false);
  assert.equal(verificarHash(TXN, generarHash(TXN, "otra-llave")), false);
  assert.equal(verificarHash(TXN, "abc"), false);
  assert.equal(verificarHash(TXN, undefined), false);
});

test("franjas horarias: límites exactos y noche que cruza la medianoche", () => {
  const hora = (h, m, dia = 30) => new Date(2026, 8, dia, h, m);
  assert.equal(franjaHoraria(hora(5, 0)).nombre, "manana");
  assert.equal(franjaHoraria(hora(12, 0)).nombre, "manana");
  assert.equal(franjaHoraria(hora(12, 1)).nombre, "tarde");
  assert.equal(franjaHoraria(hora(20, 0)).nombre, "tarde");
  assert.equal(franjaHoraria(hora(20, 1)).nombre, "noche");
  assert.equal(franjaHoraria(hora(4, 59)).nombre, "noche");

  // Las 02:00 del día 30 pertenecen a la noche que empezó el 29 a las 20:01.
  const madrugada = franjaHoraria(hora(2, 0));
  assert.deepEqual(madrugada.inicio, hora(20, 1, 29));
  assert.deepEqual(franjaHoraria(hora(23, 0, 29)).inicio, madrugada.inicio);
  assert.equal(madrugada.maximo, 3);
  assert.equal(franjaHoraria(hora(9, 0)).maximo, 10);
  assert.equal(franjaHoraria(hora(15, 0)).maximo, 6);
});
