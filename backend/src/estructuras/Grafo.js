// ── Grafo NO dirigido y ponderado (lista de adyacencia) ──────────
// Cada comuna es un nodo; cada vía entre comunas es una arista con peso en km.
//
// Lista de adyacencia con Map: a cada nodo le corresponde el arreglo
// de sus vecinos directos con la distancia hasta cada uno.
//
//   "candelaria" → [ { destino: "aranjuez", km: 3 }, { destino: "poblado", km: 4.5 }, ... ]
//   "poblado"    → [ { destino: "candelaria", km: 4.5 }, ... ]
//
// Ocupa O(V + E) memoria (V = nodos, E = aristas). Una matriz de adyacencia
// ocuparía O(V²), desperdiciando espacio en un mapa donde cada comuna solo
// conecta con unas pocas.

export default class Grafo {
  constructor() {
    this.adyacencia = new Map();
  }

  /** Registra un nodo sin vecinos (si ya existe, no hace nada). O(1). */
  agregarNodo(id) {
    if (!this.adyacencia.has(id)) {
      this.adyacencia.set(id, []);
    }
  }

  /**
   * Agrega una arista NO dirigida: se registra en ambos sentidos,
   * porque la moto puede ir de A a B y de B a A por la misma vía. O(1).
   */
  agregarArista(origen, destino, km) {
    if (!this.adyacencia.has(origen) || !this.adyacencia.has(destino)) {
      throw new Error(`No se puede crear la vía ${origen}-${destino}: alguna comuna no existe`);
    }
    this.adyacencia.get(origen).push({ destino, km });
    this.adyacencia.get(destino).push({ destino: origen, km });
  }

  /** Vecinos directos de un nodo con su distancia. O(1) (devuelve la lista ya guardada). */
  vecinos(id) {
    return this.adyacencia.get(id) ?? [];
  }

  /** Lista de ids de todos los nodos. O(V). */
  nodos() {
    return [...this.adyacencia.keys()];
  }

  /** O(1). */
  tieneNodo(id) {
    return this.adyacencia.has(id);
  }
}
