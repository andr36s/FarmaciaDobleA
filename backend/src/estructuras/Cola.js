// ── Cola (FIFO: el primero en entrar es el primero en salir) ─────
// Se implementa con un OBJETO y dos índices en lugar de un arreglo con
// Array.shift(), porque shift() reubica todos los elementos restantes y
// cuesta O(n). Con índices, sacar el frente es solo mover "cabeza": O(1).
//
//   elementos: { 5: pedidoA, 6: pedidoB, 7: pedidoC }
//                ▲ cabeza = 5                  ▲ cola = 8 (siguiente posición libre)
//
// Cantidad de elementos = cola - cabeza.

export default class Cola {
  constructor() {
    this.elementos = {};
    this.cabeza = 0; // índice del elemento que está al frente
    this.cola = 0; // índice donde se insertará el próximo elemento
  }

  /** Agrega un elemento al final. O(1): una asignación y un incremento. */
  encolar(elemento) {
    this.elementos[this.cola] = elemento;
    this.cola++;
  }

  /**
   * Saca y devuelve el elemento del frente (o null si está vacía).
   * O(1): no se mueve ningún otro elemento, solo avanza "cabeza".
   */
  desencolar() {
    if (this.estaVacia()) return null;
    const elemento = this.elementos[this.cabeza];
    delete this.elementos[this.cabeza]; // libera la referencia
    this.cabeza++;

    // Si quedó vacía, se reinician los índices para que no crezcan sin límite.
    if (this.estaVacia()) {
      this.cabeza = 0;
      this.cola = 0;
    }
    return elemento;
  }

  /** Devuelve el elemento del frente sin sacarlo (o null). O(1). */
  frente() {
    return this.estaVacia() ? null : this.elementos[this.cabeza];
  }

  /** O(1). */
  estaVacia() {
    return this.tamano() === 0;
  }

  /** O(1): la diferencia entre los dos índices. */
  tamano() {
    return this.cola - this.cabeza;
  }

  /** Copia los elementos en orden, del frente al final. O(n). */
  toArray() {
    const resultado = [];
    for (let i = this.cabeza; i < this.cola; i++) {
      resultado.push(this.elementos[i]);
    }
    return resultado;
  }

  /**
   * Vuelve a poner un elemento en el FRENTE de la cola. O(1): retrocede "cabeza".
   *
   * EXCEPCIÓN CONTROLADA AL FIFO: una cola normal no permite esto. Solo la usa
   * el despacho, en dos casos: (1) "deshacer": si se atendió o canceló un
   * pedido por error, recupera el primer lugar que ya tenía, no se va al final;
   * (2) si atender o cancelar fallan al guardar en la BD, el pedido que ya se
   * había desencolado vuelve a su lugar. (Los índices pueden quedar negativos; como
   * "elementos" es un objeto, eso no es problema.)
   */
  devolverAlFrente(elemento) {
    this.cabeza--;
    this.elementos[this.cabeza] = elemento;
  }
}
