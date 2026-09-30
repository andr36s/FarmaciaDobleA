// ── Ventana deslizante por usuario ───────────────────────────────
// Sirve para detectar ráfagas: "¿cuántas transacciones hizo este usuario en
// los últimos N segundos?". Para cada usuario se guarda la lista de sus
// timestamps (ms) ORDENADA de menor a mayor:
//
//   ventanas: Map {
//     "ana@correo.com"  → [t1, t2, t3]
//     "luis@correo.com" → [t7]
//   }
//
// La ventana "se desliza" con cada transacción nueva: su final es el
// timestamp más reciente del usuario y su inicio queda N segundos antes.
// Todo lo que quede antes del inicio se descarta, por eso el arreglo de cada
// usuario solo contiene las transacciones de la ventana actual (pocas).
//
//        ventana de 3 s
//     |◄─────────────────►|
//  t1   t2      t3   t4   t5          → t1 queda fuera y se elimina
//  ──────────────────────────► tiempo
//
// Complejidad (k = transacciones del usuario dentro de la ventana, que es
// pequeño porque la ventana dura pocos segundos):
//   agregar                O(k) en el peor caso, O(1) si llegan en orden
//   limpiarFueraDeVentana  O(k)
//   contarEnVentana        O(1)
//   obtenerTransacciones   O(k) (devuelve una copia)
// Buscar al usuario en el Map es O(1) en promedio.

export default class VentanaDeslizante {
  /** @param {number} ventanaSegundos duración de la ventana (por defecto 3 s) */
  constructor(ventanaSegundos = 3) {
    if (!(ventanaSegundos > 0)) {
      throw new Error("La ventana debe durar más de 0 segundos");
    }
    this.ventanaMs = ventanaSegundos * 1000;
    this.ventanas = new Map(); // email → [timestamps en ms, ordenados]
  }

  /**
   * Registra una transacción del usuario. Se inserta en orden: normalmente
   * llega la más reciente y queda al final sin mover nada (O(1)); si llega
   * una atrasada, se desplazan las mayores una posición (O(k)).
   */
  agregar(user, timestamp) {
    const ms = timestamp instanceof Date ? timestamp.getTime() : Number(timestamp);
    if (!this.ventanas.has(user)) this.ventanas.set(user, []);
    const lista = this.ventanas.get(user);

    let i = lista.length;
    while (i > 0 && lista[i - 1] > ms) {
      lista[i] = lista[i - 1]; // corre una posición a la derecha
      i--;
    }
    lista[i] = ms;
  }

  /**
   * Elimina los timestamps que quedaron fuera de la ventana. La referencia es
   * el timestamp más reciente del usuario (el último de la lista): se conservan
   * los que están a lo sumo ventanaMs antes de él. Devuelve cuántos eliminó.
   */
  limpiarFueraDeVentana(user, ventanaMs = this.ventanaMs) {
    const lista = this.ventanas.get(user);
    if (!lista || lista.length === 0) return 0;

    const inicio = lista[lista.length - 1] - ventanaMs;
    // Como la lista está ordenada, los viejos están todos al principio.
    let viejos = 0;
    while (viejos < lista.length && lista[viejos] < inicio) viejos++;
    lista.splice(0, viejos);
    return viejos;
  }

  /** Cantidad de transacciones del usuario guardadas en su ventana. O(1). */
  contarEnVentana(user) {
    return this.ventanas.get(user)?.length ?? 0;
  }

  /** Copia de los timestamps del usuario en su ventana (del más viejo al más nuevo). */
  obtenerTransacciones(user) {
    return [...(this.ventanas.get(user) ?? [])];
  }

  /** Olvida todos los usuarios (lo usa el seed antes de reprocesar). */
  vaciar() {
    this.ventanas.clear();
  }
}
