// ── Facturas ─────────────────────────────────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §4.
//   subtotal  = total del pedido
//   iva       = IVA × (subtotal − descuento)      (19 % por defecto)
//   total     = subtotal − descuento + iva
// Número consecutivo atómico (Contador "factura") y hash encadenado
// (integridad/cadena.js). Se emiten EN SERIE: si dos facturas se crearan a la
// vez, ambas tomarían el mismo hashAnterior y la cadena se bifurcaría.

import Factura from "../models/Factura.js";
import Pago from "../models/Pago.js";
import Pedido from "../models/Pedido.js";
import Usuario from "../models/Usuario.js";
import Contador from "../models/Contador.js";
import { IVA } from "../config/parametros.js";
import { errorHttp } from "../utils/errorHttp.js";
import { encadenar, HASH_INICIAL } from "../integridad/cadena.js";

const LIMITE_MAXIMO = 500;
export const MOTIVO_MINIMO = 5;

let ultimaOperacion = Promise.resolve();
function enSerie(operacion) {
  const resultado = ultimaOperacion.then(operacion);
  ultimaOperacion = resultado.catch(() => {});
  return resultado;
}

/**
 * Correo al que se factura un cliente: el de su usuario si tiene cuenta; si
 * no (compró en tienda o por teléfono), uno interno fijo por código.
 */
export async function emailDeCliente(clienteCodigo) {
  const usuario = await Usuario.findOne({ clienteCodigo, rol: "cliente" }, { email: 1 }).lean();
  return usuario?.email ?? correoInterno(clienteCodigo);
}
export const correoInterno = (clienteCodigo) => `cliente${clienteCodigo}@clientes.farmaciadoblea.co`;

/** Valores de la factura a partir del subtotal y el descuento (pesos enteros). */
export function calcularTotales(subtotal, descuento = 0, iva = IVA) {
  const base = subtotal - descuento;
  const impuesto = Math.round(base * iva);
  return { subtotal, descuento, iva: impuesto, total: base + impuesto };
}

/** Suma de lo pagado por cada factura: Map numero → valor. */
async function pagadoPorFactura(numeros) {
  const grupos = await Pago.aggregate([
    { $match: { facturaNumero: { $in: numeros } } },
    { $group: { _id: "$facturaNumero", pagado: { $sum: "$valor" } } },
  ]);
  return new Map(grupos.map((g) => [g._id, g.pagado]));
}

function conSaldo(factura, pagado = 0) {
  return { ...factura, pagado, saldo: factura.anulada ? 0 : Math.max(0, factura.total - pagado) };
}

/** POST /facturas (personal): { pedidoCodigo, descuento? } */
export function crearFactura({ pedidoCodigo, descuento = 0 } = {}, usuario) {
  return enSerie(async () => {
    const codigo = Number(pedidoCodigo);
    if (!Number.isInteger(codigo)) throw errorHttp(400, "pedidoCodigo debe ser un número entero");
    const pedido = await Pedido.findOne({ codigo }).lean();
    if (!pedido) throw errorHttp(404, `No existe el pedido ${codigo}`);
    if (pedido.estado === "cancelado") throw errorHttp(409, "No se factura un pedido cancelado");
    if (await Factura.exists({ pedidoCodigo: codigo, anulada: false })) {
      throw errorHttp(409, `El pedido ${codigo} ya tiene una factura vigente`);
    }

    const desc = Number(descuento);
    if (!Number.isInteger(desc) || desc < 0 || desc > pedido.total) {
      throw errorHttp(400, `El descuento debe ser un entero entre 0 y ${pedido.total}`);
    }

    const ultima = await Factura.findOne({}, { hash: 1 }).sort({ numero: -1 }).lean();
    const datos = encadenar(
      "facturas",
      {
        numero: await Contador.siguiente("factura"),
        pedidoCodigo: codigo,
        usuarioEmail: await emailDeCliente(pedido.clienteCodigo),
        empleadoId: usuario?.id ?? null,
        ...calcularTotales(pedido.total, desc),
        fecha: new Date(),
      },
      ultima?.hash ?? HASH_INICIAL
    );
    return conSaldo((await Factura.create(datos)).toObject());
  });
}

/** GET /facturas: el cliente solo ve las suyas. */
export async function listarFacturas({ anulada, pedidoCodigo, usuarioEmail, limite = 50 } = {}, usuario) {
  const max = Number(limite);
  if (!Number.isInteger(max) || max < 1 || max > LIMITE_MAXIMO) {
    throw errorHttp(400, `El límite debe ser un entero entre 1 y ${LIMITE_MAXIMO}`);
  }
  const filtro = {};
  if (anulada === "true" || anulada === "false") filtro.anulada = anulada === "true";
  if (pedidoCodigo) filtro.pedidoCodigo = Number(pedidoCodigo);
  if (usuario.rol === "cliente") filtro.usuarioEmail = usuario.email;
  else if (usuarioEmail) filtro.usuarioEmail = String(usuarioEmail).toLowerCase();

  const [total, facturas] = await Promise.all([
    Factura.countDocuments(filtro),
    Factura.find(filtro).sort({ numero: -1 }).limit(max).populate("empleadoId", "nombre email").lean(),
  ]);
  const pagado = await pagadoPorFactura(facturas.map((f) => f.numero));
  return { total, facturas: facturas.map((f) => conSaldo(f, pagado.get(f.numero))) };
}

/** Factura con sus pagos; el cliente solo puede ver las suyas (404 si no). */
export async function obtenerFactura(numero, usuario) {
  const factura = await Factura.findOne({ numero: Number(numero) }).populate("empleadoId", "nombre email").lean();
  if (!factura || (usuario.rol === "cliente" && factura.usuarioEmail !== usuario.email)) {
    throw errorHttp(404, `No existe la factura ${numero}`);
  }
  const pagos = await Pago.find({ facturaNumero: factura.numero }).sort({ numero: 1 }).lean();
  const pagado = pagos.reduce((s, p) => s + p.valor, 0);
  return { ...conSaldo(factura, pagado), pagos };
}

/**
 * PATCH /facturas/:numero/anular { motivo }
 *   admin    → cualquiera
 *   empleado → solo las que él emitió
 * La anulación no toca los campos firmados: la cadena sigue válida.
 */
export async function anularFactura(numero, { motivo } = {}, usuario) {
  const texto = String(motivo ?? "").trim();
  if (texto.length < MOTIVO_MINIMO) throw errorHttp(400, `El motivo debe tener al menos ${MOTIVO_MINIMO} caracteres`);

  const factura = await Factura.findOne({ numero: Number(numero) });
  if (!factura) throw errorHttp(404, `No existe la factura ${numero}`);
  if (usuario.rol === "empleado" && String(factura.empleadoId) !== usuario.id) {
    throw errorHttp(403, "Solo puedes anular las facturas que tú emitiste");
  }
  if (factura.anulada) throw errorHttp(409, `La factura ${numero} ya está anulada`);

  factura.anulada = true;
  factura.motivoAnulacion = texto;
  factura.anuladaPor = usuario.id;
  await factura.save();
  return conSaldo(factura.toObject());
}
