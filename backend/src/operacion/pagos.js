// ── Pagos y comprobantes ─────────────────────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §4.
//
//   POST /pagos ─► valida factura y saldo
//               ─► crea una Transaccion FIRMADA (HMAC) y la procesa con las
//                  mismas reglas de fraude de la Actividad 3 (y la IA)
//               ─► guarda el Pago con su consecutivo y su hash encadenado
//
// Así cada pago real de la farmacia pasa por la detección de fraude: si un
// cliente paga 3 veces en 3 segundos, sale POSIBLE_FRAUDE como cualquier otra.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Pago, { METODOS_PAGO } from "../models/Pago.js";
import Factura from "../models/Factura.js";
import Contador from "../models/Contador.js";
import { errorHttp } from "../utils/errorHttp.js";
import { encadenar, HASH_INICIAL } from "../integridad/cadena.js";
import { sha256Archivo } from "../integridad/comprobantes.js";
import { firmarTransaccion, procesarTransaccion } from "../servicios/transacciones.js";

const carpeta = path.dirname(fileURLToPath(import.meta.url));
export const CARPETA_COMPROBANTES = path.resolve(carpeta, "../../uploads/comprobantes");
const LIMITE_MAXIMO = 500;

let ultimaOperacion = Promise.resolve();
function enSerie(operacion) {
  const resultado = ultimaOperacion.then(operacion);
  ultimaOperacion = resultado.catch(() => {});
  return resultado;
}

/** Firma y procesa la transacción del pago; reintenta si otro tomó el idTxn. */
async function registrarTransaccion(datos, ip) {
  for (let intento = 1; ; intento++) {
    try {
      return await procesarTransaccion(await firmarTransaccion(datos, ip));
    } catch (error) {
      if (error.status !== 409 || intento >= 3) throw error;
    }
  }
}

/**
 * Registra un pago. cliente: solo facturas suyas. personal: cualquiera.
 * @param {{ facturaNumero, metodo, valor? }} datos  valor por defecto = saldo
 * @param {string} comprobante nombre del archivo ya guardado ("" si no hay)
 */
export function registrarPago({ facturaNumero, metodo, valor } = {}, comprobante, usuario, ip = "") {
  return enSerie(async () => {
    const factura = await Factura.findOne({ numero: Number(facturaNumero) }).lean();
    if (!factura || (usuario.rol === "cliente" && factura.usuarioEmail !== usuario.email)) {
      throw errorHttp(404, `No existe la factura ${facturaNumero}`);
    }
    if (factura.anulada) throw errorHttp(409, "La factura está anulada: no se puede pagar");
    if (!METODOS_PAGO.includes(metodo)) {
      throw errorHttp(400, `Método inválido. Use uno de: ${METODOS_PAGO.join(", ")}`);
    }

    const [{ pagado = 0 } = {}] = await Pago.aggregate([
      { $match: { facturaNumero: factura.numero } },
      { $group: { _id: null, pagado: { $sum: "$valor" } } },
    ]);
    const saldo = factura.total - pagado;
    if (saldo <= 0) throw errorHttp(409, "La factura ya está pagada");
    const monto = valor === undefined || valor === "" ? saldo : Number(valor);
    if (!Number.isInteger(monto) || monto < 1 || monto > saldo) {
      throw errorHttp(400, `El valor debe ser un entero entre 1 y el saldo (${saldo})`);
    }

    // 1) La transacción firmada entra al flujo de fraude.
    const resultado = await registrarTransaccion(
      { user: factura.usuarioEmail, value: monto, paymentMethod: metodo },
      ip
    );

    // 2) Huella SHA-256 del archivo del comprobante (integridad/comprobantes.js).
    const comprobanteSha256 = comprobante
      ? (await sha256Archivo(path.join(CARPETA_COMPROBANTES, path.basename(comprobante)))) ?? ""
      : "";

    // 3) El pago, encadenado al anterior (la huella también queda firmada).
    const ultimo = await Pago.findOne({}, { hash: 1 }).sort({ numero: -1 }).lean();
    const pago = await Pago.create(
      encadenar(
        "pagos",
        {
          numero: await Contador.siguiente("pago"),
          facturaNumero: factura.numero,
          metodo,
          valor: monto,
          comprobante: comprobante ?? "",
          comprobanteSha256,
          fecha: new Date(),
          idTxn: resultado.transaccion.idTxn,
        },
        ultimo?.hash ?? HASH_INICIAL
      )
    );

    return {
      pago: pago.toObject(),
      saldoPendiente: saldo - monto,
      transaccion: { idTxn: resultado.transaccion.idTxn, estado: resultado.estado },
      anomalias: resultado.anomalias.map((a) => a.tipo),
    };
  });
}

/** GET /pagos: el cliente solo ve los de sus facturas. */
export async function listarPagos({ facturaNumero, limite = 50 } = {}, usuario) {
  const max = Number(limite);
  if (!Number.isInteger(max) || max < 1 || max > LIMITE_MAXIMO) {
    throw errorHttp(400, `El límite debe ser un entero entre 1 y ${LIMITE_MAXIMO}`);
  }
  const filtro = {};
  if (facturaNumero) filtro.facturaNumero = Number(facturaNumero);
  if (usuario.rol === "cliente") {
    const propias = await Factura.find({ usuarioEmail: usuario.email }).distinct("numero");
    filtro.facturaNumero = filtro.facturaNumero
      ? (propias.includes(filtro.facturaNumero) ? filtro.facturaNumero : -1)
      : { $in: propias };
  }
  const [total, pagos] = await Promise.all([
    Pago.countDocuments(filtro),
    Pago.find(filtro).sort({ numero: -1 }).limit(max).lean(),
  ]);
  return { total, pagos };
}

export async function obtenerPago(numero, usuario) {
  const pago = await Pago.findOne({ numero: Number(numero) }).lean();
  if (pago && usuario.rol === "cliente") {
    const propia = await Factura.exists({ numero: pago.facturaNumero, usuarioEmail: usuario.email });
    if (!propia) throw errorHttp(404, `No existe el pago ${numero}`);
  }
  if (!pago) throw errorHttp(404, `No existe el pago ${numero}`);
  return pago;
}

/** Ruta absoluta del comprobante de un pago (404 si no tiene). */
export async function rutaComprobante(numero, usuario) {
  const pago = await obtenerPago(numero, usuario);
  if (!pago.comprobante) throw errorHttp(404, "Este pago no tiene comprobante");
  const ruta = path.join(CARPETA_COMPROBANTES, path.basename(pago.comprobante));
  try {
    await fs.access(ruta);
  } catch {
    throw errorHttp(404, "El archivo del comprobante ya no existe");
  }
  return ruta;
}
