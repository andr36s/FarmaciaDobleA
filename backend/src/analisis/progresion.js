// ── Progresión aritmética: programa de fidelización ──────────────
// Un cliente pide a₁ productos la primera semana y cada semana d más:
//   término n:        aₙ = a₁ + (n − 1)·d
//   acumulado a n:    Sₙ = n·(a₁ + aₙ) / 2
// Ejemplo a₁ = 2, d = 2: 2, 4, 6, 8, … (acumulado 2, 6, 12, 20, …)

import { errorHttp } from "../utils/errorHttp.js";

// Descuentos por nivel: el 1.er límite da 5 %, el 2.º 10 %, el 3.º 15 %, …
const DESCUENTO_BASE = 5;
// Tope de filas de la tabla, para no generar tablas gigantes con datos extremos.
const MAX_SEMANAS_TABLA = 520; // 10 años

export function terminoN(a1, d, n) {
  return a1 + (n - 1) * d;
}

export function acumuladoN(a1, d, n) {
  return (n * (a1 + terminoN(a1, d, n))) / 2;
}

/**
 * Primera semana en que el TÉRMINO alcanza el límite L.
 * Despejando aₙ ≥ L:  n ≥ (L − a₁)/d + 1  →  n = ⌈(L − a₁)/d⌉ + 1.  O(1).
 */
export function semanaPorTermino(a1, d, limite) {
  if (limite <= a1) return 1;
  return Math.ceil((limite - a1) / d) + 1;
}

/**
 * Primera semana en que el ACUMULADO alcanza el límite L.
 * Sₙ ≥ L es una ecuación cuadrática: (d/2)·n² + (a₁ − d/2)·n − L ≥ 0.
 * Se toma la raíz positiva y se redondea hacia arriba. O(1).
 * Luego se ajusta ±1 para corregir posibles errores de coma flotante.
 */
export function semanaPorAcumulado(a1, d, limite) {
  const A = d / 2;
  const B = a1 - d / 2;
  const raiz = (-B + Math.sqrt(B * B + 4 * A * limite)) / (2 * A);
  let n = Math.max(1, Math.ceil(raiz));
  while (n > 1 && acumuladoN(a1, d, n - 1) >= limite) n--;
  while (acumuladoN(a1, d, n) < limite) n++;
  return n;
}

/**
 * @param {number} a1 productos de la semana 1 (> 0)
 * @param {number} d  incremento semanal (> 0)
 * @param {number[]} limites umbrales de productos (ej. [42, 72, 120])
 */
export function progresion(a1, d, limites) {
  if (!(a1 > 0) || !(d > 0)) {
    throw errorHttp(400, "a1 y d deben ser números mayores que 0");
  }
  if (!limites.length || limites.some((l) => !(l > 0))) {
    throw errorHttp(400, "Los límites deben ser números mayores que 0");
  }

  const ordenados = [...limites].sort((x, y) => x - y);

  const beneficios = ordenados.map((limite, i) => {
    const semanaTermino = semanaPorTermino(a1, d, limite);
    const semanaAcumulado = semanaPorAcumulado(a1, d, limite);
    return {
      limite,
      descuento: DESCUENTO_BASE * (i + 1), // en %
      semanaTermino,
      terminoEnEsaSemana: terminoN(a1, d, semanaTermino),
      semanaAcumulado,
      acumuladoEnEsaSemana: acumuladoN(a1, d, semanaAcumulado),
      formula: `n = ⌈(${limite} − ${a1}) / ${d}⌉ + 1 = ${semanaTermino}`,
    };
  });

  // Tabla semana a semana hasta que el término alcanza el último límite.
  const semanasTabla = Math.min(beneficios.at(-1).semanaTermino, MAX_SEMANAS_TABLA);
  const tabla = [];
  for (let n = 1; n <= semanasTabla; n++) {
    tabla.push({ semana: n, termino: terminoN(a1, d, n), acumulado: acumuladoN(a1, d, n) });
  }

  return {
    a1,
    d,
    formulaTermino: `aₙ = ${a1} + (n − 1)·${d}`,
    formulaAcumulado: "Sₙ = n·(a₁ + aₙ) / 2",
    beneficios,
    tabla,
    tablaRecortada: beneficios.at(-1).semanaTermino > MAX_SEMANAS_TABLA,
  };
}
