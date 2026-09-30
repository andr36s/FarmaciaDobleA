// ── Generador de pedidos falsos EN MEMORIA (sin base de datos) ───
// Para el benchmark se necesitan hasta decenas de miles de pedidos en
// milisegundos; leerlos de Mongo sería lento y la BD no tiene tantos.
// Solo se generan los campos que usan los algoritmos: codigo e items.

import { CODIGO_INICIAL_PEDIDO } from "../config/parametros.js";

function enteroAleatorio(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

/**
 * Genera n pedidos ORDENADOS por código (1001, 1002, ...), listos para
 * la búsqueda binaria. Cada uno con 1 a 5 ítems de cantidad 1 a 4. O(n).
 */
export function generarPedidos(n) {
  const pedidos = new Array(n);
  for (let i = 0; i < n; i++) {
    const cantidadItems = enteroAleatorio(1, 5);
    const items = [];
    for (let k = 0; k < cantidadItems; k++) {
      items.push({ productoCodigo: enteroAleatorio(1, 20), cantidad: enteroAleatorio(1, 4) });
    }
    pedidos[i] = { codigo: CODIGO_INICIAL_PEDIDO + i, items };
  }
  return pedidos;
}
