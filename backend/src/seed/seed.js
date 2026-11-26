// ── Seed: llena la base de datos con datos de prueba ─────────────
// Uso: npm run seed
// 1. Borra todas las colecciones.
// 2. Inserta los datos fijos (productos, nodos, aristas) y la Config por defecto.
// 3. Genera 200 clientes con faker.
// 4. Genera los pedidos de los últimos 30 días con tendencia creciente
//    (para la regresión lineal) y 15 pedidos pendientes de hoy (para la cola).
// 5. Proyecto final: categorías, stock, canal de los pedidos, usuarios de
//    demo con contraseña (docs/CONTRATOS.md §2), facturas y pagos con hash
//    encadenado, y unos clientes con errores para el módulo de Calidad.

import { fakerES as faker } from "@faker-js/faker";
import bcrypt from "bcryptjs";
import { conectarDB, desconectarDB } from "../config/db.js";
import { CONFIG_POR_DEFECTO, CODIGO_INICIAL_PEDIDO, BCRYPT_COSTO } from "../config/parametros.js";
import { NODOS, ARISTAS, PRODUCTOS } from "./fijos.js";
import Producto from "../models/Producto.js";
import Cliente from "../models/Cliente.js";
import Pedido from "../models/Pedido.js";
import Entrega from "../models/Entrega.js";
import Nodo from "../models/Nodo.js";
import Arista from "../models/Arista.js";
import Config from "../models/Config.js";
import Usuario from "../models/Usuario.js";
import Categoria from "../models/Categoria.js";
import Factura from "../models/Factura.js";
import Pago from "../models/Pago.js";
import Contador from "../models/Contador.js";
import { encadenar, HASH_INICIAL } from "../integridad/cadena.js";
import { calcularTotales, correoInterno } from "../operacion/facturas.js";

const TOTAL_CLIENTES = 200;
const STOCK_MIN = 40;
const STOCK_MAX = 200;
// Canal de los pedidos históricos. Los pendientes de hoy son "domicilio",
// porque van a la cola de despacho (Dijkstra).
const CANALES_HISTORICOS = [
  { value: "domicilio", weight: 5 },
  { value: "tienda", weight: 3 },
  { value: "web", weight: 2 },
  { value: "app", weight: 2 },
  { value: "telefono", weight: 1 },
];

// Usuarios de demo (docs/CONTRATOS.md §2). Solo para desarrollo y sustentación.
const USUARIOS_DEMO = [
  { email: "admin@farmaciadoblea.co", nombre: "Administrador", rol: "admin", password: "Admin123*" },
  { email: "empleado1@farmaciadoblea.co", nombre: "Empleado Uno", rol: "empleado", password: "Empleado123*" },
  { email: "empleado2@farmaciadoblea.co", nombre: "Empleado Dos", rol: "empleado", password: "Empleado123*" },
  ...[1, 2, 3].map((n) => ({
    email: `cliente${n}@farmaciadoblea.co`,
    nombre: `Cliente ${n}`,
    rol: "cliente",
    password: "Cliente123*",
    clienteCodigo: n,
  })),
];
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

  // Canal: los entregados se reparten entre los cuatro; los pendientes van a domicilio.
  for (const p of pedidos) {
    p.canal = p.estado === "pendiente" ? "domicilio" : faker.helpers.weightedArrayElement(CANALES_HISTORICOS);
  }

  // Códigos secuenciales en orden de fechaCreacion: así la lista ordenada
  // por código también está ordenada por fecha (sirve para búsqueda binaria y la cola).
  pedidos.sort((a, b) => a.fechaCreacion - b.fechaCreacion);
  pedidos.forEach((p, idx) => {
    p.codigo = CODIGO_INICIAL_PEDIDO + idx;
  });

  return { pedidos, pedidosPorDia };
}

/** Una Categoria por cada texto distinto de PRODUCTOS[].categoria. */
async function crearCategorias() {
  const nombres = [...new Set(PRODUCTOS.map((p) => p.categoria))].sort();
  const categorias = await Categoria.insertMany(nombres.map((nombre) => ({ nombre })));
  return new Map(categorias.map((c) => [c.nombre, c._id]));
}

/** Usuarios de demo con la contraseña hasheada (bcryptjs, nunca en texto plano). */
async function crearUsuariosDemo() {
  const usuarios = await Promise.all(
    USUARIOS_DEMO.map(async ({ password, ...datos }) => ({
      ...datos,
      passwordHash: await bcrypt.hash(password, BCRYPT_COSTO),
    }))
  );
  return Usuario.insertMany(usuarios);
}

// Facturación de demo. empleado2 descuenta y anula bastante más que
// empleado1: los perfiles de Simple Statistics deben poder detectarlo
// (ANULACIONES_EXCESIVAS). Probabilidades por empleado:
const PERFIL_EMPLEADO = {
  "empleado1@farmaciadoblea.co": { peso: 6, descuento: 0.08, anulacion: 0.02, rango: [5, 10] },
  "empleado2@farmaciadoblea.co": { peso: 4, descuento: 0.25, anulacion: 0.12, rango: [10, 20] },
};
const MOTIVOS_ANULACION = [
  "Error en el valor facturado",
  "El cliente devolvió los productos",
  "Factura duplicada por error",
  "Cambio de datos del cliente",
];
const METODOS_SEED = [
  { value: "Efectivo", weight: 4 },
  { value: "Tarjeta", weight: 3 },
  { value: "Nequi", weight: 2 },
  { value: "Daviplata", weight: 1 },
  { value: "Transferencia", weight: 1 },
];
const SIN_PAGAR = 0.1; // facturas del último día que quedan con saldo

/**
 * Una factura por pedido entregado (en orden de fecha) y un pago por cada
 * factura vigente, con sus dos cadenas de hash (integridad/cadena.js).
 * Los pedidos "web" no tienen empleado. Los pagos del seed no crean
 * transacciones (idTxn null): seedTransacciones.js genera las suyas aparte.
 */
async function generarFacturasYPagos(pedidos, usuarios) {
  const empleados = usuarios.filter((u) => u.rol === "empleado");
  const emailCliente = new Map(usuarios.filter((u) => u.clienteCodigo).map((u) => [u.clienteCodigo, u.email]));
  const pesos = empleados.map((u) => ({ value: u, weight: PERFIL_EMPLEADO[u.email]?.peso ?? 1 }));
  const haceUnDia = Date.now() - 24 * MS_HORA;

  const facturas = [];
  const pagos = [];
  let hashFactura = HASH_INICIAL;
  let hashPago = HASH_INICIAL;

  for (const pedido of pedidos.filter((p) => p.estado === "entregado")) {
    const empleado = pedido.canal === "web" ? null : faker.helpers.weightedArrayElement(pesos);
    const perfil = PERFIL_EMPLEADO[empleado?.email] ?? { descuento: 0.05, anulacion: 0.01, rango: [5, 10] };
    const porcentaje = Math.random() < perfil.descuento ? aleatorio(...perfil.rango) : 0;
    const fecha = new Date(pedido.fechaCreacion.getTime() + aleatorio(1, 20) * 60 * 1000);

    const factura = encadenar(
      "facturas",
      {
        numero: facturas.length + 1,
        pedidoCodigo: pedido.codigo,
        usuarioEmail: emailCliente.get(pedido.clienteCodigo) ?? correoInterno(pedido.clienteCodigo),
        empleadoId: empleado?._id ?? null,
        ...calcularTotales(pedido.total, Math.round((pedido.total * porcentaje) / 100)),
        fecha,
      },
      hashFactura
    );
    hashFactura = factura.hash;

    // La anulación no se firma: se agrega después de encadenar.
    if (empleado && Math.random() < perfil.anulacion) {
      Object.assign(factura, {
        anulada: true,
        motivoAnulacion: faker.helpers.arrayElement(MOTIVOS_ANULACION),
        anuladaPor: empleado._id,
      });
    }
    facturas.push(factura);

    const quedaPendiente = fecha.getTime() > haceUnDia && Math.random() < SIN_PAGAR;
    if (factura.anulada || quedaPendiente) continue;
    const pago = encadenar(
      "pagos",
      {
        numero: pagos.length + 1,
        facturaNumero: factura.numero,
        metodo: faker.helpers.weightedArrayElement(METODOS_SEED),
        valor: factura.total,
        comprobante: "",
        comprobanteSha256: "", // igual al valor por defecto del modelo: lo firmado = lo guardado
        fecha: new Date(fecha.getTime() + aleatorio(0, 10) * 60 * 1000),
        idTxn: null,
      },
      hashPago
    );
    hashPago = pago.hash;
    pagos.push(pago);
  }

  await Factura.insertMany(facturas);
  await Pago.insertMany(pagos);
  // Los consecutivos siguen desde el último número usado.
  await Contador.insertMany([
    { _id: "factura", valor: facturas.length },
    { _id: "pago", valor: pagos.length },
  ]);
  return {
    facturas: facturas.length,
    anuladas: facturas.filter((f) => f.anulada).length,
    pagos: pagos.length,
  };
}

/**
 * Clientes con errores típicos de digitación, para el módulo de Calidad
 * (Solorzano): espacios y mayúsculas sobrantes, teléfonos mal escritos,
 * nombres vacíos, comunas que no existen y duplicados de clientes reales.
 * Se crean después de los pedidos, así que ningún pedido los usa.
 */
function clientesSucios(clientes) {
  const base = clientes.length;
  const [a, b] = clientes;
  const sucios = [
    { nombre: "  maría   fernanda  lópez ", telefono: "3001234567", comuna: "belen" },
    { nombre: "JUAN CAMILO RESTREPO", telefono: "300-555-1212", comuna: "laureles" },
    { nombre: "carlos  ARANGO", telefono: "(310) 444 9988", comuna: "poblado" },
    { nombre: "   ", telefono: "312 000 1111", comuna: "robledo" },
    { nombre: "Luisa Gómez", telefono: "12345", comuna: "america" },
    { nombre: "Pedro Pérez", telefono: "315 222 3333", comuna: "medellin" },
    { nombre: "Ana   Ruiz", telefono: "+57 320 111 2222", comuna: "Laureles " },
    { nombre: a.nombre, telefono: a.telefono, comuna: a.comuna }, // duplicado exacto
    { nombre: ` ${b.nombre.toUpperCase()} `, telefono: b.telefono.replace(/ /g, ""), comuna: b.comuna }, // duplicado sucio
  ];
  return sucios.map((c, i) => ({ codigo: base + i + 1, ...c }));
}

/**
 * Categorías inconsistentes para el módulo de Calidad: nombres mal escritos,
 * una duplicada que ya tiene un producto, otra duplicada vacía y una sin
 * nombre útil. Además un producto con el texto de categoría desactualizado.
 * Se insertan con la colección directa (Categoria.collection): el esquema
 * haría trim al guardar y ocultaría justamente el error que se quiere sembrar.
 */
async function categoriasSucias() {
  const sucias = [
    { nombre: "  vitaminas y   SUPLEMENTOS " }, // mal escrita → se normaliza
    { nombre: "ANTIALERGICOS" }, // = "Antialérgicos" sin tilde → se fusiona
    { nombre: "primeros auxilios " }, // = "Primeros auxilios" → se fusiona
    { nombre: "x" }, // sin nombre útil → revisión manual
  ].map((c) => ({ ...c, descripcion: "", activa: true }));
  const { insertedIds } = await Categoria.collection.insertMany(sucias);

  // Alguien clasificó un antialérgico en la categoría duplicada…
  await Producto.updateOne({ categoria: "Antialérgicos" }, { categoriaId: insertedIds[1], categoria: "ANTIALERGICOS" });
  // …y otro producto quedó con el texto de su categoría mal escrito.
  await Producto.updateOne({ categoria: "Vitaminas" }, { categoria: "vitaminas" });
  return sucias.length;
}

async function ejecutarSeed() {
  await conectarDB();

  console.log("🧹 Borrando colecciones...");
  await Promise.all(
    [Producto, Cliente, Pedido, Entrega, Nodo, Arista, Config, Usuario, Categoria, Factura, Pago, Contador].map(
      (m) => m.deleteMany({})
    )
  );

  console.log("📦 Insertando datos fijos...");
  const categoriaPorNombre = await crearCategorias();
  await Producto.insertMany(
    PRODUCTOS.map((p) => ({
      ...p,
      categoriaId: categoriaPorNombre.get(p.categoria),
      stock: aleatorio(STOCK_MIN, STOCK_MAX),
    }))
  );
  const categoriasConErrores = await categoriasSucias();
  await Nodo.insertMany(NODOS);
  await Arista.insertMany(ARISTAS);
  await Config.create(CONFIG_POR_DEFECTO);

  console.log("👥 Generando clientes y pedidos...");
  const clientes = generarClientes();
  await Cliente.insertMany(clientes);

  const { pedidos: sinFirmar, pedidosPorDia } = generarPedidos(clientes);
  // Cadena de hashes de pedidos, en orden de código (integridad/cadena.js).
  let hashPedido = HASH_INICIAL;
  const pedidos = sinFirmar.map((p) => {
    const firmado = encadenar("pedidos", p, hashPedido);
    hashPedido = firmado.hash;
    return firmado;
  });
  await Pedido.insertMany(pedidos);
  const sucios = clientesSucios(clientes);
  await Cliente.insertMany(sucios);

  console.log("🔐 Creando usuarios de demo...");
  const usuarios = await crearUsuariosDemo();
  console.log("🧾 Generando facturas y pagos encadenados...");
  const { facturas, anuladas, pagos } = await generarFacturasYPagos(pedidos, usuarios);

  const entregados = pedidos.filter((p) => p.estado === "entregado").length;
  const pendientes = pedidos.length - entregados;
  const porRol = (rol) => usuarios.filter((u) => u.rol === rol).length;

  console.log("\n✅ Seed completado");
  console.log("───────────────────────────────────────");
  console.log(`Productos:           ${PRODUCTOS.length}`);
  console.log(`Comunas (nodos):     ${NODOS.length}`);
  console.log(`Vías (aristas):      ${ARISTAS.length}`);
  console.log(`Clientes:            ${clientes.length} + ${sucios.length} con errores (para Calidad)`);
  console.log(`Pedidos totales:     ${pedidos.length}`);
  console.log(`  • Entregados:      ${entregados} (últimos ${DIAS_HISTORICOS} días)`);
  console.log(`  • Pendientes hoy:  ${pendientes} (llenan la cola)`);
  console.log(`Códigos:             ${pedidos[0].codigo} a ${pedidos.at(-1).codigo}`);
  console.log(`Pedidos por día:     ${pedidosPorDia.join(", ")} (hoy incluye los pendientes)`);
  console.log(`Categorías:          ${categoriaPorNombre.size} + ${categoriasConErrores} con errores (para Calidad)`);
  console.log(
    `Usuarios demo:       ${usuarios.length} (${porRol("admin")} admin, ` +
      `${porRol("empleado")} empleados, ${porRol("cliente")} clientes; claves en docs/CONTRATOS.md)`
  );
  console.log(`Facturas / pagos:    ${facturas} (${anuladas} anuladas) / ${pagos}`);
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
