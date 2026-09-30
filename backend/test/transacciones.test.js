// Pruebas de la detección de fraude.
// 1. Reglas (aplicarReglas y franjaHoraria): funciones puras, sin MongoDB.
// 2. Integración (procesarTransaccion): guarda de verdad en una base de datos
//    de PRUEBA aparte ("farmaciadoblea_test"), que se borra al terminar.
//    Si MongoDB no está disponible, estas pruebas se omiten (skip).

import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import VentanaDeslizante from "../src/estructuras/VentanaDeslizante.js";
import { generarHash } from "../src/utils/hashTransaccion.js";
import { MONGO_URI } from "../src/config/parametros.js";
import {
  aplicarReglas,
  franjaHoraria,
  procesarTransaccion,
  reiniciarVentana,
} from "../src/servicios/transacciones.js";
import Transaccion from "../src/models/Transaccion.js";
import Anomalia from "../src/models/Anomalia.js";

/** Fecha local fija (15 de enero de 2026) a una hora dada, con segundos opcionales. */
const el = (h, m = 0, s = 0, dia = 15) => new Date(2026, 0, dia, h, m, s);

let siguienteId = 1;
/** Transacción firmada correctamente. */
function txn(user, date, extra = {}) {
  const t = { idTxn: siguienteId++, user, date, value: 25000, ip: "10.0.0.1", paymentMethod: "Nequi", ...extra };
  return { ...t, hash: generarHash(t) };
}

const tipos = (r) => r.detectadas.map((a) => a.tipo);

// ── 1. Reglas, sin base de datos ─────────────────────────────────

test("hash válido: sin anomalías, estado procesada", () => {
  const r = aplicarReglas(txn("ana@correo.com", el(9)), new VentanaDeslizante(3), 1);
  assert.deepEqual(r.detectadas, []);
  assert.equal(r.estado, "procesada");
});

test("hash inválido (valor alterado después de firmar): HASH_INVALIDO crítico, rechazada", () => {
  const alterada = { ...txn("ana@correo.com", el(9)), value: 250000 };
  const r = aplicarReglas(alterada, new VentanaDeslizante(3), 1);
  assert.deepEqual(tipos(r), ["HASH_INVALIDO"]);
  assert.equal(r.detectadas[0].nivel, "critico");
  assert.equal(r.estado, "rechazada");
});

test("sin hash también es HASH_INVALIDO", () => {
  const { hash, ...sinHash } = txn("ana@correo.com", el(9));
  assert.ok(hash);
  assert.deepEqual(tipos(aplicarReglas(sinHash, new VentanaDeslizante(3), 1)), ["HASH_INVALIDO"]);
});

test("3 transacciones del MISMO usuario en 3 s: la tercera es POSIBLE_FRAUDE", () => {
  const v = new VentanaDeslizante(3);
  const r = [el(9, 0, 0), el(9, 0, 1), el(9, 0, 3)].map((d) => aplicarReglas(txn("ana@correo.com", d), v, 1));

  assert.deepEqual(r.map((x) => x.estado), ["procesada", "procesada", "sospechosa"]);
  assert.deepEqual(tipos(r[2]), ["POSIBLE_FRAUDE"]);
  assert.equal(r[2].detectadas[0].nivel, "alto");
  assert.equal(r[2].detectadas[0].cantidad_transacciones, 3);
  assert.equal(r[2].detectadas[0].ventana_segundos, 3);
});

test("3 transacciones de usuarios DIFERENTES en 3 s: ninguna anomalía", () => {
  const v = new VentanaDeslizante(3);
  const r = [
    ["ana@correo.com", el(9, 0, 0)],
    ["luis@correo.com", el(9, 0, 1)],
    ["sara@correo.com", el(9, 0, 2)],
  ].map(([user, d]) => aplicarReglas(txn(user, d), v, 1));

  assert.ok(r.every((x) => x.detectadas.length === 0 && x.estado === "procesada"));
});

test("el mismo usuario con 3 transacciones separadas más de 3 s no es fraude", () => {
  const v = new VentanaDeslizante(3);
  const r = [el(9, 0, 0), el(9, 0, 2), el(9, 0, 4)].map((d) => aplicarReglas(txn("ana@correo.com", d), v, 1));
  assert.ok(r.every((x) => x.estado === "procesada")); // la 1.ª ya salió cuando llega la 3.ª
});

test("dentro de la ráfaga, cada transacción extra sigue marcándose y cuenta más", () => {
  const v = new VentanaDeslizante(3);
  const r = [0, 500, 1000, 1500].map((ms) =>
    aplicarReglas(txn("ana@correo.com", new Date(el(9).getTime() + ms)), v, 1)
  );
  assert.deepEqual(r.map((x) => x.detectadas[0]?.cantidad_transacciones ?? 0), [0, 0, 3, 4]);
});

test("límites horarios: mañana 10, tarde 6, noche 3 (se marca al superarlos)", () => {
  for (const [hora, maximo] of [[9, 10], [15, 6], [22, 3]]) {
    const enElLimite = aplicarReglas(txn("ana@correo.com", el(hora)), new VentanaDeslizante(3), maximo);
    const pasado = aplicarReglas(txn("ana@correo.com", el(hora)), new VentanaDeslizante(3), maximo + 1);
    assert.equal(enElLimite.estado, "procesada", `${hora}:00 con ${maximo}`);
    assert.deepEqual(tipos(pasado), ["LIMITE_HORARIO"], `${hora}:00 con ${maximo + 1}`);
    assert.equal(pasado.detectadas[0].nivel, "medio");
    assert.equal(pasado.detectadas[0].cantidad_transacciones, maximo + 1);
  }
});

test("franjas: límites exactos y la noche cruza la medianoche", () => {
  assert.equal(franjaHoraria(el(5, 0)).nombre, "manana");
  assert.equal(franjaHoraria(el(12, 0)).nombre, "manana");
  assert.equal(franjaHoraria(el(12, 1)).nombre, "tarde");
  assert.equal(franjaHoraria(el(20, 0)).nombre, "tarde");
  assert.equal(franjaHoraria(el(20, 1)).nombre, "noche");
  assert.equal(franjaHoraria(el(4, 59)).nombre, "noche");

  // Las 02:00 del 15 pertenecen a la misma noche que las 23:00 del 14.
  assert.deepEqual(franjaHoraria(el(2, 0)).inicio, el(20, 1, 0, 14));
  assert.deepEqual(franjaHoraria(el(23, 0, 0, 14)).inicio, el(20, 1, 0, 14));
  assert.deepEqual(franjaHoraria(el(2, 0)).fin, new Date(el(5, 0).getTime() - 1));
});

test("varias reglas a la vez: hash inválido + ráfaga → rechazada con ambas anomalías", () => {
  const v = new VentanaDeslizante(3);
  aplicarReglas(txn("ana@correo.com", el(9, 0, 0)), v, 1);
  aplicarReglas(txn("ana@correo.com", el(9, 0, 1)), v, 1);
  const r = aplicarReglas({ ...txn("ana@correo.com", el(9, 0, 2)), value: 1 }, v, 1);
  assert.deepEqual(tipos(r).sort(), ["HASH_INVALIDO", "POSIBLE_FRAUDE"]);
  assert.equal(r.estado, "rechazada");
});

// ── 2. Integración con MongoDB (base de datos de prueba) ─────────

const BD_PRUEBA = "farmaciadoblea_test";
let hayMongo = false;
try {
  await mongoose.connect(MONGO_URI, { dbName: BD_PRUEBA, serverSelectionTimeoutMS: 1500 });
  hayMongo = mongoose.connection.name === BD_PRUEBA; // nunca tocar la base real
} catch {
  hayMongo = false;
}
const conMongo = { skip: hayMongo ? false : "MongoDB no disponible: se omite la integración" };

before(async () => {
  if (hayMongo) await Promise.all([Transaccion.init(), Anomalia.init()]); // índices (idTxn único)
});
beforeEach(async () => {
  if (!hayMongo) return;
  await Promise.all([Transaccion.deleteMany({}), Anomalia.deleteMany({})]);
  reiniciarVentana();
});
after(async () => {
  if (hayMongo) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test("integración: una transacción válida se guarda como procesada, sin anomalías", conMongo, async () => {
  const r = await procesarTransaccion(txn("ana@correo.com", el(9)));
  assert.equal(r.estado, "procesada");
  assert.equal(r.anomalia, null);
  assert.equal((await Transaccion.findOne({ idTxn: r.transaccion.idTxn })).estado, "procesada");
  assert.equal(await Anomalia.countDocuments(), 0);
});

test("integración: hash inválido guarda la anomalía ligada a su transacción", conMongo, async () => {
  const r = await procesarTransaccion({ ...txn("ana@correo.com", el(9)), value: 999 });
  assert.equal(r.estado, "rechazada");
  const guardada = await Anomalia.findOne().lean();
  assert.equal(guardada.tipo, "HASH_INVALIDO");
  assert.equal(guardada.nivel, "critico");
  assert.equal(guardada.estado, "abierta");
  assert.equal(guardada.usuario, "ana@correo.com");
  assert.equal(String(guardada.transaccion_id), String(r.transaccion._id));
});

test("integración: ráfaga del mismo usuario → POSIBLE_FRAUDE; usuarios distintos → nada", conMongo, async () => {
  for (const [user, s] of [["luis@correo.com", 0], ["sara@correo.com", 1], ["pepe@correo.com", 2]]) {
    await procesarTransaccion(txn(user, el(10, 0, s)));
  }
  assert.equal(await Anomalia.countDocuments(), 0);

  const r = [];
  for (const s of [0, 1, 2]) r.push(await procesarTransaccion(txn("ana@correo.com", el(11, 0, s))));
  assert.deepEqual(r.map((x) => x.estado), ["procesada", "procesada", "sospechosa"]);
  assert.equal(r[2].anomalia.tipo, "POSIBLE_FRAUDE");
  assert.equal(await Anomalia.countDocuments({ tipo: "POSIBLE_FRAUDE", usuario: "ana@correo.com" }), 1);
});

test("integración: la 11.ª compra de la mañana supera el límite (10)", conMongo, async () => {
  const r = [];
  for (let i = 0; i < 11; i++) r.push(await procesarTransaccion(txn("ana@correo.com", el(6, i * 20))));
  assert.ok(r.slice(0, 10).every((x) => x.estado === "procesada"));
  assert.equal(r[10].anomalia.tipo, "LIMITE_HORARIO");
  assert.equal(r[10].anomalia.cantidad_transacciones, 11);
  // Otro usuario en la misma franja no se ve afectado.
  assert.equal((await procesarTransaccion(txn("luis@correo.com", el(7)))).estado, "procesada");
});

test("integración: la noche se cuenta a través de la medianoche (máximo 3)", conMongo, async () => {
  const fechas = [el(21, 0, 0, 14), el(23, 30, 0, 14), el(1, 0), el(3, 0)]; // 14 → 15 de enero
  const r = [];
  for (const d of fechas) r.push(await procesarTransaccion(txn("ana@correo.com", d)));
  assert.deepEqual(r.map((x) => x.estado), ["procesada", "procesada", "procesada", "sospechosa"]);
  assert.equal(r[3].anomalia.tipo, "LIMITE_HORARIO");
  // Una noche distinta vuelve a empezar desde cero.
  assert.equal((await procesarTransaccion(txn("ana@correo.com", el(22, 0, 0, 15)))).estado, "procesada");
});

test("integración: idTxn repetido responde 409 y no guarda nada nuevo", conMongo, async () => {
  const t = txn("ana@correo.com", el(9));
  await procesarTransaccion(t);
  await assert.rejects(procesarTransaccion(t), (e) => e.status === 409);
  assert.equal(await Transaccion.countDocuments(), 1);
});
