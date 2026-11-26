// ── Reglas de calidad de datos (funciones puras) ─────────────────
// Dueño: Solorzano. Contrato: docs/CONTRATOS.md §5.
//
// Cada función recibe un valor y devuelve { valor, problema }:
//   valor     → la versión limpia (o null si no se puede corregir)
//   problema  → null si estaba bien, o { tipo, corregible }
// Tipos: "vacio" | "formato" | "duplicado" | "fuera_de_rango" | "no_normalizado"
//   no_normalizado: el dato es correcto pero mal escrito (espacios, mayúsculas)
//                   → se corrige solo.
//   formato:        no cumple la forma esperada; a veces se puede rescatar
//                   (teléfono con guiones) y a veces no (teléfono de 5 dígitos).

const PALABRAS_MENORES = new Set(["de", "del", "la", "las", "los", "y"]);
export const METODOS_CANONICOS = ["Tarjeta", "Efectivo", "Nequi", "Daviplata", "Débito", "Transferencia"];
export const VALOR_MAXIMO_TXN = 20_000_000; // COP: más que esto en una farmacia es un error de digitación

const ok = (valor) => ({ valor, problema: null });
const mal = (tipo, valor = null) => ({ valor, problema: { tipo, corregible: valor !== null } });
/** Quita tildes y pasa a minúsculas para comparar ("Débito" = "debito"). */
export const sinTildes = (texto) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** "  maría   fernanda DE la  hoz " → "María Fernanda de la Hoz". */
export function nombrePersona(texto) {
  const limpio = String(texto ?? "").trim().replace(/\s+/g, " ");
  if (!limpio) return mal("vacio");
  const normal = limpio
    .toLowerCase()
    .split(" ")
    .map((p, i) => (i > 0 && PALABRAS_MENORES.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");
  return normal === texto ? ok(texto) : mal("no_normalizado", normal);
}

/** Celular colombiano: 10 dígitos que empiezan por 3 → "3XX XXX XXXX". */
export function telefono(texto) {
  const original = String(texto ?? "");
  if (!original.trim()) return mal("vacio");
  let digitos = original.replace(/\D/g, "");
  if (digitos.length === 12 && digitos.startsWith("57")) digitos = digitos.slice(2); // +57
  if (digitos.length !== 10 || !digitos.startsWith("3")) return mal("formato"); // no se puede adivinar
  const normal = `${digitos.slice(0, 3)} ${digitos.slice(3, 6)} ${digitos.slice(6)}`;
  return normal === original ? ok(original) : mal("no_normalizado", normal);
}

/** Id de comuna: debe existir en el grafo. " Laureles " → "laureles". */
export function comuna(texto, comunasValidas) {
  const original = String(texto ?? "");
  const normal = original.trim().toLowerCase();
  if (!normal) return mal("vacio");
  if (!comunasValidas.has(normal)) return mal("formato");
  return normal === original ? ok(original) : mal("no_normalizado", normal);
}

/** Correo: sin espacios y en minúsculas. */
export function email(texto) {
  const original = String(texto ?? "");
  const normal = original.trim().toLowerCase();
  if (!normal) return mal("vacio");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normal)) return mal("formato");
  return normal === original ? ok(original) : mal("no_normalizado", normal);
}

/** "nequi", "NEQUI ", "debito" → "Nequi", "Nequi", "Débito". */
export function metodoPago(texto) {
  const original = String(texto ?? "");
  if (!original.trim()) return mal("vacio");
  const canonico = METODOS_CANONICOS.find((m) => sinTildes(m) === sinTildes(original.trim()));
  if (!canonico) return mal("formato");
  return canonico === original ? ok(original) : mal("no_normalizado", canonico);
}

/** IPv4 opcional: vacía está bien; mal escrita se borra (no se puede adivinar). */
export function ip(texto) {
  const original = String(texto ?? "");
  if (!original) return ok(original);
  const partes = original.split(".");
  const valida = partes.length === 4 && partes.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255);
  return valida ? ok(original) : mal("formato", "");
}

/** Número dentro de [minimo, maximo]. No se corrige: no se sabe cuál era el valor real. */
export function rango(valor, minimo, maximo) {
  const n = Number(valor);
  if (!Number.isFinite(n) || n < minimo || n > maximo) return mal("fuera_de_rango");
  return ok(n);
}

/**
 * Marca como duplicados los registros cuya llave ya apareció antes
 * (se conserva el primero). Recorrido único con un Set: O(n).
 * @returns {Set<number>} índices de los duplicados
 */
export function duplicados(registros, llave) {
  const vistos = new Set();
  const repetidos = new Set();
  registros.forEach((r, i) => {
    const k = llave(r);
    if (vistos.has(k)) repetidos.add(i);
    else vistos.add(k);
  });
  return repetidos;
}
