import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { serializarTransaccion, generarHash, verificarHash } from "../src/utils/hashTransaccion.js";

// Llave del generador del docente (Python):
//   datos = json.dumps(txn_sin_hash, sort_keys=True, separators=(",", ":"))
//   hash  = hmac.new(b"mi_llave_privada_123", datos.encode("utf-8"), hashlib.sha256).hexdigest()
const LLAVE_DOCENTE = "mi_llave_privada_123";

const TXN = {
  idTxn: 10001,
  user: "aa@aa.com",
  date: "2026-09-23T10:30:01.120",
  value: 50000,
  paymentMethod: "Tarjeta",
};

// ── Vectores del docente: deben dar EXACTAMENTE estos hashes ─────

test("vector 1: objeto genérico (id, producto, cantidad, valor)", () => {
  const datos = { id: 1001, producto: "Mouse", cantidad: 4, valor: 50000 };
  assert.equal(serializarTransaccion(datos), '{"cantidad":4,"id":1001,"producto":"Mouse","valor":50000}');
  assert.equal(
    generarHash(datos, LLAVE_DOCENTE),
    "ec37a3a3e8e2566a6ae41d5c807d11db5be922a231d54b3157c50b8e52d3b754"
  );
});

test("vector 2: transacción con paymentMethod Tarjeta", () => {
  assert.equal(
    serializarTransaccion(TXN),
    '{"date":"2026-09-23T10:30:01.120","idTxn":10001,"paymentMethod":"Tarjeta","user":"aa@aa.com","value":50000}'
  );
  assert.equal(
    generarHash(TXN, LLAVE_DOCENTE),
    "d94fa63f732e8d6b2dc28d408949d19f13b7568335969879d6bbde3777178756"
  );
});

test("vector 3: \"Débito\" se escapa como \\u00e9 (ensure_ascii de Python)", () => {
  const debito = { ...TXN, paymentMethod: "Débito" };
  assert.match(serializarTransaccion(debito), /"paymentMethod":"D\\u00e9bito"/);
  assert.equal(
    generarHash(debito, LLAVE_DOCENTE),
    "30198051fbdcb6ceb4a7ce0671fb0a7e211a4133fc1e9aa844cd1f2bc842a2e7"
  );
});

test("la llave por defecto es la del docente", () => {
  assert.equal(generarHash(TXN), generarHash(TXN, LLAVE_DOCENTE));
});

// ── Reglas de la serialización ───────────────────────────────────

test("firma TODOS los campos menos hash: ip y campos extra también cuentan", () => {
  const conHash = { ...TXN, hash: "x".repeat(64) };
  assert.equal(serializarTransaccion(conHash), serializarTransaccion(TXN)); // el hash no se firma
  assert.notEqual(generarHash({ ...TXN, ip: "10.0.0.1" }), generarHash(TXN)); // ip sí
  assert.match(serializarTransaccion({ ...TXN, zona: "norte" }), /"user":"aa@aa.com","value":50000,"zona":"norte"}$/);
});

test("la fecha se firma como texto exacto: otro formato del mismo instante cambia el hash", () => {
  assert.match(serializarTransaccion(TXN), /"date":"2026-09-23T10:30:01.120"/);
  assert.notEqual(generarHash({ ...TXN, date: "2026-09-23T10:30:01.12" }), generarHash(TXN));
});

test("escapa como Python: control, comillas, no ASCII y emojis (par sustituto)", () => {
  const raro = { a: 'x"y\\z\n\t', b: "ñ€\u007f", c: "😀" };
  assert.equal(
    serializarTransaccion(raro),
    '{"a":"x\\"y\\\\z\\n\\t","b":"\\u00f1\\u20ac\\u007f","c":"\\ud83d\\ude00"}'
  );
});

test("ordena también las llaves de objetos anidados (sort_keys es recursivo)", () => {
  assert.equal(serializarTransaccion({ b: { z: 1, a: [{ y: 2, x: 1 }] }, a: null }), '{"a":null,"b":{"a":[{"x":1,"y":2}],"z":1}}');
});

test("el hash es el HMAC-SHA256 del texto serializado", () => {
  const esperado = crypto.createHmac("sha256", "llave").update(serializarTransaccion(TXN)).digest("hex");
  assert.equal(generarHash(TXN, "llave"), esperado);
  assert.match(generarHash(TXN), /^[0-9a-f]{64}$/);
});

// ── Verificación ─────────────────────────────────────────────────

test("verificar acepta el hash correcto (también en mayúsculas)", () => {
  const hash = generarHash(TXN);
  assert.equal(verificarHash(TXN, hash), true);
  assert.equal(verificarHash(TXN, hash.toUpperCase()), true);
});

test("verificar rechaza datos alterados, otra llave o un hash mal formado", () => {
  const hash = generarHash(TXN);
  assert.equal(verificarHash({ ...TXN, value: 500000 }, hash), false);
  assert.equal(verificarHash({ ...TXN, ip: "1.2.3.4" }, hash), false); // campo agregado después de firmar
  assert.equal(verificarHash(TXN, generarHash(TXN, "otra-llave")), false);
  assert.equal(verificarHash(TXN, "abc"), false);
  assert.equal(verificarHash(TXN, undefined), false);
});
