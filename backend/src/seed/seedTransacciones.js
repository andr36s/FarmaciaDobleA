// ── Seed de transacciones (detección de fraude) ──────────────────
// Uso: npm run seed:txn
// 1. Borra SOLO las colecciones de transacciones y anomalías (no toca los
//    pedidos ni el resto de datos de npm run seed).
// 2. Genera 500 transacciones de los últimos 7 días, cada una firmada con su
//    hash correcto: 470 normales y 30 sospechosas (10 ráfagas de 3
//    transacciones del mismo usuario separadas por 1 a 2 segundos).
// 3. Las procesa en orden cronológico con el MISMO servicio que usa la API,
//    así las anomalías salen de las reglas reales (ventana deslizante y
//    límites por franja) y no se inventan a mano.

import { fakerES as faker } from "@faker-js/faker";
import { conectarDB, desconectarDB } from "../config/db.js";
import { VENTANA_SEGUNDOS } from "../config/parametros.js";
import { generarHash } from "../utils/hashTransaccion.js";
import { procesarTransaccion, reiniciarVentana } from "../servicios/transacciones.js";
import Transaccion from "../models/Transaccion.js";
import Anomalia from "../models/Anomalia.js";

const TOTAL_TRANSACCIONES = 500;
const RAFAGAS = 10; // 10 ráfagas × 3 = 30 transacciones sospechosas
const POR_RAFAGA = 3;
const TOTAL_USUARIOS = 25;
const DIAS = 7;
const METODOS_PAGO = ["Tarjeta", "Efectivo", "Nequi", "Daviplata"];
const MS_SEGUNDO = 1000;
const MS_DIA = 24 * 60 * 60 * 1000;

/** Número entero aleatorio entre min y max (ambos incluidos). */
function aleatorio(min, max) {
  return faker.number.int({ min, max });
}

/** Monto entre 5.000 y 200.000 COP, redondeado a centenas como un precio real. */
function montoAleatorio() {
  return aleatorio(50, 2000) * 100;
}

/** Usuarios con email único (el email es la llave de la ventana deslizante). */
function generarUsuarios() {
  const emails = new Set();
  while (emails.size < TOTAL_USUARIOS) {
    const nombre = faker.person.firstName();
    const apellido = faker.person.lastName();
    emails.add(faker.internet.email({ firstName: nombre, lastName: apellido }).toLowerCase());
  }
  // Cada usuario suele pagar desde la misma IP.
  return [...emails].map((email) => ({ email, ip: faker.internet.ipv4() }));
}

/** Transacción sin idTxn ni hash (se asignan después de ordenar por fecha). */
function nuevaTransaccion(usuario, fecha) {
  return {
    user: usuario.email,
    date: fecha,
    value: montoAleatorio(),
    ip: usuario.ip,
    paymentMethod: faker.helpers.arrayElement(METODOS_PAGO),
  };
}

function generarTransacciones(usuarios) {
  const ahora = Date.now();
  const desde = ahora - DIAS * MS_DIA;
  const lista = [];

  // Normales: usuario y momento al azar dentro de los últimos 7 días.
  const normales = TOTAL_TRANSACCIONES - RAFAGAS * POR_RAFAGA;
  for (let i = 0; i < normales; i++) {
    const fecha = new Date(aleatorio(desde, ahora - MS_SEGUNDO));
    lista.push(nuevaTransaccion(faker.helpers.arrayElement(usuarios), fecha));
  }

  // Ráfagas: el mismo usuario paga 3 veces seguidas con 1 a 2 s de separación.
  // El segundo salto se limita para que la ráfaga completa quepa en la
  // ventana (3 s): así la tercera transacción siempre dispara POSIBLE_FRAUDE.
  const ventanaMs = VENTANA_SEGUNDOS * MS_SEGUNDO;
  for (let r = 0; r < RAFAGAS; r++) {
    const usuario = faker.helpers.arrayElement(usuarios);
    let momento = aleatorio(desde, ahora - 10 * MS_SEGUNDO);
    let usado = 0; // ms transcurridos desde la primera transacción de la ráfaga
    for (let k = 0; k < POR_RAFAGA; k++) {
      if (k > 0) {
        const restante = ventanaMs - usado - MS_SEGUNDO * (POR_RAFAGA - 1 - k);
        const salto = aleatorio(MS_SEGUNDO, Math.max(MS_SEGUNDO, Math.min(2 * MS_SEGUNDO, restante)));
        momento += salto;
        usado += salto;
      }
      lista.push(nuevaTransaccion(usuario, new Date(momento)));
    }
  }

  // idTxn secuencial en orden cronológico, y la firma de cada una.
  lista.sort((a, b) => a.date - b.date);
  return lista.map((t, i) => {
    const txn = { idTxn: i + 1, ...t };
    return { ...txn, hash: generarHash(txn) };
  });
}

async function ejecutarSeed() {
  await conectarDB();

  console.log("Borrando transacciones y anomalías anteriores...");
  await Promise.all([Transaccion.deleteMany({}), Anomalia.deleteMany({})]);
  reiniciarVentana();

  const usuarios = generarUsuarios();
  const lista = generarTransacciones(usuarios);

  console.log(`Procesando ${lista.length} transacciones con las reglas de detección...`);
  for (const txn of lista) {
    await procesarTransaccion(txn); // en orden: la ventana depende de la secuencia
  }

  // ── Resumen ──
  const [porEstado, porTipo] = await Promise.all([
    Transaccion.aggregate([{ $group: { _id: "$estado", n: { $sum: 1 } } }]),
    Anomalia.aggregate([{ $group: { _id: "$tipo", n: { $sum: 1 } } }]),
  ]);
  const resumen = (grupos) => grupos.map((g) => `${g._id}: ${g.n}`).join(", ") || "ninguna";

  console.log("\n✅ Seed de transacciones completado");
  console.log(`   Usuarios:            ${usuarios.length}`);
  console.log(`   Transacciones:       ${lista.length} (idTxn 1 a ${lista.length}, últimos ${DIAS} días)`);
  console.log(`   Ráfagas sembradas:   ${RAFAGAS} × ${POR_RAFAGA} = ${RAFAGAS * POR_RAFAGA} sospechosas`);
  console.log(`   Por estado:          ${resumen(porEstado)}`);
  console.log(`   Anomalías por tipo:  ${resumen(porTipo)}`);
}

ejecutarSeed()
  .catch((error) => {
    console.error("❌ Error en el seed de transacciones:", error.message);
    process.exitCode = 1;
  })
  .finally(() => desconectarDB());
