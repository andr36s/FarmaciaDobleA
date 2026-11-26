// ── Benchmark de TIEMPOS (ms) de los ordenamientos ───────────────
// Dueño: Solorzano. Contrato: docs/CONTRATOS.md §5.
//
// Para cada n se genera UNA lista de enteros aleatorios (0 a 999, como
// montos en miles de pesos) y todos los algoritmos ordenan la misma lista.
// Cada algoritmo corre 5 veces y se reporta la MEDIANA: no le afectan una
// corrida lenta por el recolector de basura ni una muy rápida por caché.
// (Si un algoritmo ya gastó 1,5 s, se queda con las corridas que lleve.)
// Los O(n²) se omiten para n > 10.000: con 20.000 burbuja ya tarda ~8 s y,
// mientras mide, el servidor no atiende a nadie más.

import os from "node:os";
import { ALGORITMOS_ORDENAMIENTO } from "./ordenamientos.js";

export const TAMANOS_TIEMPOS = [1000, 5000, 10000];
export const N_MAXIMO_TIEMPOS = 200000;
export const LIMITE_CUADRATICO = 10000;
const CORRIDAS = 5;
const PRESUPUESTO_MS = 1500; // tiempo máximo de repeticiones por algoritmo y n
const RANGO_VALORES = 1000;

/** Mediana de una lista de números. */
export function mediana(valores) {
  const orden = [...valores].sort((a, b) => a - b);
  const medio = orden.length >> 1;
  return orden.length % 2 ? orden[medio] : (orden[medio - 1] + orden[medio]) / 2;
}

function listaAleatoria(n) {
  const lista = new Array(n);
  for (let i = 0; i < n; i++) lista[i] = Math.floor(Math.random() * RANGO_VALORES);
  return lista;
}

/** Comprueba que el resultado quedó ordenado (detecta errores del algoritmo). */
function estaOrdenada(lista) {
  for (let i = 1; i < lista.length; i++) if (lista[i - 1] > lista[i]) return false;
  return true;
}

let ultimo = null; // último resultado, para el panel

/**
 * @param {number[]} tamanos
 * @returns {{ filas: { n, algoritmo, nombre, complejidad, ms, ops, omitido }[], entorno, fecha }}
 */
export function benchmarkTiempos(tamanos = TAMANOS_TIEMPOS) {
  const filas = [];
  for (const n of tamanos) {
    const lista = listaAleatoria(n);

    for (const alg of ALGORITMOS_ORDENAMIENTO) {
      if (alg.cuadratico && n > LIMITE_CUADRATICO) {
        filas.push({ n, algoritmo: alg.id, nombre: alg.nombre, complejidad: alg.complejidad, ms: null, ops: null, omitido: true });
        continue;
      }
      const tiempos = [];
      let ops = 0;
      for (let corrida = 0; corrida < CORRIDAS; corrida++) {
        const inicio = performance.now();
        const { resultado, operaciones } = alg.fn(lista);
        tiempos.push(performance.now() - inicio);
        ops = operaciones;
        if (corrida === 0 && !estaOrdenada(resultado)) throw new Error(`${alg.nombre} no ordenó la lista`);
        // Mientras mide, Node no atiende otras peticiones: un algoritmo lento
        // (burbuja con n = 10.000 tarda ~2 s) no repite más allá de 1,5 s.
        if (tiempos.reduce((s, t) => s + t, 0) > PRESUPUESTO_MS) break;
      }
      filas.push({
        n,
        algoritmo: alg.id,
        nombre: alg.nombre,
        complejidad: alg.complejidad,
        ms: Math.round(mediana(tiempos) * 1000) / 1000,
        ops,
        corridas: tiempos.length,
        omitido: false,
      });
    }

    // Referencia: el sort nativo de JavaScript (TimSort en V8), O(n log n).
    const tiempos = [];
    for (let corrida = 0; corrida < CORRIDAS; corrida++) {
      const copia = [...lista];
      const inicio = performance.now();
      copia.sort((a, b) => a - b);
      tiempos.push(performance.now() - inicio);
    }
    filas.push({
      n,
      algoritmo: "nativo",
      nombre: "Array.sort (referencia)",
      complejidad: "O(n log n)",
      ms: Math.round(mediana(tiempos) * 1000) / 1000,
      ops: null,
      omitido: false,
    });
  }

  ultimo = {
    filas,
    corridas: CORRIDAS,
    rangoValores: RANGO_VALORES,
    entorno: { node: process.version, cpu: os.cpus()[0]?.model?.trim() ?? "desconocido", nucleos: os.cpus().length },
    fecha: new Date().toISOString(),
  };
  return ultimo;
}

/** Último benchmark ejecutado (o null si no se ha corrido desde que arrancó el servidor). */
export function ultimoBenchmark() {
  return ultimo;
}
