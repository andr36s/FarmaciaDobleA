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
import { CODIGO_INICIAL_PEDIDO, CANALES } from "../config/parametros.js";
import { descontarStock, reponerStock } from "../operacion/inventario.js";
import { encadenar, HASH_INICIAL } from "../integridad/cadena.js";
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

// Canales que se despachan en moto (entran a la cola). Una venta de "tienda"
// se entrega en el mostrador: queda 'entregado' y no pasa por Dijkstra.
const CANALES_CON_ENVIO = ["domicilio", "web", "app", "telefono"];

/** Canal del pedido según quién lo crea (docs/CONTRATOS.md §3). */
function canalDelPedido(canalPedido, usuario) {
  if (!usuario) return canalPedido ?? "domicilio"; // seed y pruebas sin sesión
  // El cliente compra por la web o por la app móvil (que envía canal: "app").
  if (usuario.rol === "cliente") return canalPedido === "app" ? "app" : "web";
  const canal = canalPedido ?? "domicilio";
  if (!CANALES.includes(canal)) throw errorHttp(400, `Canal inválido. Use uno de: ${CANALES.join(", ")}`);
  return canal;
}

/**
 * Crea un pedido nuevo, descuenta el stock y, si tiene envío, lo pone al
 * FINAL de la cola.
 *   cliente  → clienteCodigo = el suyo, canal "web" (o "app" si viene de la app móvil)
 *   personal → cualquier cliente y canal; queda registrado como empleadoId
 * @param {{ clienteCodigo: number, canal?: string, items: { productoCodigo: number, cantidad: number }[] }} datos
 * @param {{ id: string, rol: string, clienteCodigo: number|null }} [usuario] quien lo crea
 */
export function crearPedido(datos, usuario) {
  return enSerie(async () => {
    if (usuario?.rol === "cliente" && !usuario.clienteCodigo) {
      throw errorHttp(400, "Tu usuario no tiene un cliente asociado; pide a la farmacia que lo configure");
    }
    const clienteCodigo = Number(usuario?.rol === "cliente" ? usuario.clienteCodigo : datos?.clienteCodigo);
    const canal = canalDelPedido(datos?.canal, usuario);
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

    // Código secuencial: el mayor existente + 1. Su hash es el eslabón anterior de la cadena.
    const ultimo = await Pedido.findOne({}, { codigo: 1, hash: 1 }).sort({ codigo: -1 }).lean();
    const codigo = ultimo ? ultimo.codigo + 1 : CODIGO_INICIAL_PEDIDO;

    // Inventario: todo o nada (409 si algún producto no alcanza).
    await descontarStock(items);

    const conEnvio = CANALES_CON_ENVIO.includes(canal);
    let pedido;
    try {
      // Se encadena al pedido anterior (hash encadenado, integridad/cadena.js).
      // enSerie garantiza que dos pedidos simultáneos no usen el mismo anterior.
      pedido = await Pedido.create(
        encadenar(
          "pedidos",
          {
            codigo,
            clienteCodigo: cliente.codigo,
            comunaDestino: cliente.comuna,
            items,
            total,
            estado: conEnvio ? "pendiente" : "entregado",
            fechaCreacion: new Date(),
            canal,
            empleadoId: usuario && usuario.rol !== "cliente" ? usuario.id : null,
            creadoPor: usuario?.id ?? null,
          },
          ultimo?.hash || HASH_INICIAL
        )
      );
    } catch (error) {
      await reponerStock(items); // el pedido no se guardó: el stock vuelve
      throw error;
    }

    if (!conEnvio) return { pedido: pedido.toObject(), posicionEnCola: null };
    cola.encolar(aElementoCola(pedido, cliente.nombre));
    return { pedido: pedido.toObject(), posicionEnCola: cola.tamano() };
  });
}

/**
 * Cancela un pedido PENDIENTE que puede estar en cualquier lugar de la cola
 * (lo usa el cliente o el personal desde "Pedidos", no el botón de Despacho).
 * Sacarlo de la mitad de la cola rompe el FIFO a propósito: se reconstruye la
 * cola sin ese elemento, O(n). No se apila: no se deshace desde Despacho.
 */
export function cancelarPedido(codigo, usuario) {
  return enSerie(async () => {
    const pedido = await Pedido.findOne({ codigo: Number(codigo) }).lean();
    if (!pedido) throw errorHttp(404, `No existe el pedido ${codigo}`);
    if (usuario?.rol === "cliente" && pedido.clienteCodigo !== usuario.clienteCodigo) {
      throw errorHttp(404, `No existe el pedido ${codigo}`); // no se revela que es de otro
    }
    if (pedido.estado !== "pendiente") throw errorHttp(409, "Solo se puede cancelar un pedido pendiente");

    await Pedido.updateOne({ codigo: pedido.codigo }, { estado: "cancelado" });
    await reponerStock(pedido.items);

    const restantes = cola.toArray().filter((p) => p.codigo !== pedido.codigo);
    cola = new Cola();
    for (const p of restantes) cola.encolar(p);
    return { pedido: { ...pedido, estado: "cancelado" }, enCola: cola.tamano() };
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
      const { items } = await Pedido.findOneAndUpdate({ codigo: pedido.codigo }, { estado: "cancelado" }).lean();
      await reponerStock(items); // lo cancelado vuelve al inventario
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
        // Deshacer una cancelación vuelve a tomar el stock (409 si ya no alcanza).
        const { items } = await Pedido.findOne({ codigo: accion.pedidoCodigo }, { items: 1 }).lean();
        await descontarStock(items);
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
