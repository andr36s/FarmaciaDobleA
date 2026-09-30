// ── Seed: llena la base de datos con datos de prueba ─────────────
// Uso: npm run seed
// 1. Borra todas las colecciones.
// 2. Inserta los datos fijos (productos, nodos, aristas) y la Config por defecto.
// 3. Genera 200 clientes con faker.
// 4. Genera los pedidos de los últimos 30 días con tendencia creciente
//    (para la regresión lineal) y 15 pedidos pendientes de hoy (para la cola).

import { fakerES as faker } from "@faker-js/faker";
import { conectarDB, desconectarDB } from "../config/db.js";
import { CONFIG_POR_DEFECTO, CODIGO_INICIAL_PEDIDO } from "../config/parametros.js";
import { NODOS, ARISTAS, PRODUCTOS } from "./fijos.js";
import Producto from "../models/Producto.js";
import Cliente from "../models/Cliente.js";
import Pedido from "../models/Pedido.js";
import Entrega from "../models/Entrega.js";
import Nodo from "../models/Nodo.js";
import Arista from "../models/Arista.js";
import Config from "../models/Config.js";

const TOTAL_CLIENTES = 200;
const DIAS_HISTORICOS = 30;
const PEDIDOS_PENDIENTES = 15;
const MS_HORA = 60 * 60 * 1000;

/** Número entero aleatorio entre min y max (ambos incluidos). */
function aleatorio(min, max) {
  return faker.number.int({ min, max });
}

/** Fecha aleatoria entre dos instantes (en milisegundos). */
function fechaEntre(desdeMs, hastaMs) {
  return new Date(aleatorio(desdeMs, Math.max(desdeMs, hastaMs - 1)));
}

/** Crea los clientes, cada uno en una comuna aleatoria distinta de la sede. */
function generarClientes() {
  const comunasCliente = NODOS.map((n) => n.id).filter(
    (id) => id !== CONFIG_POR_DEFECTO.sede
  );

  return Array.from({ length: TOTAL_CLIENTES }, (_, i) => ({
    codigo: i + 1,
    nombre: faker.person.fullName(),
    // Celular colombiano: 10 dígitos que empiezan por 3.
    telefono: `3${faker.string.numeric(2)} ${faker.string.numeric(3)} ${faker.string.numeric(4)}`,
    comuna: faker.helpers.arrayElement(comunasCliente),
  }));
}

/** Arma un pedido (sin código todavía) para un cliente aleatorio. */
function generarPedido(clientes, estado, fechaCreacion) {
  const cliente = faker.helpers.arrayElement(clientes);
  // 1 a 5 productos distintos, cada uno con cantidad de 1 a 4.
  const productos = faker.helpers.arrayElements(PRODUCTOS, aleatorio(1, 5));
  const items = productos.map((p) => ({
    productoCodigo: p.codigo,
    nombre: p.nombre,
    cantidad: aleatorio(1, 4),
    precioUnitario: p.precio,
  }));
  const total = items.reduce((suma, it) => suma + it.cantidad * it.precioUnitario, 0);

  return {
    clienteCodigo: cliente.codigo,
    comunaDestino: cliente.comuna,
    items,
    total,
    estado,
    fechaCreacion,
  };
}

/**
 * Genera los pedidos históricos y los pendientes de hoy.
 * Día i (i = 0 → hace 29 días, i = 29 → hoy), mismo índice x que usa la regresión.
 * Pedidos del día i ≈ 30 + 1.2·i + ruido(-5..5) → tendencia creciente.
 */
function generarPedidos(clientes) {
  const ahora = Date.now();
  const inicioHoy = new Date();
  inicioHoy.setHours(0, 0, 0, 0);

  // Ventana de hoy: desde las 7:00 hasta ahora (o desde las 0:00 si aún
  // no son las 7). El 70 % inicial es para los entregados y el 30 % final
  // para los pendientes, así los pendientes son los más recientes.
  const aperturaHoy = Math.min(inicioHoy.getTime() + 7 * MS_HORA, ahora - 1);
  const corteHoy = aperturaHoy + (ahora - aperturaHoy) * 0.7;

  const pedidos = [];
  const pedidosPorDia = [];

  for (let i = 0; i < DIAS_HISTORICOS; i++) {
    const esHoy = i === DIAS_HISTORICOS - 1;
    const ruido = aleatorio(-5, 5);
    const cantidad = Math.max(1, Math.round(30 + 1.2 * i + ruido));
    pedidosPorDia.push(cantidad);

    // Hoy la cantidad de la tendencia INCLUYE los pendientes: se generan
    // (cantidad − pendientes) entregados. Si no, el día de hoy quedaría con
    // 15 pedidos de más y sería un punto atípico para la regresión.
    const entregados = esHoy ? Math.max(0, cantidad - PEDIDOS_PENDIENTES) : cantidad;

    const dia = new Date(inicioHoy);
    dia.setDate(dia.getDate() - (DIAS_HISTORICOS - 1 - i));
    // Horario de atención: 7:00 a 21:00 (hoy, sólo hasta el corte).
    const desde = dia.getTime() + 7 * MS_HORA;
    const hasta = esHoy ? corteHoy : dia.getTime() + 21 * MS_HORA;
    const desdeReal = Math.min(desde, hasta);

    for (let k = 0; k < entregados; k++) {
      pedidos.push(generarPedido(clientes, "entregado", fechaEntre(desdeReal, hasta)));
    }
  }

  for (let k = 0; k < PEDIDOS_PENDIENTES; k++) {
    pedidos.push(generarPedido(clientes, "pendiente", fechaEntre(corteHoy, ahora)));
  }

  // Códigos secuenciales en orden de fechaCreacion: así la lista ordenada
  // por código también está ordenada por fecha (sirve para búsqueda binaria y la cola).
  pedidos.sort((a, b) => a.fechaCreacion - b.fechaCreacion);
  pedidos.forEach((p, idx) => {
    p.codigo = CODIGO_INICIAL_PEDIDO + idx;
  });

  return { pedidos, pedidosPorDia };
}

async function ejecutarSeed() {
  await conectarDB();

  console.log("🧹 Borrando colecciones...");
  await Promise.all(
    [Producto, Cliente, Pedido, Entrega, Nodo, Arista, Config].map((m) => m.deleteMany({}))
  );

  console.log("📦 Insertando datos fijos...");
  await Producto.insertMany(PRODUCTOS);
  await Nodo.insertMany(NODOS);
  await Arista.insertMany(ARISTAS);
  await Config.create(CONFIG_POR_DEFECTO);

  console.log("👥 Generando clientes y pedidos...");
  const clientes = generarClientes();
  await Cliente.insertMany(clientes);

  const { pedidos, pedidosPorDia } = generarPedidos(clientes);
  await Pedido.insertMany(pedidos);

  const entregados = pedidos.filter((p) => p.estado === "entregado").length;
  const pendientes = pedidos.length - entregados;

  console.log("\n✅ Seed completado");
  console.log("───────────────────────────────────────");
  console.log(`Productos:           ${PRODUCTOS.length}`);
  console.log(`Comunas (nodos):     ${NODOS.length}`);
  console.log(`Vías (aristas):      ${ARISTAS.length}`);
  console.log(`Clientes:            ${clientes.length}`);
  console.log(`Pedidos totales:     ${pedidos.length}`);
  console.log(`  • Entregados:      ${entregados} (últimos ${DIAS_HISTORICOS} días)`);
  console.log(`  • Pendientes hoy:  ${pendientes} (llenan la cola)`);
  console.log(`Códigos:             ${pedidos[0].codigo} a ${pedidos.at(-1).codigo}`);
  console.log(`Pedidos por día:     ${pedidosPorDia.join(", ")} (hoy incluye los pendientes)`);
  console.log(
    `Config:              sede=${CONFIG_POR_DEFECTO.sede}, ` +
      `${CONFIG_POR_DEFECTO.rendimientoKmL} km/L, $${CONFIG_POR_DEFECTO.precioLitroCOP}/L`
  );
  console.log("───────────────────────────────────────");
}

ejecutarSeed()
  .catch((error) => {
    console.error("❌ Error ejecutando el seed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => desconectarDB());
