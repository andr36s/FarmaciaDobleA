// ── Firma HMAC-SHA256 de una transacción ─────────────────────────
// El emisor firma la transacción con una llave secreta compartida. Si alguien
// altera un campo firmado (por ejemplo el valor) sin conocer la llave, la
// firma ya no coincide y la transacción se marca como HASH_INVALIDO.
//
// Se firma EXACTAMENTE lo mismo que firma el generador del docente en Python:
//   datos = json.dumps(txn_sin_hash, sort_keys=True, separators=(",", ":"))
//   hash  = hmac.new(llave, datos.encode("utf-8"), hashlib.sha256).hexdigest()
// Es decir:
//   - TODOS los campos recibidos excepto "hash" (también ip o cualquier otro).
//   - Llaves en orden alfabético y sin espacios.
//   - Cada valor tal como llegó: la fecha se firma como el texto recibido,
//     sin convertirla a Date.
//   - ensure_ascii=True (por defecto en Python): todo carácter que no sea
//     ASCII imprimible se escribe como \uXXXX en minúsculas ("é" → "é").
// Ejemplo:
//   {"date":"2026-09-23T10:30:01.120","idTxn":10001,"paymentMethod":"Débito","user":"aa@aa.com","value":50000}
//
// Limitación conocida: un decimal entero como 50000.0 Python lo escribe
// "50000.0", pero al llegar como JSON a Node ya es el número 50000. Si el
// generador enviara montos decimales enteros, la firma no coincidiría.

import crypto from "node:crypto";
import { HASH_SECRET } from "../config/parametros.js";

/** Copia el valor ordenando las llaves de cada objeto (como sort_keys de Python). */
function ordenarLlaves(valor) {
  if (Array.isArray(valor)) return valor.map(ordenarLlaves);
  if (valor && typeof valor === "object" && !(valor instanceof Date)) {
    const ordenado = {};
    for (const llave of Object.keys(valor).sort()) ordenado[llave] = ordenarLlaves(valor[llave]);
    return ordenado;
  }
  return valor; // un Date lo convierte JSON.stringify a texto ISO
}

/**
 * Arma el texto canónico que se firma: todos los campos menos "hash", llaves
 * ordenadas, sin espacios y con los caracteres no ASCII escapados.
 */
export function serializarTransaccion(transaccion) {
  const { hash, ...campos } = transaccion ?? {}; // eslint-disable-line no-unused-vars
  // JSON.stringify no agrega espacios por defecto y ya escapa comillas,
  // barras y caracteres de control igual que Python. Solo falta ensure_ascii:
  // de U+007F en adelante, cada unidad UTF-16 pasa a \uXXXX (los emojis
  // quedan como par sustituto, igual que en Python).
  return JSON.stringify(ordenarLlaves(campos)).replace(
    /[\u007f-￿]/g,
    (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0")
  );
}

/** Devuelve el HMAC-SHA256 de la transacción en hexadecimal (64 caracteres). */
export function generarHash(transaccion, secreto = HASH_SECRET) {
  return crypto
    .createHmac("sha256", secreto)
    .update(serializarTransaccion(transaccion), "utf8")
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
