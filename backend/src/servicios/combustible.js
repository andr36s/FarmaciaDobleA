// ── Cálculo de combustible de un recorrido ───────────────────────
//   litros = km / rendimientoKmL        (ej. 14.4 km / 35 km/L = 0.41 L)
//   costo  = litros × precioLitroCOP    (ej. 0.4114 L × 4300 = $1.769)
// Complejidad: O(1), son dos operaciones aritméticas.

import { errorHttp } from "../utils/errorHttp.js";

/**
 * @param {number} km             distancia recorrida
 * @param {number} rendimientoKmL kilómetros que recorre el vehículo con 1 litro
 * @param {number} precioLitroCOP precio del litro de gasolina en pesos
 * @returns {{ litros: number, costo: number }} litros a 2 decimales y costo en pesos enteros
 */
export function calcularCombustible(km, rendimientoKmL, precioLitroCOP) {
  if (!(rendimientoKmL > 0)) {
    throw errorHttp(400, "El rendimiento (km/L) debe ser mayor que 0");
  }
  if (km < 0 || precioLitroCOP < 0) {
    throw errorHttp(400, "La distancia y el precio del litro no pueden ser negativos");
  }

  const litros = km / rendimientoKmL;
  // El costo se calcula con los litros SIN redondear para no acumular error;
  // solo se redondea el resultado final que se muestra.
  const costo = litros * precioLitroCOP;

  return {
    litros: Math.round(litros * 100) / 100,
    costo: Math.round(costo),
  };
}
