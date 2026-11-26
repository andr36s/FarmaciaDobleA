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
// 4. Proyecto final (Solorzano): 4 montos atípicos recientes (para los
//    perfiles de Simple Statistics) y 12 registros con errores de digitación
//    insertados directamente, sin pasar por la API (para el módulo de Calidad).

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
const ATIPICAS = 4; // montos de 900.000 a 2.000.000 en los últimos 3 días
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

  // Montos atípicos: el usuario suele pagar hasta 200.000 y de pronto paga ~1,5 M.
  for (let i = 0; i < ATIPICAS; i++) {
    const fecha = new Date(aleatorio(ahora - 3 * MS_DIA, ahora - MS_SEGUNDO));
    lista.push({ ...nuevaTransaccion(faker.helpers.arrayElement(usuarios), fecha), value: aleatorio(9000, 20000) * 100 });
  }

  // idTxn secuencial en orden cronológico, y la firma de cada una.
  lista.sort((a, b) => a.date - b.date);
  return lista.map((t, i) => {
    const txn = { idTxn: i + 1, ...t };
    return { ...txn, hash: generarHash(txn) };
  });
}

/**
 * Registros con errores típicos de digitación o de integración, insertados
 * DIRECTO en Mongo (la API los rechazaría o normalizaría). Los revisa y
 * limpia el módulo de Calidad: correos con mayúsculas y espacios, métodos
 * mal escritos, IP inválida, valor 0 o absurdo y un registro duplicado.
 */
function transaccionesSucias(usuarios, desdeId) {
  const [a, b, c] = usuarios;
  const hace = (horas) => new Date(Date.now() - horas * 60 * 60 * 1000);
  const fechaDuplicada = hace(30);
  const filas = [
    { user: `  ${a.email.toUpperCase()} `, value: 45000, paymentMethod: "nequi", date: hace(50) },
    { user: b.email.replace(/^./, (x) => x.toUpperCase()), value: 18000, paymentMethod: "TARJETA", date: hace(44) },
    { user: c.email, value: 23000, paymentMethod: "debito", date: hace(40) },
    { user: a.email, value: 31000, paymentMethod: "Daviplata ", date: hace(38) },
    { user: b.email, value: 0, paymentMethod: "Efectivo", date: hace(36) },
    { user: c.email, value: 250000000, paymentMethod: "Tarjeta", date: hace(34) },
    { user: a.email, value: 52000, paymentMethod: "Bitcoin", date: hace(33) },
    { user: b.email, value: 27000, paymentMethod: "Nequi", date: hace(32), ip: "999.10.1.300" },
    { user: c.email, value: 64000, paymentMethod: "Efectivo", date: fechaDuplicada },
    { user: c.email, value: 64000, paymentMethod: "Efectivo", date: fechaDuplicada }, // duplicado exacto
    { user: "correo-sin-arroba", value: 15000, paymentMethod: "Efectivo", date: hace(28) },
    { user: `${a.email} `, value: 12000, paymentMethod: "transferencia", date: hace(26) },
  ];
  return filas.map((f, i) => {
    const txn = { idTxn: desdeId + i, ip: a.ip, ...f };
    return { ...txn, hash: generarHash(txn), estado: "procesada" };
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
    // En orden: la ventana depende de la secuencia. Sin IA: el seed termina
    // y cierra la conexión; se clasifican luego desde la página Modelo IA.
    await procesarTransaccion(txn, { clasificar: false });
  }

  const sucias = transaccionesSucias(usuarios, lista.length + 1);
  await Transaccion.collection.insertMany(sucias); // sin validación de Mongoose, a propósito

  // ── Resumen ──
  const [porEstado, porTipo] = await Promise.all([
    Transaccion.aggregate([{ $group: { _id: "$estado", n: { $sum: 1 } } }]),
    Anomalia.aggregate([{ $group: { _id: "$tipo", n: { $sum: 1 } } }]),
  ]);
  const resumen = (grupos) => grupos.map((g) => `${g._id}: ${g.n}`).join(", ") || "ninguna";

  console.log("\n✅ Seed de transacciones completado");
  console.log(`   Usuarios:            ${usuarios.length}`);
  console.log(`   Transacciones:       ${lista.length} (idTxn 1 a ${lista.length}, últimos ${DIAS} días) + ${sucias.length} con errores`);
  console.log(`   Ráfagas sembradas:   ${RAFAGAS} × ${POR_RAFAGA} = ${RAFAGAS * POR_RAFAGA} sospechosas`);
  console.log(`   Montos atípicos:     ${ATIPICAS} (para los perfiles estadísticos)`);
  console.log(`   Con errores:         ${sucias.length} (idTxn ${sucias[0].idTxn} a ${sucias.at(-1).idTxn}, para Calidad)`);
  console.log(`   Por estado:          ${resumen(porEstado)}`);
  console.log(`   Anomalías por tipo:  ${resumen(porTipo)}`);
}

ejecutarSeed()
  .catch((error) => {
    console.error("❌ Error en el seed de transacciones:", error.message);
    process.exitCode = 1;
  })
  .finally(() => desconectarDB());
