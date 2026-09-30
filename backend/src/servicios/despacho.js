// ── Despacho de domicilios: integra COLA + PILA + GRAFO/DIJKSTRA ──
//
//   crearPedido ──► COLA (FIFO) ──► atender ──► Dijkstra desde la sede
//                                    │           → ruta, km, gasolina
//                                    │           → Entrega en Mongo
//                                    ▼
//                          PILA de acciones ──► deshacer (la más reciente)
//
// Estado EN MEMORIA (se reconstruye desde Mongo al arrancar con inicializar()):
//   cola         pedidos pendientes en orden de llegada
//   pila         acciones recientes (ATENDER / CANCELAR) para poder deshacer
//   grafo        comunas y vías de Medellín
//   acumulados   km, litros, costo y número de entregas realizadas
//
// NOTA: la pila vive solo en memoria. Si el servidor se reinicia, la cola y
// los acumulados se recuperan desde Mongo, pero el historial de "deshacer"
// se pierde. Es una limitación aceptada del proyecto.

import Cola from "../estructuras/Cola.js";
import Pila from "../estructuras/Pila.js";
import Grafo from "../estructuras/Grafo.js";
import { dijkstra, reconstruirCamino } from "../estructuras/dijkstra.js";
import { calcularCombustible } from "./combustible.js";
import { errorHttp } from "../utils/errorHttp.js";
import { CODIGO_INICIAL_PEDIDO } from "../config/parametros.js";
import Pedido from "../models/Pedido.js";
import Entrega from "../models/Entrega.js";
import Cliente from "../models/Cliente.js";
import Producto from "../models/Producto.js";
import Nodo from "../models/Nodo.js";
import Arista from "../models/Arista.js";
import Config from "../models/Config.js";

let cola = new Cola();
let pila = new Pila();
let grafo = new Grafo();
let nombresComunas = {}; // id de comuna → nombre legible
let acumulados = { km: 0, litros: 0, costo: 0, entregas: 0 };

const redondear2 = (valor) => Math.round(valor * 100) / 100;

// ── Ejecución en serie ───────────────────────────────────────────
// Atender, cancelar, deshacer y crear tienen pasos asíncronos (esperan a
// Mongo). Si llegan dos peticiones a la vez, podrían mezclarse y dejar la
// cola o la pila incoherentes. Se encadenan en una promesa para que cada
// operación empiece solo cuando termine la anterior (como una fila de espera).
let ultimaOperacion = Promise.resolve();
function enSerie(operacion) {
  const resultado = ultimaOperacion.then(operacion);
  ultimaOperacion = resultado.catch(() => {}); // un error no bloquea las siguientes
  return resultado;
}

// ── Utilidades ───────────────────────────────────────────────────

/** Datos del pedido que se guardan en la cola (lo que la pantalla necesita mostrar). */
function aElementoCola(pedido, nombreCliente) {
  return {
    codigo: pedido.codigo,
    clienteCodigo: pedido.clienteCodigo,
    cliente: nombreCliente ?? `Cliente ${pedido.clienteCodigo}`,
    comunaDestino: pedido.comunaDestino,
    comuna: nombresComunas[pedido.comunaDestino] ?? pedido.comunaDestino,
    items: pedido.items.length,
    total: pedido.total,
    fechaCreacion: pedido.fechaCreacion,
  };
}

/** Versión liviana de una acción de la pila para responder al cliente. */
function resumirAccion(accion) {
  return {
    tipo: accion.tipo,
    pedidoCodigo: accion.pedidoCodigo,
    km: accion.km ?? 0,
    fecha: accion.fecha,
  };
}

// ── Inicialización ───────────────────────────────────────────────

/**
 * Construye el grafo desde Mongo, encola los pedidos pendientes en orden de
 * llegada y recalcula los acumulados sumando las Entregas guardadas.
 */
export async function inicializar() {
  cola = new Cola();
  pila = new Pila();
  grafo = new Grafo();
  nombresComunas = {};

  // 1) Grafo: nodos y aristas.
  const [nodos, aristas] = await Promise.all([Nodo.find().lean(), Arista.find().lean()]);
  for (const nodo of nodos) {
    grafo.agregarNodo(nodo.id);
    nombresComunas[nodo.id] = nodo.nombre;
  }
  for (const arista of aristas) {
    grafo.agregarArista(arista.origen, arista.destino, arista.km);
  }

  // 2) Cola: pendientes del más antiguo al más reciente.
  const pendientes = await Pedido.find({ estado: "pendiente" })
    .sort({ fechaCreacion: 1, codigo: 1 })
    .lean();
  const clientes = await Cliente.find(
    { codigo: { $in: pendientes.map((p) => p.clienteCodigo) } },
    { codigo: 1, nombre: 1 }
  ).lean();
  const nombrePorCodigo = Object.fromEntries(clientes.map((c) => [c.codigo, c.nombre]));
  for (const pedido of pendientes) {
    cola.encolar(aElementoCola(pedido, nombrePorCodigo[pedido.clienteCodigo]));
  }

  // 3) Acumulados a partir de las entregas ya registradas.
  const [suma] = await Entrega.aggregate([
    {
      $group: {
        _id: null,
        km: { $sum: "$distanciaTotalKm" },
        litros: { $sum: "$litros" },
        costo: { $sum: "$costoCombustible" },
        entregas: { $sum: 1 },
      },
    },
  ]);
  acumulados = {
    km: redondear2(suma?.km ?? 0),
    litros: redondear2(suma?.litros ?? 0),
    costo: Math.round(suma?.costo ?? 0),
    entregas: suma?.entregas ?? 0,
  };

  return {
    comunas: nodos.length,
    vias: aristas.length,
    enCola: cola.tamano(),
    ...acumulados,
  };
}

// ── Consultas ────────────────────────────────────────────────────

export function obtenerGrafo() {
  return grafo;
}

export function nombreComuna(id) {
  return nombresComunas[id] ?? id;
}

export function estado() {
  return {
    cola: cola.toArray(), // del frente al final
    tamanoCola: cola.tamano(),
    frente: cola.frente(),
    pila: pila.toArray().map(resumirAccion), // de la más reciente a la más antigua
    tamanoPila: pila.tamano(),
    kmAcumulados: acumulados.km,
    litrosTotales: acumulados.litros,
    costoTotal: acumulados.costo,
    entregas: acumulados.entregas,
  };
}

// ── Operaciones ──────────────────────────────────────────────────

/**
 * Crea un pedido nuevo y lo pone al FINAL de la cola.
 * @param {{ clienteCodigo: number, items: { productoCodigo: number, cantidad: number }[] }} datos
 */
export function crearPedido(datos) {
  return enSerie(async () => {
    const clienteCodigo = Number(datos?.clienteCodigo);
    const itemsSolicitados = Array.isArray(datos?.items) ? datos.items : [];

    // Se valida antes de consultar: un código no numérico haría fallar a Mongoose.
    if (!Number.isInteger(clienteCodigo)) throw errorHttp(400, "clienteCodigo debe ser un número entero");
    if (itemsSolicitados.length === 0) throw errorHttp(400, "El pedido debe tener al menos un producto");
    if (itemsSolicitados.some((it) => !Number.isInteger(Number(it?.productoCodigo)))) {
      throw errorHttp(400, "Cada producto debe tener un productoCodigo entero");
    }

    const cliente = await Cliente.findOne({ codigo: clienteCodigo }).lean();
    if (!cliente) throw errorHttp(400, `No existe el cliente con código ${clienteCodigo}`);

    // Se toman nombre y precio del catálogo, no de lo que envía el cliente.
    const codigos = itemsSolicitados.map((it) => Number(it.productoCodigo));
    const productos = await Producto.find({ codigo: { $in: codigos } }).lean();
    const productoPorCodigo = Object.fromEntries(productos.map((p) => [p.codigo, p]));

    const items = itemsSolicitados.map((it) => {
      const producto = productoPorCodigo[Number(it.productoCodigo)];
      const cantidad = Number(it.cantidad);
      if (!producto) throw errorHttp(400, `No existe el producto con código ${it.productoCodigo}`);
      if (!Number.isInteger(cantidad) || cantidad < 1) {
        throw errorHttp(400, `Cantidad inválida para "${producto.nombre}": debe ser un entero mayor que 0`);
      }
      return {
        productoCodigo: producto.codigo,
        nombre: producto.nombre,
        cantidad,
        precioUnitario: producto.precio,
      };
    });
    const total = items.reduce((suma, it) => suma + it.cantidad * it.precioUnitario, 0);

    // Código secuencial: el mayor existente + 1.
    const ultimo = await Pedido.findOne({}, { codigo: 1 }).sort({ codigo: -1 }).lean();
    const codigo = ultimo ? ultimo.codigo + 1 : CODIGO_INICIAL_PEDIDO;

    const pedido = await Pedido.create({
      codigo,
      clienteCodigo: cliente.codigo,
      comunaDestino: cliente.comuna,
      items,
      total,
      estado: "pendiente",
      fechaCreacion: new Date(),
    });

    cola.encolar(aElementoCola(pedido, cliente.nombre));
    return { pedido: pedido.toObject(), posicionEnCola: cola.tamano() };
  });
}

/**
 * Atiende el pedido del FRENTE de la cola:
 * desencolar → Dijkstra desde la sede → camino y km de ida → ida y vuelta
 * → gasolina → guardar Entrega → pedido 'entregado' → sumar km → apilar acción.
 */
export function atender() {
  return enSerie(async () => {
    if (cola.estaVacia()) throw errorHttp(400, "La cola está vacía");

    const config = await Config.obtener();
    const pedido = cola.desencolar();

    try {
      const { distancias, previos, operaciones } = dijkstra(grafo, config.sede);
      const distanciaIdaKm = distancias[pedido.comunaDestino];
      if (distanciaIdaKm === undefined || distanciaIdaKm === Infinity) {
        throw errorHttp(422, `No hay ruta desde la sede hasta "${pedido.comunaDestino}"`);
      }

      const ruta = reconstruirCamino(previos, pedido.comunaDestino);
      const distanciaTotalKm = redondear2(2 * distanciaIdaKm); // ida y vuelta
      const { litros, costo } = calcularCombustible(
        distanciaTotalKm,
        config.rendimientoKmL,
        config.precioLitroCOP
      );

      const entrega = await Entrega.create({
        pedidoCodigo: pedido.codigo,
        ruta,
        distanciaIdaKm,
        distanciaTotalKm,
        litros,
        costoCombustible: costo,
        fecha: new Date(),
      });
      try {
        await Pedido.updateOne({ codigo: pedido.codigo }, { estado: "entregado" });
      } catch (error) {
        await Entrega.deleteOne({ _id: entrega._id }); // no dejar una entrega huérfana
        throw error;
      }

      acumulados.km = redondear2(acumulados.km + distanciaTotalKm);
      acumulados.litros = redondear2(acumulados.litros + litros);
      acumulados.costo += costo;
      acumulados.entregas++;

      pila.push({
        tipo: "ATENDER",
        pedidoCodigo: pedido.codigo,
        entregaId: entrega._id,
        km: distanciaTotalKm,
        litros,
        costo,
        pedido, // copia para devolverlo a la cola si se deshace
        fecha: new Date(),
      });

      return {
        pedido,
        sede: config.sede,
        ruta,
        rutaNombres: ruta.map(nombreComuna),
        distanciaIdaKm,
        distanciaTotalKm,
        litros,
        costoCombustible: costo,
        operacionesDijkstra: operaciones,
        entregaId: entrega._id,
        kmAcumulados: acumulados.km,
        enCola: cola.tamano(),
      };
    } catch (error) {
      // Si algo falla, el pedido recupera su lugar al frente de la cola.
      cola.devolverAlFrente(pedido);
      throw error;
    }
  });
}

/** Cancela el pedido del FRENTE de la cola y apila la acción. */
export function cancelar() {
  return enSerie(async () => {
    if (cola.estaVacia()) throw errorHttp(400, "La cola está vacía");

    const pedido = cola.desencolar();
    try {
      await Pedido.updateOne({ codigo: pedido.codigo }, { estado: "cancelado" });
    } catch (error) {
      cola.devolverAlFrente(pedido);
      throw error;
    }

    pila.push({ tipo: "CANCELAR", pedidoCodigo: pedido.codigo, pedido, fecha: new Date() });
    return { pedido, enCola: cola.tamano() };
  });
}

/**
 * Deshace la acción MÁS RECIENTE (tope de la pila):
 *   ATENDER  → borra la Entrega, pedido vuelve a 'pendiente', resta km/litros/costo
 *              y el pedido vuelve al FRENTE de la cola.
 *   CANCELAR → pedido vuelve a 'pendiente' y al FRENTE de la cola.
 */
export function deshacer() {
  return enSerie(async () => {
    if (pila.estaVacia()) throw errorHttp(400, "No hay acciones para deshacer");

    const accion = pila.pop();
    try {
      if (accion.tipo === "ATENDER") {
        await Entrega.deleteOne({ _id: accion.entregaId });
        await Pedido.updateOne({ codigo: accion.pedidoCodigo }, { estado: "pendiente" });
        acumulados.km = Math.max(0, redondear2(acumulados.km - accion.km));
        acumulados.litros = Math.max(0, redondear2(acumulados.litros - accion.litros));
        acumulados.costo = Math.max(0, acumulados.costo - accion.costo);
        acumulados.entregas = Math.max(0, acumulados.entregas - 1);
      } else {
        await Pedido.updateOne({ codigo: accion.pedidoCodigo }, { estado: "pendiente" });
      }
    } catch (error) {
      pila.push(accion); // la acción sigue disponible para deshacer
      throw error;
    }

    cola.devolverAlFrente(accion.pedido);
    return {
      deshecho: resumirAccion(accion),
      frente: cola.frente(),
      enCola: cola.tamano(),
      kmAcumulados: acumulados.km,
    };
  });
}
