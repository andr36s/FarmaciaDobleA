// ── Firma HMAC-SHA256 de una transacción ─────────────────────────
// El emisor firma la transacción con una llave secreta compartida. Si alguien
// altera un campo firmado (por ejemplo el valor) sin conocer la llave, la
// firma ya no coincide y la transacción se marca como HASH_INVALIDO.
//
// Mensaje que se firma: JSON con las llaves en orden alfabético y sin
// espacios (equivale a json.dumps(..., sort_keys=True, separators=(",", ":"))
// en Python). La fecha va en formato ISO 8601 UTC. Ejemplo:
//   {"date":"2026-09-30T14:05:00.000Z","idTxn":1,"paymentMethod":"Nequi","user":"ana@correo.com","value":25000}

import crypto from "node:crypto";
import { HASH_SECRET } from "../config/parametros.js";

/** Arma el texto canónico que se firma (llaves ordenadas, sin espacios). */
export function serializarTransaccion({ idTxn, user, date, value, paymentMethod }) {
  const campos = {
    idTxn: Number(idTxn),
    user: String(user),
    date: new Date(date).toISOString(),
    value: Number(value),
    paymentMethod: String(paymentMethod),
  };
  const ordenado = {};
  for (const llave of Object.keys(campos).sort()) ordenado[llave] = campos[llave];
  return JSON.stringify(ordenado); // JSON.stringify no agrega espacios por defecto
}

/** Devuelve el HMAC-SHA256 de la transacción en hexadecimal (64 caracteres). */
export function generarHash(transaccion, secreto = HASH_SECRET) {
  return crypto
    .createHmac("sha256", secreto)
    .update(serializarTransaccion(transaccion))
    .digest("hex");
}

/**
 * true si el hash recibido corresponde a los datos de la transacción.
 * Se compara con timingSafeEqual (tiempo constante) para no dar pistas a
 * quien intente adivinar la firma midiendo cuánto tarda la respuesta.
 */
export function verificarHash(transaccion, hashRecibido, secreto = HASH_SECRET) {
  if (typeof hashRecibido !== "string" || !/^[0-9a-f]{64}$/i.test(hashRecibido)) {
    return false;
  }
  const esperado = Buffer.from(generarHash(transaccion, secreto), "hex");
  return crypto.timingSafeEqual(esperado, Buffer.from(hashRecibido, "hex"));
}
