// ── Pila (LIFO: el último en entrar es el primero en salir) ──────
// Se usa para el historial de acciones del despacho: "deshacer" siempre
// revierte la acción MÁS RECIENTE, que es la que está en el tope.
//
// Implementada con un objeto y un contador "tope" (misma idea que la Cola):
//
//   elementos: { 0: accion1, 1: accion2, 2: accion3 }
//                                       ▲ tope = 3 (siguiente posición libre)

export default class Pila {
  constructor() {
    this.elementos = {};
    this.tope = 0; // cantidad de elementos = índice de la próxima posición libre
  }

  /** Coloca un elemento en el tope. O(1). */
  push(elemento) {
    this.elementos[this.tope] = elemento;
    this.tope++;
  }

  /** Saca y devuelve el elemento del tope (o null si está vacía). O(1). */
  pop() {
    if (this.estaVacia()) return null;
    this.tope--;
    const elemento = this.elementos[this.tope];
    delete this.elementos[this.tope];
    return elemento;
  }

  /** Devuelve el elemento del tope sin sacarlo (o null). O(1). */
  peek() {
    return this.estaVacia() ? null : this.elementos[this.tope - 1];
  }

  /** O(1). */
  estaVacia() {
    return this.tope === 0;
  }

  /** O(1). */
  tamano() {
    return this.tope;
  }

  /**
   * Copia los elementos del TOPE a la BASE (el más reciente primero),
   * que es el orden natural para mostrar "últimas acciones". O(n).
   */
  toArray() {
    const resultado = [];
    for (let i = this.tope - 1; i >= 0; i--) {
      resultado.push(this.elementos[i]);
    }
    return resultado;
  }
}
