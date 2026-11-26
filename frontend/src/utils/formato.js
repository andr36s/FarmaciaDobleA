// Formatos para mostrar números y fechas en español de Colombia.

const pesosCOP = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});
const numero = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });

export const pesos = (valor) => pesosCOP.format(valor ?? 0);
export const km = (valor) => `${numero.format(valor ?? 0)} km`;
export const litros = (valor) => `${numero.format(valor ?? 0)} L`;
export const entero = (valor) => numero.format(valor ?? 0);

export const fechaHora = (valor) =>
  new Date(valor).toLocaleString("es-CO", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Fecha corta para tablas: "29/9 21:06". */
export const fechaCorta = (valor) => {
  const f = new Date(valor);
  const hh = String(f.getHours()).padStart(2, "0");
  const mm = String(f.getMinutes()).padStart(2, "0");
  return `${f.getDate()}/${f.getMonth() + 1} ${hh}:${mm}`;
};

export const hora = (valor) =>
  new Date(valor).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** Espera ms milisegundos (para dar tiempo a las animaciones). */
export const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

// Nombre legible de cada módulo de Calidad (el backend usa ids sin tildes).
const NOMBRES_MODULO = {
  clientes: "Clientes",
  categorias: "Categorías",
  productos: "Productos",
  usuarios: "Usuarios",
  transacciones: "Transacciones",
  pedidos: "Pedidos",
};
export const nombreModulo = (modulo) => NOMBRES_MODULO[modulo] ?? modulo;
