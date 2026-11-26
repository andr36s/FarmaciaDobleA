// Textos compartidos por las páginas de Transacciones y Seguridad.

export const METODOS_PAGO = ["Tarjeta", "Efectivo", "Nequi", "Daviplata"];

export const ESTADOS_TXN = [
  { valor: "", texto: "Todos" },
  { valor: "procesada", texto: "Procesadas" },
  { valor: "sospechosa", texto: "Sospechosas" },
  { valor: "rechazada", texto: "Rechazadas" },
];

export const ESTADOS_ANOMALIA = [
  { valor: "", texto: "Todas" },
  { valor: "abierta", texto: "Abiertas" },
  { valor: "revisada", texto: "Revisadas" },
  { valor: "descartada", texto: "Descartadas" },
];

export const TIPOS_ANOMALIA = {
  HASH_INVALIDO: { texto: "Hash inválido", icono: "xCirculo" },
  POSIBLE_FRAUDE: { texto: "Posible fraude", icono: "rayo" },
  LIMITE_HORARIO: { texto: "Límite horario", icono: "alerta" },
};

/** Explicación en lenguaje sencillo de por qué se generó una anomalía. */
export function explicarAnomalia(a) {
  if (a.tipo === "HASH_INVALIDO") {
    return "La firma HMAC no coincide con los datos: la transacción pudo ser alterada en el camino.";
  }
  if (a.tipo === "POSIBLE_FRAUDE") {
    return `${a.cantidad_transacciones} transacciones del mismo usuario en ${a.ventana_segundos} s (ventana deslizante).`;
  }
  return `${a.cantidad_transacciones} transacciones del usuario en la misma franja horaria: supera el máximo permitido.`;
}

/** "a1b2c3d4…e5f6" para mostrar un hash largo sin ocupar toda la fila. */
export const hashCorto = (hash) => (hash ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : "—");
