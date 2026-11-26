// ── Algoritmos de ordenamiento hechos a mano ─────────────────────
// Dueño: Solorzano. Contrato: docs/CONTRATOS.md §5.
// Todos ordenan de menor a mayor una COPIA del arreglo de enteros y
// devuelven { resultado, operaciones }, donde operaciones = comparaciones +
// escrituras en el arreglo (las dos cosas que más pesan en el tiempo).
//
// | Algoritmo   | Mejor      | Promedio   | Peor       | Memoria | Estable |
// |-------------|------------|------------|------------|---------|---------|
// | Burbuja     | O(n)       | O(n²)      | O(n²)      | O(1)    | sí      |
// | Inserción   | O(n)       | O(n²)      | O(n²)      | O(1)    | sí      |
// | Merge sort  | O(n log n) | O(n log n) | O(n log n) | O(n)    | sí      |
// | Quick sort  | O(n log n) | O(n log n) | O(n²)      | O(log n)| no      |
// | Conteo      | O(n + k)   | O(n + k)   | O(n + k)   | O(k)    | sí      |
// (k = rango de valores: máximo − mínimo + 1)

/**
 * Burbuja: recorre el arreglo intercambiando vecinos desordenados; tras la
 * pasada i el mayor de lo que queda ya está al final. Si una pasada no hace
 * ningún intercambio, el arreglo ya está ordenado y se termina (mejor caso O(n)).
 * Comparaciones en el peor caso: (n−1) + (n−2) + … + 1 = n(n−1)/2 → O(n²).
 */
export function burbuja(lista) {
  const a = [...lista];
  let operaciones = 0;
  for (let fin = a.length - 1; fin > 0; fin--) {
    let huboCambio = false;
    for (let i = 0; i < fin; i++) {
      operaciones++; // comparación
      if (a[i] > a[i + 1]) {
        [a[i], a[i + 1]] = [a[i + 1], a[i]];
        operaciones += 2; // dos escrituras
        huboCambio = true;
      }
    }
    if (!huboCambio) break;
  }
  return { resultado: a, operaciones };
}

/**
 * Inserción: como ordenar cartas en la mano. Cada elemento se desplaza a la
 * izquierda hasta su lugar dentro de la parte ya ordenada.
 * Peor caso (al revés): 1 + 2 + … + (n−1) = n(n−1)/2 desplazamientos → O(n²).
 */
export function insercion(lista) {
  const a = [...lista];
  let operaciones = 0;
  for (let i = 1; i < a.length; i++) {
    const actual = a[i];
    let j = i - 1;
    while (j >= 0) {
      operaciones++; // comparación
      if (a[j] <= actual) break;
      a[j + 1] = a[j];
      operaciones++; // escritura
      j--;
    }
    a[j + 1] = actual;
    operaciones++;
  }
  return { resultado: a, operaciones };
}

/**
 * Merge sort (divide y vencerás): parte en dos mitades, ordena cada una y
 * las mezcla. T(n) = 2T(n/2) + n → hay log₂ n niveles y en cada nivel se
 * mezclan n elementos en total → O(n log n), sin importar el orden inicial.
 * Se implementa de abajo hacia arriba (bloques de 1, 2, 4, …) para no usar
 * recursión: así n grande no desborda la pila de llamadas.
 */
export function mergeSort(lista) {
  let origen = [...lista];
  let destino = new Array(origen.length);
  let operaciones = 0;
  const n = origen.length;

  for (let ancho = 1; ancho < n; ancho *= 2) {
    for (let inicio = 0; inicio < n; inicio += 2 * ancho) {
      const medio = Math.min(inicio + ancho, n);
      const fin = Math.min(inicio + 2 * ancho, n);
      let i = inicio;
      let j = medio;
      let k = inicio;
      // Mezcla: toma siempre el menor de los dos frentes (<= lo hace estable).
      while (i < medio && j < fin) {
        operaciones++; // comparación
        destino[k++] = origen[i] <= origen[j] ? origen[i++] : origen[j++];
        operaciones++; // escritura
      }
      while (i < medio) {
        destino[k++] = origen[i++];
        operaciones++;
      }
      while (j < fin) {
        destino[k++] = origen[j++];
        operaciones++;
      }
    }
    [origen, destino] = [destino, origen]; // el resultado de este nivel es la entrada del siguiente
  }
  return { resultado: origen, operaciones };
}

/**
 * Quick sort: elige un pivote, deja a la izquierda los menores y a la
 * derecha los mayores (partición de Lomuto) y repite en cada lado.
 * Promedio O(n log n). Peor caso O(n²) si el pivote siempre es el extremo;
 * se usa la MEDIANA DE TRES (inicio, medio, fin) para evitarlo en listas ya
 * ordenadas. La pila de rangos pendientes es explícita (sin recursión) y
 * siempre se procesa primero el lado pequeño: la pila crece O(log n).
 */
export function quickSort(lista) {
  const a = [...lista];
  let operaciones = 0;
  const intercambiar = (i, j) => {
    [a[i], a[j]] = [a[j], a[i]];
    operaciones += 2;
  };

  const pendientes = [[0, a.length - 1]];
  while (pendientes.length > 0) {
    const [bajo, alto] = pendientes.pop();
    if (bajo >= alto) continue;

    // Mediana de tres: el pivote queda en a[alto].
    const medio = (bajo + alto) >> 1;
    operaciones += 3;
    if (a[medio] < a[bajo]) intercambiar(medio, bajo);
    if (a[alto] < a[bajo]) intercambiar(alto, bajo);
    if (a[medio] < a[alto]) intercambiar(medio, alto);
    const pivote = a[alto];

    let i = bajo;
    for (let j = bajo; j < alto; j++) {
      operaciones++; // comparación con el pivote
      if (a[j] < pivote) {
        if (i !== j) intercambiar(i, j);
        i++;
      }
    }
    intercambiar(i, alto); // el pivote queda en su posición final

    // Primero se apila el lado grande y después el pequeño (se procesa antes).
    const izquierda = [bajo, i - 1];
    const derecha = [i + 1, alto];
    if (i - bajo < alto - i) pendientes.push(derecha, izquierda);
    else pendientes.push(izquierda, derecha);
  }
  return { resultado: a, operaciones };
}

/**
 * Ordenamiento por conteo: NO compara elementos. Cuenta cuántas veces
 * aparece cada valor en un arreglo de tamaño k y luego los reescribe en
 * orden. O(n + k): muy rápido cuando el rango k es pequeño (por ejemplo
 * cantidades de 1 a 99), inútil si k es enorme. Solo sirve para enteros.
 */
export function conteo(lista) {
  if (lista.length === 0) return { resultado: [], operaciones: 0 };
  let operaciones = 0;
  let minimo = lista[0];
  let maximo = lista[0];
  for (const v of lista) {
    if (!Number.isInteger(v)) throw new Error("El ordenamiento por conteo solo admite enteros");
    if (v < minimo) minimo = v;
    if (v > maximo) maximo = v;
    operaciones++;
  }

  const conteos = new Array(maximo - minimo + 1).fill(0);
  for (const v of lista) {
    conteos[v - minimo]++;
    operaciones++;
  }

  const a = new Array(lista.length);
  let k = 0;
  for (let valor = 0; valor < conteos.length; valor++) {
    operaciones++; // revisar cada casilla del rango: el término k
    for (let veces = conteos[valor]; veces > 0; veces--) {
      a[k++] = valor + minimo;
      operaciones++;
    }
  }
  return { resultado: a, operaciones };
}

export const ALGORITMOS_ORDENAMIENTO = [
  { id: "burbuja", nombre: "Burbuja", complejidad: "O(n²)", cuadratico: true, fn: burbuja },
  { id: "insercion", nombre: "Inserción", complejidad: "O(n²)", cuadratico: true, fn: insercion },
  { id: "merge", nombre: "Merge sort", complejidad: "O(n log n)", cuadratico: false, fn: mergeSort },
  { id: "quick", nombre: "Quick sort", complejidad: "O(n log n)", cuadratico: false, fn: quickSort },
  { id: "conteo", nombre: "Conteo", complejidad: "O(n + k)", cuadratico: false, fn: conteo },
];
