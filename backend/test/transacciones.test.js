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
  validarEntrada,
  LIMITES_HORARIO,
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

test("franjas al segundo: 05:00:01–12:00:00, 12:00:01–20:00:00, 20:00:01–05:00:00", () => {
  const casos = [
    [el(5, 0, 0), "noche"], // 05:00:00 todavía es noche
    [el(5, 0, 1), "manana"],
    [el(12, 0, 0), "manana"],
    [new Date(2026, 0, 15, 12, 0, 0, 999), "manana"], // los milisegundos no cambian la franja
    [el(12, 0, 1), "tarde"],
    [el(20, 0, 0), "tarde"],
    [el(20, 0, 1), "noche"],
    [el(0, 0, 0), "noche"],
  ];
  for (const [fecha, franja] of casos) {
    assert.equal(franjaHoraria(fecha).nombre, franja, fecha.toTimeString().slice(0, 8));
  }

  // Rangos que se cuentan en Mongo (inicio y fin incluidos).
  assert.deepEqual(franjaHoraria(el(9)).inicio, el(5, 0, 1));
  assert.deepEqual(franjaHoraria(el(9)).fin, new Date(2026, 0, 15, 12, 0, 0, 999));
  // Las 02:00 del 15 pertenecen a la misma noche que las 23:00 del 14.
  assert.deepEqual(franjaHoraria(el(2, 0)).inicio, el(20, 0, 1, 14));
  assert.deepEqual(franjaHoraria(el(23, 0, 0, 14)).inicio, el(20, 0, 1, 14));
  assert.deepEqual(franjaHoraria(el(2, 0)).fin, new Date(2026, 0, 15, 5, 0, 0, 999));
});

test("10 / 6 / 3 son NÚMERO DE TRANSACCIONES por franja (configurables)", () => {
  assert.deepEqual(LIMITES_HORARIO, { manana: 10, tarde: 6, noche: 3 });
  assert.equal(franjaHoraria(el(9)).maximo, 10);
  assert.equal(franjaHoraria(el(15)).maximo, 6);
  assert.equal(franjaHoraria(el(22)).maximo, 3);
});

// ── Validación de la entrada ─────────────────────────────────────

/** Transacción como la envía el generador del docente: date en texto, sin ip. */
function delDocente(campos) {
  const t = { idTxn: siguienteId++, value: 50000, paymentMethod: "Tarjeta", ...campos };
  return { ...t, hash: generarHash(t) };
}

test("validarEntrada exige idTxn, user, date, value, paymentMethod y hash (400)", () => {
  const base = delDocente({ user: "aa@aa.com", date: "2026-09-23T10:30:01.120" });
  for (const campo of ["idTxn", "user", "date", "value", "paymentMethod", "hash"]) {
    const { [campo]: _quitado, ...incompleta } = base; // eslint-disable-line no-unused-vars
    assert.throws(() => validarEntrada(incompleta), (e) => e.status === 400, `sin ${campo}`);
  }
  assert.throws(() => validarEntrada({ ...base, hash: "" }), (e) => e.status === 400);
  assert.throws(() => validarEntrada({ ...base, date: "2026-02-30T10:00:00" }), (e) => e.status === 400);
});

test("ip es OPCIONAL y la fecha conserva la hora escrita en el texto", () => {
  const datos = delDocente({ user: "aa@aa.com", date: "2026-09-23T10:30:01.120" });
  const txn = validarEntrada(datos);
  assert.equal(txn.ip, "");
  assert.deepEqual(txn.date, new Date(2026, 8, 23, 10, 30, 1, 120)); // 10:30:01.120 local
  assert.equal(franjaHoraria(txn.date).nombre, "manana");
  // Se firman los campos tal como llegaron: sin ip y con date en texto.
  const { hash: _hash, ...sinHash } = datos; // eslint-disable-line no-unused-vars
  assert.deepEqual(txn.firmados, sinHash);
  assert.equal(aplicarReglas(txn, new VentanaDeslizante(3), 1).estado, "procesada");
});

test("la transacción del docente con su hash literal pasa validación y reglas (Tarjeta y Débito)", () => {
  const base = { idTxn: 10001, user: "aa@aa.com", date: "2026-09-23T10:30:01.120", value: 50000 };
  const recibidas = [
    { ...base, paymentMethod: "Tarjeta", hash: "d94fa63f732e8d6b2dc28d408949d19f13b7568335969879d6bbde3777178756" },
    { ...base, paymentMethod: "Débito", hash: "30198051fbdcb6ceb4a7ce0671fb0a7e211a4133fc1e9aa844cd1f2bc842a2e7" },
  ];
  for (const datos of recibidas) {
    const r = aplicarReglas(validarEntrada(datos), new VentanaDeslizante(3), 1);
    assert.equal(r.estado, "procesada", datos.paymentMethod);
  }
});

test("si la transacción trae ip, la ip también va firmada", () => {
  const conIp = delDocente({ user: "aa@aa.com", date: "2026-09-23T10:30:01.120", ip: "10.0.0.7" });
  assert.equal(aplicarReglas(validarEntrada(conIp), new VentanaDeslizante(3), 1).estado, "procesada");
  const ipCambiada = validarEntrada({ ...conIp, ip: "10.0.0.8" });
  assert.deepEqual(tipos(aplicarReglas(ipCambiada, new VentanaDeslizante(3), 1)), ["HASH_INVALIDO"]);
});

// ── Casos de uso de las diapositivas ─────────────────────────────

/** Valida y aplica las reglas, como procesarTransaccion pero sin Mongo. */
const procesarEnMemoria = (v, datos) => aplicarReglas(validarEntrada(datos), v, 1);
const resultado = (r) => (r.detectadas.some((a) => a.tipo === "POSIBLE_FRAUDE") ? "ANOMALÍA" : "NORMAL");

test("caso 1: b@b.com a las 10:00:01, 10:00:02 y 10:00:03 → ANOMALÍA", () => {
  const v = new VentanaDeslizante(3);
  const r = ["10:00:01", "10:00:02", "10:00:03"].map((h) =>
    procesarEnMemoria(v, delDocente({ user: "b@b.com", date: `2026-09-23T${h}.000` }))
  );
  assert.deepEqual(r.map(resultado), ["NORMAL", "NORMAL", "ANOMALÍA"]);
  assert.equal(r[2].detectadas[0].cantidad_transacciones, 3);
});

test("caso 2: c@c.com a las 10:00:01, 10:00:10 y 10:01:20 → NORMAL", () => {
  const v = new VentanaDeslizante(3);
  const r = ["10:00:01", "10:00:10", "10:01:20"].map((h) =>
    procesarEnMemoria(v, delDocente({ user: "c@c.com", date: `2026-09-23T${h}.000` }))
  );
  assert.deepEqual(r.map(resultado), ["NORMAL", "NORMAL", "NORMAL"]);
  assert.ok(r.every((x) => x.estado === "procesada"));
});

test("caso 3: tres usuarios distintos en 3 segundos no se mezclan → NORMAL", () => {
  const v = new VentanaDeslizante(3);
  const r = [
    ["d@d.com", "10:00:01"],
    ["e@e.com", "10:00:02"],
    ["f@f.com", "10:00:03"],
  ].map(([user, h]) => procesarEnMemoria(v, delDocente({ user, date: `2026-09-23T${h}.000` })));
  assert.deepEqual(r.map(resultado), ["NORMAL", "NORMAL", "NORMAL"]);
  assert.equal(v.contarEnVentana("d@d.com"), 1);
});

test("la ventana usa el date de la transacción, no el orden de llegada", () => {
  const v = new VentanaDeslizante(3);
  // Llegan desordenadas, pero las tres ocurrieron dentro de 3 s.
  const r = ["10:00:03", "10:00:01", "10:00:02"].map((h) =>
    procesarEnMemoria(v, delDocente({ user: "g@g.com", date: `2026-09-23T${h}.000` }))
  );
  assert.equal(resultado(r[2]), "ANOMALÍA");
  // Y si llegan seguidas pero sus fechas están separadas, no es ráfaga.
  const v2 = new VentanaDeslizante(3);
  const r2 = ["10:00:00", "10:05:00", "10:10:00"].map((h) =>
    procesarEnMemoria(v2, delDocente({ user: "h@h.com", date: `2026-09-23T${h}.000` }))
  );
  assert.ok(r2.every((x) => resultado(x) === "NORMAL"));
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
