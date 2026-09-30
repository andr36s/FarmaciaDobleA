// ── Búsqueda de un pedido por código, contando comparaciones ─────
// Ambas funciones devuelven { resultado, posicion, operaciones }:
//   resultado   = el elemento encontrado o null
//   posicion    = índice en la lista (-1 si no está)
//   operaciones = comparaciones realizadas

/**
 * Búsqueda LINEAL: revisa los elementos uno por uno desde el inicio.
 * No necesita que la lista esté ordenada.
 *   Mejor caso: O(1)  → está en la primera posición (1 comparación).
 *   Peor caso:  O(n)  → está al final o no existe (n comparaciones).
 *   Promedio:   (1 + 2 + ... + n) / n = (n + 1) / 2 comparaciones → O(n).
 */
export function busquedaLineal(lista, codigo) {
  let operaciones = 0;
  for (let i = 0; i < lista.length; i++) {
    operaciones++; // una comparación por elemento revisado
    if (lista[i].codigo === codigo) {
      return { resultado: lista[i], posicion: i, operaciones };
    }
  }
  return { resultado: null, posicion: -1, operaciones };
}

/**
 * Búsqueda BINARIA: requiere la lista ORDENADA por código.
 * Mira el elemento del medio y descarta la mitad donde no puede estar.
 *   n → n/2 → n/4 → ... → 1   son ⌊log₂ n⌋ + 1 pasos como máximo.
 *   Mejor caso: O(1) (está justo en el medio). Peor caso: O(log n).
 * Cada vuelta del ciclo cuenta como una comparación (se compara el
 * código del medio con el buscado para decidir: igual, menor o mayor).
 */
export function busquedaBinaria(listaOrdenada, codigo) {
  let operaciones = 0;
  let inicio = 0;
  let fin = listaOrdenada.length - 1;

  while (inicio <= fin) {
    operaciones++;
    const medio = Math.floor((inicio + fin) / 2);
    const codigoMedio = listaOrdenada[medio].codigo;

    if (codigoMedio === codigo) {
      return { resultado: listaOrdenada[medio], posicion: medio, operaciones };
    }
    if (codigoMedio < codigo) {
      inicio = medio + 1; // el buscado está en la mitad derecha
    } else {
      fin = medio - 1; // el buscado está en la mitad izquierda
    }
  }
  return { resultado: null, posicion: -1, operaciones };
}
