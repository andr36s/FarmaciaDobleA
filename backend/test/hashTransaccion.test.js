import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { serializarTransaccion, generarHash, verificarHash } from "../src/utils/hashTransaccion.js";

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
