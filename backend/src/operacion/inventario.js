// ── Inventario: descontar y reponer stock ────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §4.
//
// Cada ítem se descuenta con un $inc CONDICIONADO:
//   updateOne({ codigo, stock: { $gte: cantidad } }, { $inc: { stock: -cantidad } })
// MongoDB revisa la condición y resta en una sola operación atómica, así dos
// pedidos simultáneos nunca dejan el stock en negativo. Si un ítem no alcanza,
// se devuelven los que ya se habían descontado y se responde 409.

import Producto from "../models/Producto.js";
import { errorHttp } from "../utils/errorHttp.js";

/** Suma las cantidades de un mismo producto que aparezca en varias filas. */
export function agruparItems(items) {
  const porCodigo = new Map();
  for (const { productoCodigo, cantidad } of items) {
    porCodigo.set(productoCodigo, (porCodigo.get(productoCodigo) ?? 0) + cantidad);
  }
  return [...porCodigo].map(([productoCodigo, cantidad]) => ({ productoCodigo, cantidad }));
}

/** Devuelve al inventario las cantidades de los ítems. */
export async function reponerStock(items) {
  for (const { productoCodigo, cantidad } of agruparItems(items)) {
    await Producto.updateOne({ codigo: productoCodigo }, { $inc: { stock: cantidad } });
  }
}

/** Descuenta todos los ítems o ninguno (409 si alguno no alcanza). */
export async function descontarStock(items) {
  const descontados = [];
  for (const item of agruparItems(items)) {
    const { modifiedCount } = await Producto.updateOne(
      { codigo: item.productoCodigo, stock: { $gte: item.cantidad } },
      { $inc: { stock: -item.cantidad } }
    );
    if (modifiedCount === 0) {
      await reponerStock(descontados); // deshace lo ya descontado
      const producto = await Producto.findOne({ codigo: item.productoCodigo }, { nombre: 1, stock: 1 }).lean();
      throw errorHttp(
        409,
        `Stock insuficiente para "${producto?.nombre ?? item.productoCodigo}": pediste ${item.cantidad} y quedan ${producto?.stock ?? 0}`
      );
    }
    descontados.push(item);
  }
}
