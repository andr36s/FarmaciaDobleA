// ── Cliente del microservicio de IA (Python + Keras) ─────────────
// Dueño: Solorzano. Contrato: docs/CONTRATOS.md §5.
//
//   Node (este archivo) ── POST /predecir ──► FastAPI 127.0.0.1:8000 (ml/servicio.py)
//
// Si el servicio no responde en ML_TIMEOUT_MS, la transacción queda con
// clasificacionIA = null y las tres reglas de la Actividad 3 siguen
// funcionando igual: la IA es una capa adicional, no un requisito.
//
// Cuando el modelo dice "fraudulenta" se crea una Anomalia IA_FRAUDE
// (nivel alto si la probabilidad es ≥ 0,9; medio si no) y la transacción
// pasa de "procesada" a "sospechosa".

import Transaccion from "../models/Transaccion.js";
import Anomalia from "../models/Anomalia.js";
import Pago from "../models/Pago.js";
import Factura from "../models/Factura.js";
import Pedido from "../models/Pedido.js";
import { ML_URL, ML_TIMEOUT_MS } from "../config/parametros.js";
import { errorHttp } from "../utils/errorHttp.js";
import { caracteristicasDe, caracteristicasLote } from "./caracteristicas.js";

const TIMEOUT_REENTRENAR_MS = 5 * 60 * 1000;
const MAXIMO_REALES = 3000; // ejemplos reales que se envían al reentrenar
const REGLAS_FRAUDE = ["POSIBLE_FRAUDE", "HASH_INVALIDO", "LIMITE_HORARIO", "ATIPICO_MONTO"];

/** Llama al microservicio; lanza 503 si no responde a tiempo. */
async function llamar(ruta, { metodo = "GET", cuerpo, timeout = ML_TIMEOUT_MS } = {}) {
  let respuesta;
  try {
    respuesta = await fetch(`${ML_URL}${ruta}`, {
      method: metodo,
      headers: cuerpo ? { "Content-Type": "application/json" } : undefined,
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw errorHttp(503, "El servicio de IA no responde. Ejecuta: cd ml && python servicio.py");
  }
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw errorHttp(respuesta.status === 409 ? 409 : 502, datos.detail ?? "Error del servicio de IA");
  return datos;
}

// ── ¿Está arriba el servicio? (se recuerda 30 s para no preguntar en cada pago) ──
let salud = { disponible: false, revisado: 0 };
export async function servicioDisponible() {
  if (Date.now() - salud.revisado < 30_000) return salud.disponible;
  try {
    const r = await llamar("/salud", { timeout: 800 });
    salud = { disponible: Boolean(r.modeloCargado), revisado: Date.now() };
  } catch {
    salud = { disponible: false, revisado: Date.now() };
  }
  return salud.disponible;
}

/** Canal de las transacciones que nacieron de un Pago (pago → factura → pedido). */
async function canalesDePagos(idTxns) {
  const pagos = await Pago.find({ idTxn: { $in: idTxns } }, { idTxn: 1, facturaNumero: 1 }).lean();
  if (!pagos.length) return new Map();
  const facturas = await Factura.find({ numero: { $in: pagos.map((p) => p.facturaNumero) } }, { numero: 1, pedidoCodigo: 1 }).lean();
  const pedidos = await Pedido.find({ codigo: { $in: facturas.map((f) => f.pedidoCodigo) } }, { codigo: 1, canal: 1 }).lean();
  const canalPedido = new Map(pedidos.map((p) => [p.codigo, p.canal]));
  const pedidoFactura = new Map(facturas.map((f) => [f.numero, f.pedidoCodigo]));
  return new Map(pagos.map((p) => [p.idTxn, canalPedido.get(pedidoFactura.get(p.facturaNumero)) ?? "externo"]));
}

/** Características de una transacción guardada, con el historial previo de su usuario. */
export async function caracteristicasDeTransaccion(txn) {
  const anteriores = await Transaccion.find(
    { user: txn.user, date: { $lt: txn.date } },
    { date: 1, value: 1, ip: 1 }
  )
    .sort({ date: 1 })
    .lean();
  const previo = {
    fechas: anteriores.map((t) => new Date(t.date).getTime()),
    valores: anteriores.map((t) => t.value),
    ips: new Set(anteriores.map((t) => t.ip).filter(Boolean)),
  };
  const canal = (await canalesDePagos([txn.idTxn])).get(txn.idTxn) ?? "externo";
  return caracteristicasDe(txn, previo, canal);
}

/** Guarda el resultado del modelo y, si es fraude, su anomalía. */
async function registrarResultado(txn, resultado, version) {
  const clasificacionIA = { probabilidad: resultado.probabilidad, clase: resultado.clase, version };
  const cambios = { clasificacionIA };
  if (resultado.clase === "fraudulenta" && txn.estado === "procesada") cambios.estado = "sospechosa";
  await Transaccion.updateOne({ _id: txn._id }, cambios);

  if (resultado.clase === "fraudulenta" && !(await Anomalia.exists({ transaccion_id: txn._id, tipo: "IA_FRAUDE" }))) {
    await Anomalia.create({
      transaccion_id: txn._id,
      tipo: "IA_FRAUDE",
      nivel: resultado.probabilidad >= 0.9 ? "alto" : "medio",
      cantidad_transacciones: 1,
      ventana_segundos: 0,
      usuario: txn.user,
    });
  }
  return { idTxn: txn.idTxn, ...clasificacionIA };
}

/** POST /api/ia/clasificar/:idTxn → clasifica (o reclasifica) una transacción. */
export async function clasificar(idTxn) {
  const txn = await Transaccion.findOne({ idTxn: Number(idTxn) }).lean();
  if (!txn) throw errorHttp(404, `No existe la transacción ${idTxn}`);
  const caracteristicas = await caracteristicasDeTransaccion(txn);
  const { resultados, version } = await llamar("/predecir", { metodo: "POST", cuerpo: { items: [caracteristicas] } });
  return { ...(await registrarResultado(txn, resultados[0], version)), caracteristicas };
}

/**
 * Se llama después de guardar cada transacción nueva. No lanza errores ni
 * hace esperar a quien envió el pago: si el servicio está caído, se omite.
 */
export async function clasificarEnSegundoPlano(transaccion) {
  try {
    if (await servicioDisponible()) await clasificar(transaccion.idTxn);
  } catch {
    // la clasificación es opcional: queda null y se puede hacer después
  }
}

/**
 * POST /api/ia/clasificar-pendientes: clasifica en un solo lote las
 * transacciones que aún no tienen resultado (las más recientes primero).
 */
export async function clasificarPendientes(limite = 500) {
  const pendientes = await Transaccion.find({ clasificacionIA: null }).sort({ date: -1 }).limit(limite).lean();
  if (!pendientes.length) return { clasificadas: 0, fraudulentas: 0 };

  // Historial de esos usuarios ordenado por fecha: un recorrido para todos.
  const usuarios = [...new Set(pendientes.map((t) => t.user))];
  const historial = await Transaccion.find({ user: { $in: usuarios } }).sort({ date: 1 }).lean();
  const canales = await canalesDePagos(historial.map((t) => t.idTxn));
  const porId = new Map(caracteristicasLote(historial, canales).map((c) => [c.idTxn, c]));
  const items = pendientes.map((t) => porId.get(t.idTxn));

  const { resultados, version } = await llamar("/predecir", {
    metodo: "POST",
    cuerpo: { items },
    timeout: Math.max(ML_TIMEOUT_MS, 15_000),
  });
  let fraudulentas = 0;
  for (let i = 0; i < pendientes.length; i++) {
    const r = await registrarResultado(pendientes[i], resultados[i], version);
    if (r.clase === "fraudulenta") fraudulentas++;
  }
  return { clasificadas: pendientes.length, fraudulentas };
}

/** GET /api/ia/metricas → métricas del modelo + estado del servicio. */
export async function metricas() {
  const [modelo, resumen] = await Promise.all([
    llamar("/metricas").catch(() => null),
    Transaccion.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          clasificadas: { $sum: { $cond: [{ $ne: ["$clasificacionIA", null] }, 1, 0] } },
          fraudulentas: { $sum: { $cond: [{ $eq: ["$clasificacionIA.clase", "fraudulenta"] }, 1, 0] } },
        },
      },
    ]),
  ]);
  return {
    disponible: modelo !== null,
    modelo,
    transacciones: resumen[0] ?? { total: 0, clasificadas: 0, fraudulentas: 0 },
  };
}

/**
 * POST /api/ia/reentrenar (admin): envía al servicio las transacciones
 * reales etiquetadas por las reglas (con anomalía de reglas = 1) para que
 * se sumen al dataset sintético, y espera a que termine el entrenamiento.
 */
export async function reentrenar() {
  const historial = await Transaccion.find().sort({ date: 1 }).lean();
  const recientes = historial.slice(-MAXIMO_REALES);
  const conAnomalia = new Set(
    (await Anomalia.find({ tipo: { $in: REGLAS_FRAUDE } }, { transaccion_id: 1 }).lean()).map((a) => String(a.transaccion_id))
  );
  const canales = await canalesDePagos(recientes.map((t) => t.idTxn));
  const porId = new Map(caracteristicasLote(historial, canales).map((c) => [c.idTxn, c]));
  const items = recientes
    .filter((t) => t.value >= 0)
    .map((t) => ({ ...porId.get(t.idTxn), etiqueta: conAnomalia.has(String(t._id)) ? 1 : 0 }));

  salud = { disponible: false, revisado: 0 };
  return llamar("/reentrenar", { metodo: "POST", cuerpo: { items }, timeout: TIMEOUT_REENTRENAR_MS });
}

/** Últimas transacciones ya clasificadas, para la página del modelo. */
export async function ultimasClasificadas(limite = 20) {
  return Transaccion.find({ clasificacionIA: { $ne: null } }, { idTxn: 1, user: 1, value: 1, date: 1, estado: 1, clasificacionIA: 1 })
    .sort({ "clasificacionIA.probabilidad": -1, date: -1 })
    .limit(limite)
    .lean();
}
