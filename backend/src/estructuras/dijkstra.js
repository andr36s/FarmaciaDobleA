// ── Algoritmo de Dijkstra (ruta más corta desde un origen) ───────
//
// IDEA: se mantiene la distancia más corta conocida desde el origen hacia
// cada nodo. En cada paso se "fija" el nodo NO visitado más cercano (su
// distancia ya no puede mejorar porque todos los pesos son positivos) y se
// intenta mejorar ("relajar") la distancia de sus vecinos pasando por él.
//
// COMPLEJIDAD: versión con arreglo de visitados, sin cola de prioridad.
//   • El ciclo principal se repite V veces (una por nodo).
//   • En cada vuelta se busca el mínimo recorriendo los V nodos → V × V = O(V²).
//   • La relajación revisa cada arista una vez en total (dos, por ser no dirigido) → O(E).
//   Total: O(V² + E) = O(V²), porque E ≤ V².
//   Con 16 comunas son ~256 comparaciones: más simple y suficiente. Con un
//   montículo (heap) bajaría a O((V + E) log V), útil solo con mapas grandes.

import { errorHttp } from "../utils/errorHttp.js";

/**
 * Calcula las distancias mínimas desde `origen` hacia TODOS los nodos.
 * @returns {{ distancias: Object, previos: Object, operaciones: number }}
 *   distancias[id] = km mínimos (Infinity si es inalcanzable)
 *   previos[id]    = nodo anterior en el camino más corto (null para el origen)
 *   operaciones    = comparaciones realizadas (búsqueda de mínimos + relajaciones)
 */
export function dijkstra(grafo, origen) {
  if (!grafo.tieneNodo(origen)) {
    throw errorHttp(404, `La comuna "${origen}" no existe en el mapa`);
  }

  const nodos = grafo.nodos();
  const distancias = {};
  const previos = {};
  const visitados = {};
  let operaciones = 0;

  // 1) Inicialmente todo está a distancia infinita, salvo el origen (0 km).
  for (const nodo of nodos) {
    distancias[nodo] = Infinity;
    previos[nodo] = null;
    visitados[nodo] = false;
  }
  distancias[origen] = 0;

  for (let i = 0; i < nodos.length; i++) {
    // 2) Elegir el nodo no visitado con menor distancia: recorrido lineal O(V).
    let actual = null;
    for (const nodo of nodos) {
      operaciones++;
      if (!visitados[nodo] && (actual === null || distancias[nodo] < distancias[actual])) {
        actual = nodo;
      }
    }

    // Si el más cercano está a distancia infinita, el resto es inalcanzable.
    if (actual === null || distancias[actual] === Infinity) break;
    visitados[actual] = true;

    // 3) Relajación: ¿llegar al vecino pasando por "actual" es más corto?
    for (const { destino, km } of grafo.vecinos(actual)) {
      operaciones++;
      // Se redondea a 2 decimales para evitar errores de coma flotante
      // (por ejemplo 3 + 2.2 = 5.200000000000001).
      const nuevaDistancia = Math.round((distancias[actual] + km) * 100) / 100;
      if (!visitados[destino] && nuevaDistancia < distancias[destino]) {
        distancias[destino] = nuevaDistancia;
        previos[destino] = actual;
      }
    }
  }

  return { distancias, previos, operaciones };
}

/**
 * Reconstruye el camino origen → destino siguiendo los "previos" hacia atrás
 * desde el destino hasta llegar al origen (cuyo previo es null). O(V).
 * Antes de usarla, verificar que distancias[destino] no sea Infinity: un nodo
 * inalcanzable también tiene previo null y devolvería solo [destino].
 */
export function reconstruirCamino(previos, destino) {
  if (!(destino in previos)) {
    throw errorHttp(404, `La comuna "${destino}" no existe en el mapa`);
  }

  const camino = [];
  let nodo = destino;
  while (nodo !== null) {
    camino.push(nodo);
    nodo = previos[nodo];
  }
  return camino.reverse(); // se armó de destino a origen; se invierte
}
