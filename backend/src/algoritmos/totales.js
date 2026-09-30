// ── Total de productos (versión iterativa) ───────────────────────

/** Unidades de un solo pedido: suma de las cantidades de sus ítems (máx. 5 ítems → O(1)). */
export function unidadesPedido(pedido) {
  let unidades = 0;
  for (const item of pedido.items) unidades += item.cantidad;
  return unidades;
}

/**
 * Suma las unidades de TODOS los ítems de todos los pedidos.
 * Se cuenta 1 operación por pedido (sumar sus unidades al total).
 * Cada pedido tiene a lo sumo 5 ítems, una constante, por eso el
 * trabajo por pedido es O(1) y el total es exactamente n operaciones → O(n).
 * @returns {{ resultado: number, operaciones: number }}
 */
export function totalProductos(pedidos) {
  let total = 0;
  let operaciones = 0;
  for (const pedido of pedidos) {
    total += unidadesPedido(pedido);
    operaciones++;
  }
  return { resultado: total, operaciones };
}
