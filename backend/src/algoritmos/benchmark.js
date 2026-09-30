// ── Benchmark: operaciones reales vs. valor teórico para cada n ──
// Para cada tamaño n se generan n pedidos en memoria y se ejecutan las
// 4 funciones contando operaciones. Comparar las operaciones con n y
// con log₂ n deja ver el patrón de crecimiento (Big O).

import { generarPedidos } from "./generador.js";
import { busquedaLineal, busquedaBinaria } from "./busqueda.js";
import { totalProductos } from "./totales.js";
import { totalProductosRecursivo } from "./recursivo.js";
import { CODIGO_INICIAL_PEDIDO } from "../config/parametros.js";

export const TAMANOS_POR_DEFECTO = [10, 100, 1000, 10000];

const redondear = (valor) => Math.round(valor * 100) / 100;

const EXPLICACION = {
  lineal:
    "Búsqueda lineal O(n): en el peor caso (código inexistente) compara los n pedidos, " +
    "por eso ops/n = 1. En promedio, si el pedido está en la posición i con igual " +
    "probabilidad, las comparaciones son (Σ i, de i = 1 a n) / n = (n(n+1)/2) / n = (n+1)/2.",
  binaria:
    "Búsqueda binaria O(log n): cada comparación descarta la mitad, n → n/2 → n/4 → … → 1, " +
    "así que hace como máximo ⌊log₂ n⌋ + 1 comparaciones. Multiplicar n por 10 solo " +
    "suma unas 3,3 comparaciones (log₂ 10 ≈ 3,32).",
  total:
    "Total iterativo O(n): una operación por pedido, la sumatoria Σ 1 (de i = 1 a n) = n. " +
    "Si n se multiplica por 10, las operaciones también.",
  recursivo:
    "Total recursivo O(n): divide y vencerás, T(n) = 2T(n/2) + O(1). El árbol de llamadas tiene " +
    "n hojas y n − 1 nodos internos: 1 + 2 + 4 + … + n = 2n − 1 llamadas (suma de una " +
    "progresión geométrica). La profundidad es solo ⌈log₂ n⌉ + 1, por eso no desborda la pila.",
};

/** Ejecuta las 4 funciones para un tamaño n y arma la fila de resultados. */
function medirTamano(n) {
  const pedidos = generarPedidos(n);

  // Peor caso: un código que NO existe (mayor que todos) obliga a recorrer todo.
  const codigoInexistente = CODIGO_INICIAL_PEDIDO + n;
  // Caso aleatorio: un código que sí existe, en una posición al azar.
  const codigoAleatorio = CODIGO_INICIAL_PEDIDO + Math.floor(Math.random() * n);

  const linealPeor = busquedaLineal(pedidos, codigoInexistente);
  const linealAleatorio = busquedaLineal(pedidos, codigoAleatorio);
  const binariaPeor = busquedaBinaria(pedidos, codigoInexistente);
  const binariaAleatorio = busquedaBinaria(pedidos, codigoAleatorio);
  const total = totalProductos(pedidos);
  const recursivo = totalProductosRecursivo(pedidos);

  const log2n = Math.log2(n);

  return {
    n,
    operaciones: {
      linealPeor: linealPeor.operaciones,
      linealAleatorio: linealAleatorio.operaciones,
      binariaPeor: binariaPeor.operaciones,
      binariaAleatorio: binariaAleatorio.operaciones,
      total: total.operaciones,
      recursivo: recursivo.operaciones,
    },
    teorico: {
      lineal: n,
      linealPromedio: (n + 1) / 2,
      binaria: Math.floor(log2n) + 1,
      total: n,
      recursivo: 2 * n - 1,
    },
    razones: {
      linealSobreN: redondear(linealPeor.operaciones / n),
      // log₂ 1 = 0: la razón no está definida para n = 1.
      binariaSobreLog2N: n > 1 ? redondear(binariaPeor.operaciones / log2n) : null,
      totalSobreN: redondear(total.operaciones / n),
      recursivoSobreN: redondear(recursivo.operaciones / n),
    },
    recursivoDetalle: {
      llamadas: recursivo.llamadas,
      sumas: recursivo.sumas,
      profundidad: recursivo.profundidad,
    },
    // Ambas versiones del total deben dar el mismo número de unidades.
    totalUnidades: total.resultado,
    totalesCoinciden: total.resultado === recursivo.resultado,
  };
}

/**
 * @param {number[]} tamanos lista de n a probar
 * @returns {{ filas, bigO, explicacion }}
 */
export function benchmark(tamanos = TAMANOS_POR_DEFECTO) {
  return {
    filas: tamanos.map(medirTamano),
    bigO: {
      lineal: "O(n)",
      binaria: "O(log n)",
      total: "O(n)",
      recursivo: "O(n)",
    },
    explicacion: EXPLICACION,
  };
}
