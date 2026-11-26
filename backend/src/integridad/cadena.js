// ── Hash encadenado de pedidos, facturas y pagos ─────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §4. Tres cadenas separadas.
//
//   factura 1                 factura 2                 factura 3
//   hashAnterior = 000…0  ┌─► hashAnterior = h1    ┌─► hashAnterior = h2
//   hash = h1 ────────────┘   hash = h2 ────────────┘   hash = h3
//
// hash = HMAC-SHA256(HASH_SECRET, JSON canónico de los campos firmados,
//                    incluido hashAnterior)
//
// Cada eslabón firma también el hash del anterior. Si alguien cambia el total
// de la factura 2 directamente en MongoDB, su hash ya no coincide; y si además
// recalcula ese hash (sin la llave no puede), el hashAnterior de la factura 3
// deja de coincidir. Verificar la cadena es recorrerla una vez: O(n).
//
// Se reutiliza generarHash de utils/hashTransaccion.js (mismo JSON canónico).
// Anular una factura NO cambia su hash: anulada, motivoAnulacion y anuladaPor
// no se firman. Lo firmado es la factura tal como se emitió.
//
// PEDIDOS: se firma el pedido tal como se hizo (código, cliente, ítems con
// cantidad y precio, canal, fecha y quién lo creó). NO se firman:
//   - estado: cambia legítimamente (pendiente → entregado / cancelado, deshacer).
//   - total y comunaDestino: el módulo de Calidad los corrige a propósito
//     (total = Σ cantidad × precio de los ítems; comuna normalizada). El total
//     igual queda protegido porque sale de los ÍTEMS, que sí están firmados.
// PAGOS: se firma también comprobanteSha256, la huella del ARCHIVO del
// comprobante (integridad/comprobantes.js): cambiar el archivo en el disco
// o el nombre en la base se detecta.

import { generarHash } from "../utils/hashTransaccion.js";

export const HASH_INICIAL = "0".repeat(64);

// Campos que se firman en cada colección (en este orden se documentan; el
// JSON canónico los ordena alfabéticamente de todos modos).
const CAMPOS_FIRMADOS = {
  pedidos: [
    "codigo", "clienteCodigo", "items", "canal", "fechaCreacion", "empleadoId", "creadoPor", "hashAnterior",
  ],
  facturas: [
    "numero", "pedidoCodigo", "usuarioEmail", "empleadoId",
    "subtotal", "descuento", "iva", "total", "fecha", "hashAnterior",
  ],
  pagos: [
    "numero", "facturaNumero", "metodo", "valor", "comprobante", "comprobanteSha256",
    "fecha", "idTxn", "hashAnterior",
  ],
};

// Campo que identifica cada eslabón (y el orden en que se recorre la cadena).
export const CAMPO_ID = { pedidos: "codigo", facturas: "numero", pagos: "numero" };
export const COLECCIONES = Object.keys(CAMPOS_FIRMADOS);

/**
 * Objeto plano con los campos firmados. Los ObjectId pasan a texto, las
 * fechas a ISO y las listas (ítems del pedido) a objetos simples: así el
 * JSON es el mismo al emitir y al verificar.
 */
export function camposFirmados(coleccion, documento) {
  const campos = {};
  for (const campo of CAMPOS_FIRMADOS[coleccion]) {
    let valor = documento[campo] ?? null;
    if (valor instanceof Date) valor = valor.toISOString();
    else if (Array.isArray(valor)) valor = JSON.parse(JSON.stringify(valor)); // ítems → objetos planos
    else if (valor && typeof valor === "object") valor = String(valor); // ObjectId
    campos[campo] = valor;
  }
  return campos;
}

/** Hash de un eslabón (el documento ya trae hashAnterior). */
export function calcularHash(coleccion, documento) {
  return generarHash(camposFirmados(coleccion, documento));
}

/**
 * Recorre la cadena en orden de número (código en pedidos) y devuelve el
 * primer eslabón roto:
 *   - "hashAnterior" no es el hash del documento anterior (se borró o reordenó)
 *   - "hash" no corresponde a los datos (se alteró algún campo firmado)
 * @param {"pedidos"|"facturas"|"pagos"} coleccion
 * @param {object[]} documentos ordenados por su id ascendente
 */
export function verificarCadena(coleccion, documentos) {
  const id = CAMPO_ID[coleccion];
  let anterior = HASH_INICIAL;
  for (const doc of documentos) {
    if (doc.hashAnterior !== anterior) {
      return {
        coleccion, total: documentos.length, valida: false,
        primerRoto: { numero: doc[id], motivo: "hashAnterior", esperado: anterior, guardado: doc.hashAnterior },
      };
    }
    const esperado = calcularHash(coleccion, doc);
    if (doc.hash !== esperado) {
      return {
        coleccion, total: documentos.length, valida: false,
        primerRoto: { numero: doc[id], motivo: "hash", esperado, guardado: doc.hash },
      };
    }
    anterior = doc.hash;
  }
  return { coleccion, total: documentos.length, valida: true, primerRoto: null };
}

/** Agrega hashAnterior y hash a un documento nuevo que sigue a "anterior". */
export function encadenar(coleccion, documento, hashAnterior = HASH_INICIAL) {
  const conAnterior = { ...documento, hashAnterior };
  return { ...conAnterior, hash: calcularHash(coleccion, conAnterior) };
}
