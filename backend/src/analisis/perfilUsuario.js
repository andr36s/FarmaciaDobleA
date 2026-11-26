// ── Perfiles de usuario con Simple Statistics ────────────────────
// Dueño: Solorzano. Contrato: docs/CONTRATOS.md §5.
//
// Para cada usuario se resume el historial de montos de sus transacciones:
//   media, desviación estándar, cuartiles Q1, Q2 (mediana), Q3 e IQR = Q3 − Q1
//   límites de Tukey: [Q1 − 1,5·IQR , Q3 + 1,5·IQR]
// Un monto fuera de esos límites es ATÍPICO para ESE usuario: 300.000 puede
// ser normal para uno y muy raro para otro que siempre paga 20.000.
//
// También se mide en sus facturas (como cliente, o como empleado que las emite):
//   tasaAnulaciones = anuladas / facturas · tasaDescuentos = con descuento / facturas
//
// score de riesgo (0 a 100), suma de cuatro señales que se saturan en un umbral:
//   30 · min(1, atípicas/n ÷ 10 %)   + 30 · min(1, anomalías/n ÷ 10 %)
// + 25 · min(1, tasaAnulaciones ÷ 10 %) + 15 · min(1, tasaDescuentos ÷ 30 %)

import { mean, sampleStandardDeviation, quantile } from "simple-statistics";
import Transaccion from "../models/Transaccion.js";
import Anomalia from "../models/Anomalia.js";
import Factura from "../models/Factura.js";
import Usuario from "../models/Usuario.js";

export const MINIMO_TRANSACCIONES = 5; // con menos datos los cuartiles no dicen nada
export const MINIMO_FACTURAS = 20;
export const UMBRAL_ANULACIONES = 0.08; // 8 % de las facturas emitidas
const DIAS_ALERTA_MONTO = 7;
const MS_DIA = 24 * 60 * 60 * 1000;

const r2 = (x) => (x === null || x === undefined ? null : Math.round(x * 100) / 100);
const tasa = (parte, total) => (total > 0 ? parte / total : 0);

/**
 * Estadísticos de una lista de montos (función pura, probada sin Mongo).
 * Con menos de 2 valores la desviación no existe y se devuelve null.
 */
export function estadisticosMontos(valores) {
  const n = valores.length;
  if (n === 0) {
    return { n: 0, media: null, desviacion: null, q1: null, q2: null, q3: null, iqr: null, limiteInferior: null, limiteSuperior: null };
  }
  const [q1, q2, q3] = quantile(valores, [0.25, 0.5, 0.75]);
  const iqr = q3 - q1;
  return {
    n,
    media: r2(mean(valores)),
    desviacion: n >= 2 ? r2(sampleStandardDeviation(valores)) : null,
    q1: r2(q1),
    q2: r2(q2),
    q3: r2(q3),
    iqr: r2(iqr),
    limiteInferior: r2(q1 - 1.5 * iqr),
    limiteSuperior: r2(q3 + 1.5 * iqr),
  };
}

/** Score de riesgo de 0 a 100 (ver la fórmula arriba). */
export function calcularScore({ n, atipicas, anomalias, tasaAnulaciones, tasaDescuentos }) {
  const senal = (valor, umbral) => Math.min(1, valor / umbral);
  return Math.round(
    30 * senal(tasa(atipicas, n), 0.1) +
      30 * senal(tasa(anomalias, n), 0.1) +
      25 * senal(tasaAnulaciones, 0.1) +
      15 * senal(tasaDescuentos, 0.3)
  );
}

/**
 * Perfil completo a partir de los datos ya agrupados de un usuario.
 * @param {string} email
 * @param {number[]} valores montos de sus transacciones
 * @param {{ facturas: number, anuladas: number, conDescuento: number }} facturas
 * @param {number} anomalias anomalías registradas a su nombre
 */
export function construirPerfil(email, valores, facturas = {}, anomalias = 0, rol = null) {
  const est = estadisticosMontos(valores);
  const atipicas =
    est.n >= MINIMO_TRANSACCIONES ? valores.filter((v) => v < est.limiteInferior || v > est.limiteSuperior).length : 0;
  const totalFacturas = facturas.facturas ?? 0;
  const r4 = (x) => Math.round(x * 10000) / 10000; // tasas con 4 decimales (0,1053 = 10,53 %)
  const tasaAnulaciones = r4(tasa(facturas.anuladas ?? 0, totalFacturas));
  const tasaDescuentos = r4(tasa(facturas.conDescuento ?? 0, totalFacturas));
  return {
    email,
    rol,
    ...est,
    atipicas,
    anomalias,
    facturas: totalFacturas,
    tasaAnulaciones,
    tasaDescuentos,
    score: calcularScore({ n: est.n, atipicas, anomalias, tasaAnulaciones, tasaDescuentos }),
  };
}

/**
 * Carga todo una sola vez y arma el perfil de cada correo conocido:
 * los que tienen transacciones y los usuarios del sistema. O(T + F + A).
 */
export async function construirPerfiles() {
  const [transacciones, anomalias, facturasCliente, facturasEmpleado, usuarios] = await Promise.all([
    Transaccion.find({}, { user: 1, value: 1, date: 1 }).lean(),
    Anomalia.aggregate([{ $group: { _id: "$usuario", n: { $sum: 1 } } }]),
    Factura.aggregate([
      {
        $group: {
          _id: "$usuarioEmail",
          facturas: { $sum: 1 },
          anuladas: { $sum: { $cond: ["$anulada", 1, 0] } },
          conDescuento: { $sum: { $cond: [{ $gt: ["$descuento", 0] }, 1, 0] } },
        },
      },
    ]),
    Factura.aggregate([
      { $match: { empleadoId: { $ne: null } } },
      {
        $group: {
          _id: "$empleadoId",
          facturas: { $sum: 1 },
          anuladas: { $sum: { $cond: ["$anulada", 1, 0] } },
          conDescuento: { $sum: { $cond: [{ $gt: ["$descuento", 0] }, 1, 0] } },
        },
      },
    ]),
    Usuario.find({}, { email: 1, rol: 1 }).lean(),
  ]);

  const montos = new Map(); // email → [valores]
  const recientes = new Map(); // email → transacciones de los últimos días (para alertas)
  const desde = Date.now() - DIAS_ALERTA_MONTO * MS_DIA;
  for (const t of transacciones) {
    const email = t.user.toLowerCase();
    if (!montos.has(email)) montos.set(email, []);
    montos.get(email).push(t.value);
    if (new Date(t.date).getTime() >= desde) {
      if (!recientes.has(email)) recientes.set(email, []);
      recientes.get(email).push(t.value);
    }
  }

  const anomaliasPorEmail = new Map(anomalias.map((a) => [String(a._id).toLowerCase(), a.n]));
  const facturasPorEmail = new Map(facturasCliente.map((f) => [f._id, f]));
  const facturasPorEmpleado = new Map(facturasEmpleado.map((f) => [String(f._id), f]));
  const rolPorEmail = new Map(usuarios.map((u) => [u.email, u]));

  const correos = new Set([...montos.keys(), ...usuarios.map((u) => u.email)]);
  const perfiles = new Map();
  for (const email of correos) {
    const usuario = rolPorEmail.get(email);
    // Un empleado se evalúa por las facturas que EMITE; los demás, por las suyas.
    const facturas =
      usuario?.rol === "empleado" ? facturasPorEmpleado.get(String(usuario._id)) : facturasPorEmail.get(email);
    perfiles.set(email, {
      ...construirPerfil(email, montos.get(email) ?? [], facturas ?? {}, anomaliasPorEmail.get(email) ?? 0, usuario?.rol ?? null),
      recientes: recientes.get(email) ?? [],
    });
  }
  return perfiles;
}

/** Quita el campo interno "recientes" antes de responder. */
const publico = ({ recientes, ...perfil }) => perfil; // eslint-disable-line no-unused-vars

export async function listarPerfiles() {
  const perfiles = [...(await construirPerfiles()).values()].map(publico);
  return perfiles.sort((a, b) => b.score - a.score || b.n - a.n);
}

export async function perfilDe(email) {
  const perfil = (await construirPerfiles()).get(String(email).trim().toLowerCase());
  return perfil ? publico(perfil) : null;
}

/**
 * Alertas a partir de los perfiles (se calculan al consultar, no se guardan):
 *   ATIPICO_MONTO          una transacción de los últimos 7 días supera el
 *                          límite superior de Tukey del propio usuario
 *   ANULACIONES_EXCESIVAS  un empleado anula más del 8 % de lo que factura
 */
export function alertasDePerfiles(perfiles) {
  const alertas = [];
  for (const p of perfiles) {
    if (p.n >= MINIMO_TRANSACCIONES && p.recientes.length) {
      const mayor = Math.max(...p.recientes);
      if (mayor > p.limiteSuperior) {
        alertas.push({ email: p.email, tipo: "ATIPICO_MONTO", valor: mayor, umbral: p.limiteSuperior });
      }
    }
    if (p.rol === "empleado" && p.facturas >= MINIMO_FACTURAS && p.tasaAnulaciones > UMBRAL_ANULACIONES) {
      alertas.push({ email: p.email, tipo: "ANULACIONES_EXCESIVAS", valor: p.tasaAnulaciones, umbral: UMBRAL_ANULACIONES });
    }
  }
  return alertas.sort((a, b) => a.tipo.localeCompare(b.tipo) || b.valor - a.valor);
}

export async function alertas() {
  return alertasDePerfiles([...(await construirPerfiles()).values()]);
}
