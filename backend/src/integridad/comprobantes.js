// ── Integridad de los comprobantes de pago ───────────────────────
// Dueño: Gómez. El docente pide saber "si un pago corresponde a su
// comprobante" y menciona "pagos con comprobantes falsos".
//
// Al registrar un pago se calcula el SHA-256 del ARCHIVO subido (su huella
// digital: cambia por completo si cambia un solo byte) y se guarda en
// pago.comprobanteSha256. Ese campo además se FIRMA en la cadena de pagos
// (integridad/cadena.js), así que tampoco se puede cambiar en la base sin
// romper la cadena.
//
// Verificar comprobantes detecta tres cosas:
//   - alterado:  el archivo en el disco ya no tiene la huella guardada
//                (lo reemplazaron o editaron después del pago)
//   - faltante:  el pago dice tener comprobante pero el archivo no está
//   - reutilizado: el MISMO archivo (misma huella) respalda dos o más pagos
//                distintos → posible comprobante falso usado varias veces
// Complejidad: O(n) archivos leídos + O(n) para los repetidos con un Map.

import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

/** SHA-256 en hexadecimal de un contenido (Buffer o texto). */
export function sha256(contenido) {
  return crypto.createHash("sha256").update(contenido).digest("hex");
}

/** SHA-256 de un archivo del disco, o null si no existe. */
export async function sha256Archivo(ruta) {
  try {
    return sha256(await fs.readFile(ruta));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

/**
 * Revisa los comprobantes de los pagos.
 * @param {{ numero, comprobante, comprobanteSha256 }[]} pagos
 * @param {(nombre: string) => Promise<string|null>} leerHuella huella actual del archivo
 */
export async function verificarComprobantes(pagos, leerHuella) {
  const conComprobante = pagos.filter((p) => p.comprobante);
  const alterados = [];
  const faltantes = [];
  const sinHuella = [];
  const porHuella = new Map(); // sha256 → [números de pago]

  for (const pago of conComprobante) {
    if (pago.comprobanteSha256) {
      const lista = porHuella.get(pago.comprobanteSha256) ?? [];
      lista.push(pago.numero);
      porHuella.set(pago.comprobanteSha256, lista);
    }

    const actual = await leerHuella(path.basename(pago.comprobante));
    if (actual === null) faltantes.push(pago.numero);
    else if (!pago.comprobanteSha256) sinHuella.push(pago.numero); // pagos anteriores a esta verificación
    else if (actual !== pago.comprobanteSha256) {
      alterados.push({ numero: pago.numero, guardado: pago.comprobanteSha256, actual });
    }
  }

  const reutilizados = [...porHuella]
    .filter(([, numeros]) => numeros.length > 1)
    .map(([huella, numeros]) => ({ sha256: huella, pagos: numeros }));

  return {
    pagos: pagos.length,
    conComprobante: conComprobante.length,
    validos: conComprobante.length - alterados.length - faltantes.length - sinHuella.length,
    alterados,
    faltantes,
    sinHuella,
    reutilizados,
    valido: alterados.length === 0 && faltantes.length === 0 && reutilizados.length === 0,
  };
}
