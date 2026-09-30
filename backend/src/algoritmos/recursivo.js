// ── Total de productos RECURSIVO (divide y vencerás) ─────────────
//
// ¿Por qué partir a la mitad y no recorrer uno por uno?
// Una recursión "lineal" (f(i) = pedido[i] + f(i+1)) hace n llamadas
// ANIDADAS: con 10.000 pedidos la pila de llamadas de JavaScript se
// desborda ("Maximum call stack size exceeded"). Partiendo a la mitad,
// la profundidad es solo ⌈log₂ n⌉ + 1 (≈ 15 para 10.000, ≈ 21 para 1.000.000).
//
//                     [0 .. 7]                 profundidad 1
//               [0 .. 3]      [4 .. 7]         profundidad 2
//            [0..1] [2..3]  [4..5] [6..7]      profundidad 3
//           [0][1] [2][3]  [4][5] [6][7]       profundidad 4 (casos base)
//
// RECURRENCIA: T(n) = 2·T(n/2) + O(1)
//   Cada llamada hace trabajo constante (partir y sumar dos resultados)
//   y se divide en dos mitades. El árbol tiene n hojas y n − 1 nodos
//   internos → 2n − 1 llamadas en total → O(n).
//   (Teorema maestro: a = 2, b = 2, f(n) = O(1) = O(n^(log₂2 − ε)) → Θ(n).)
//   Sumas realizadas: una por cada nodo interno = n − 1.

import { unidadesPedido } from "./totales.js";

/**
 * @param {Array} pedidos
 * @param {number} inicio primer índice del tramo (incluido)
 * @param {number} fin    último índice del tramo (incluido)
 * @returns {{ resultado, operaciones, llamadas, sumas, profundidad }}
 *   operaciones = llamadas (2n − 1), que es el valor que se compara con ~2n.
 */
export function totalProductosRecursivo(pedidos, inicio = 0, fin = pedidos.length - 1) {
  // Contadores compartidos por todas las llamadas de esta ejecución.
  const contador = { llamadas: 0, sumas: 0, profundidad: 0 };

  function sumarTramo(i, f, nivel) {
    contador.llamadas++;
    if (nivel > contador.profundidad) contador.profundidad = nivel;

    // CASO BASE 1: tramo vacío (solo ocurre si la lista está vacía).
    if (i > f) return 0;
    // CASO BASE 2: un solo pedido → sus unidades.
    if (i === f) return unidadesPedido(pedidos[i]);

    // CASO RECURSIVO: dividir en dos mitades y combinar.
    const medio = Math.floor((i + f) / 2);
    const izquierda = sumarTramo(i, medio, nivel + 1);
    const derecha = sumarTramo(medio + 1, f, nivel + 1);
    contador.sumas++;
    return izquierda + derecha;
  }

  const resultado = sumarTramo(inicio, fin, 1);
  return {
    resultado,
    operaciones: contador.llamadas,
    llamadas: contador.llamadas,
    sumas: contador.sumas,
    profundidad: contador.profundidad,
  };
}
