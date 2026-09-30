// ── Detección de fraude en transacciones ─────────────────────────
//
//   POST /api/transacciones
//        │
//        ▼
//   1. ¿El hash coincide? ── no ──► HASH_INVALIDO (crítico)
//   2. VENTANA DESLIZANTE del usuario: agregar → limpiar → contar
//        └─ 3 o más en 3 s ────────► POSIBLE_FRAUDE (alto)
//   3. Límite por franja horaria del día
//        └─ supera el máximo ──────► LIMITE_HORARIO (medio)
//   4. Guarda la transacción y sus anomalías en Mongo
//
// Estado de la transacción: rechazada (hash inválido) > sospechosa (alguna
// otra anomalía) > procesada (ninguna).
//
// La ventana usa la FECHA DE LA TRANSACCIÓN (campo date), no la hora de
// llegada a la API. Así el resultado no depende de la latencia de la red y
// el seed puede reprocesar transacciones pasadas con el mismo resultado.
//
// NOTA: la ventana vive en memoria. Si el servidor se reinicia empieza
// vacía; como solo guarda unos segundos de historia, se pierde muy poco.
// El límite horario sí se calcula desde Mongo, así que no se ve afectado.

import mongoose from "mongoose";
import VentanaDeslizante from "../estructuras/VentanaDeslizante.js";
import { generarHash, verificarHash } from "../utils/hashTransaccion.js";
import { errorHttp } from "../utils/errorHttp.js";
import { fechaLocalISO } from "../utils/fechas.js";
import { VENTANA_SEGUNDOS, LIMITE_VENTANA } from "../config/parametros.js";
import Transaccion from "../models/Transaccion.js";
import Anomalia from "../models/Anomalia.js";

const ventana = new VentanaDeslizante(VENTANA_SEGUNDOS);

// Máximo de transacciones de un mismo usuario en cada franja del día.
export const LIMITES_HORARIO = { manana: 10, tarde: 6, noche: 3 };

const GRAVEDAD = { bajo: 1, medio: 2, alto: 3, critico: 4 };
const MS_DIA = 24 * 60 * 60 * 1000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Las transacciones se procesan una por una (igual que en despacho.js): si
// llegaran dos del mismo usuario a la vez, ambas podrían contar la ventana
// antes de que la otra se registre y la ráfaga pasaría sin detectarse.
let ultimaOperacion = Promise.resolve();
function enSerie(operacion) {
  const resultado = ultimaOperacion.then(operacion);
  ultimaOperacion = resultado.catch(() => {});
  return resultado;
}

// ── Franjas horarias ─────────────────────────────────────────────

/**
 * Franja del día a la que pertenece una fecha (hora LOCAL del servidor):
 *   mañana 05:00 – 12:00 · tarde 12:01 – 20:00 · noche 20:01 – 04:59
 * La noche cruza la medianoche: 02:00 del martes pertenece a la noche que
 * empezó el lunes a las 20:01. Devuelve el nombre, el máximo permitido y el
 * rango [inicio, fin] de esa franja concreta, para contar en Mongo.
 */
export function franjaHoraria(fecha) {
  const f = new Date(fecha);
  const minutos = f.getHours() * 60 + f.getMinutes();
  const a = f.getFullYear();
  const m = f.getMonth();
  const d = f.getDate();
  const en = (dia, h, min) => new Date(a, m, dia, h, min, 0, 0);

  let nombre, inicio, finExclusivo;
  if (minutos >= 5 * 60 && minutos <= 12 * 60) {
    nombre = "manana";
    [inicio, finExclusivo] = [en(d, 5, 0), en(d, 12, 1)];
  } else if (minutos > 12 * 60 && minutos <= 20 * 60) {
    nombre = "tarde";
    [inicio, finExclusivo] = [en(d, 12, 1), en(d, 20, 1)];
  } else if (minutos > 20 * 60) {
    nombre = "noche"; // de hoy 20:01 a mañana 04:59
    [inicio, finExclusivo] = [en(d, 20, 1), en(d + 1, 5, 0)];
  } else {
    nombre = "noche"; // madrugada: la noche empezó ayer a las 20:01
    [inicio, finExclusivo] = [en(d - 1, 20, 1), en(d, 5, 0)];
  }
  return {
    nombre,
    maximo: LIMITES_HORARIO[nombre],
    inicio,
    fin: new Date(finExclusivo.getTime() - 1),
  };
}

// ── Validación de la entrada ─────────────────────────────────────

function validarEntrada(datos) {
  const { idTxn, user, date, value, ip = "", paymentMethod, hash = "" } = datos ?? {};

  if (!Number.isInteger(idTxn) || idTxn < 1) {
    throw errorHttp(400, "idTxn debe ser un número entero positivo");
  }
  if (typeof user !== "string" || !EMAIL.test(user)) {
    throw errorHttp(400, "user debe ser un email válido");
  }
  const fecha = new Date(date);
  if (date === undefined || date === null || Number.isNaN(fecha.getTime())) {
    throw errorHttp(400, "date debe ser una fecha válida (ej. 2026-09-30T14:05:00Z)");
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw errorHttp(400, "value debe ser un número mayor o igual a 0");
  }
  if (typeof paymentMethod !== "string" || paymentMethod.trim() === "") {
    throw errorHttp(400, "paymentMethod es obligatorio");
  }
  if (typeof ip !== "string" || typeof hash !== "string") {
    throw errorHttp(400, "ip y hash deben ser texto");
  }
  return { idTxn, user: user.trim(), date: fecha, value, ip, paymentMethod: paymentMethod.trim(), hash };
}

// ── Procesamiento ────────────────────────────────────────────────

/**
 * Aplica las TRES reglas a una transacción ya validada y devuelve
 * { detectadas, estado } (anomalías sin guardar). Es una función pura salvo
 * por la ventana, que recibe la transacción. No toca Mongo: el conteo de la
 * franja (enFranja, incluida la actual) lo calcula quien la llama. Por eso se
 * puede probar sin base de datos.
 */
export function aplicarReglas(txn, ventanaUsuarios, enFranja, limiteVentana = LIMITE_VENTANA) {
  const detectadas = [];

  // Regla 1: integridad. Si el hash no corresponde, los datos pudieron alterarse.
  if (!verificarHash(txn, txn.hash)) {
    detectadas.push({ tipo: "HASH_INVALIDO", nivel: "critico", cantidad_transacciones: 1, ventana_segundos: 0 });
  }

  // Regla 2: ráfaga. agregar → limpiar lo viejo → contar lo que queda.
  ventanaUsuarios.agregar(txn.user, txn.date);
  ventanaUsuarios.limpiarFueraDeVentana(txn.user);
  const enVentana = ventanaUsuarios.contarEnVentana(txn.user);
  if (enVentana >= limiteVentana) {
    detectadas.push({
      tipo: "POSIBLE_FRAUDE",
      nivel: "alto",
      cantidad_transacciones: enVentana,
      ventana_segundos: ventanaUsuarios.ventanaMs / 1000,
    });
  }

  // Regla 3: límite de transacciones del usuario en la franja horaria.
  const franja = franjaHoraria(txn.date);
  if (enFranja > franja.maximo) {
    detectadas.push({
      tipo: "LIMITE_HORARIO",
      nivel: "medio",
      cantidad_transacciones: enFranja,
      ventana_segundos: Math.round((franja.fin - franja.inicio + 1) / 1000),
    });
  }

  let estado = "procesada";
  if (detectadas.some((a) => a.tipo === "HASH_INVALIDO")) estado = "rechazada";
  else if (detectadas.length > 0) estado = "sospechosa";
  return { detectadas, estado };
}

/**
 * Valida, aplica las tres reglas y guarda. Devuelve
 * { transaccion, anomalia, anomalias, estado }, donde "anomalia" es la más
 * grave (o null) y "anomalias" todas las detectadas.
 */
export function procesarTransaccion(datos) {
  return enSerie(async () => {
    const txn = validarEntrada(datos);
    if (await Transaccion.exists({ idTxn: txn.idTxn })) {
      throw errorHttp(409, `Ya existe una transacción con idTxn ${txn.idTxn}`);
    }

    // Transacciones del usuario ya guardadas en la misma franja + la actual.
    const franja = franjaHoraria(txn.date);
    const enFranja =
      (await Transaccion.countDocuments({
        user: txn.user,
        date: { $gte: franja.inicio, $lte: franja.fin },
      })) + 1;

    const { detectadas, estado } = aplicarReglas(txn, ventana, enFranja);

    // Primero la transacción: las anomalías necesitan su _id.
    const transaccion = await Transaccion.create({ ...txn, estado });
    const anomalias =
      detectadas.length === 0
        ? []
        : await Anomalia.insertMany(
            detectadas.map((a) => ({ ...a, transaccion_id: transaccion._id, usuario: txn.user }))
          );

    const masGrave = anomalias.reduce(
      (peor, a) => (!peor || GRAVEDAD[a.nivel] > GRAVEDAD[peor.nivel] ? a : peor),
      null
    );
    return {
      transaccion: transaccion.toObject(),
      anomalia: masGrave ? masGrave.toObject() : null,
      anomalias: anomalias.map((a) => a.toObject()),
      estado,
    };
  });
}

/** Vacía la ventana en memoria (el seed la reinicia antes de reprocesar). */
export function reiniciarVentana() {
  ventana.vaciar();
}

// ── Consultas ────────────────────────────────────────────────────

/**
 * Convierte ?desde=&hasta= en un filtro de Mongo sobre "date". Una fecha
 * sin hora (AAAA-MM-DD) se toma completa en hora local: "hasta=2026-09-30"
 * incluye todo el 30 de septiembre.
 */
export function filtroFechas(desde, hasta) {
  const leer = (valor, nombre, finDelDia) => {
    const soloDia = /^\d{4}-\d{2}-\d{2}$/.test(valor);
    const fecha = soloDia ? new Date(`${valor}T00:00:00`) : new Date(valor);
    if (Number.isNaN(fecha.getTime())) {
      throw errorHttp(400, `"${nombre}" no es una fecha válida (use AAAA-MM-DD)`);
    }
    return soloDia && finDelDia ? new Date(fecha.getTime() + MS_DIA - 1) : fecha;
  };

  const rango = {};
  if (desde) rango.$gte = leer(desde, "desde", false);
  if (hasta) rango.$lte = leer(hasta, "hasta", true);
  if (rango.$gte && rango.$lte && rango.$gte > rango.$lte) {
    throw errorHttp(400, '"desde" no puede ser posterior a "hasta"');
  }
  return Object.keys(rango).length ? { date: rango } : {};
}

const porcentaje = (parte, total) => (total === 0 ? 0 : Math.round((parte / total) * 10000) / 100);

/** Suma 1 en contador[llave] (crea la llave si no existe). */
function contar(contador, llave, cantidad = 1) {
  contador[llave] = (contador[llave] ?? 0) + cantidad;
}

/**
 * Resumen para un tablero: totales, anomalías, porcentaje sospechoso,
 * distribución por franja, por día y por hora, usuarios activos y métodos
 * de pago. Las anomalías se ubican en el tiempo según la fecha de SU
 * transacción (cuándo ocurrió el pago), no según cuándo se detectaron.
 * Se recorre la lista una sola vez: O(T + A) con T transacciones y A anomalías.
 */
export async function estadisticas({ desde, hasta } = {}) {
  const filtro = filtroFechas(desde, hasta);
  const transacciones = await Transaccion.find(filtro)
    .select("user date value paymentMethod estado")
    .lean();

  // Solo las anomalías de las transacciones del periodo consultado.
  const ids = transacciones.map((t) => t._id);
  const anomalias = await Anomalia.find(Object.keys(filtro).length ? { transaccion_id: { $in: ids } } : {})
    .select("transaccion_id tipo nivel estado usuario")
    .lean();
  const transaccionPorId = new Map(transacciones.map((t) => [String(t._id), t]));

  const porEstado = { procesada: 0, sospechosa: 0, rechazada: 0 };
  const porFranja = {
    manana: { transacciones: 0, valor: 0 },
    tarde: { transacciones: 0, valor: 0 },
    noche: { transacciones: 0, valor: 0 },
  };
  const horas = Array.from({ length: 24 }, (_, hora) => ({ hora, transacciones: 0, anomalias: 0 }));
  const dias = new Map(); // "AAAA-MM-DD" → { transacciones, sospechosas, anomalias, valor }
  const usuarios = new Map(); // email → { transacciones, valor, anomalias }
  const metodos = new Map(); // método → { transacciones, sospechosas, valor }
  let valorTotal = 0;
  let valorSospechoso = 0; // suma de las transacciones sospechosas o rechazadas

  for (const t of transacciones) {
    const sospechosa = t.estado !== "procesada";
    valorTotal += t.value;
    if (sospechosa) valorSospechoso += t.value;
    contar(porEstado, t.estado);
    horas[new Date(t.date).getHours()].transacciones++;

    const franja = porFranja[franjaHoraria(t.date).nombre];
    franja.transacciones++;
    franja.valor += t.value;

    const dia = fechaLocalISO(t.date);
    if (!dias.has(dia)) dias.set(dia, { fecha: dia, transacciones: 0, sospechosas: 0, anomalias: 0, valor: 0 });
    const d = dias.get(dia);
    d.transacciones++;
    d.valor += t.value;
    if (sospechosa) d.sospechosas++;

    if (!usuarios.has(t.user)) usuarios.set(t.user, { user: t.user, transacciones: 0, valor: 0, anomalias: 0 });
    const u = usuarios.get(t.user);
    u.transacciones++;
    u.valor += t.value;

    if (!metodos.has(t.paymentMethod)) {
      metodos.set(t.paymentMethod, { metodo: t.paymentMethod, transacciones: 0, sospechosas: 0, valor: 0 });
    }
    const mp = metodos.get(t.paymentMethod);
    mp.transacciones++;
    mp.valor += t.value;
    if (sospechosa) mp.sospechosas++;
  }

  const porTipo = {};
  const porNivel = {};
  const porEstadoAnomalia = {};
  const afectados = new Set(); // emails distintos con al menos una anomalía
  for (const a of anomalias) {
    contar(porTipo, a.tipo);
    contar(porNivel, a.nivel);
    contar(porEstadoAnomalia, a.estado);
    afectados.add(a.usuario);
    const u = usuarios.get(a.usuario);
    if (u) u.anomalias++;

    const txn = transaccionPorId.get(String(a.transaccion_id));
    if (txn) {
      horas[new Date(txn.date).getHours()].anomalias++;
      dias.get(fechaLocalISO(txn.date)).anomalias++;
    }
  }

  const total = transacciones.length;
  const conAnomalia = porEstado.sospechosa + porEstado.rechazada;

  return {
    periodo: { desde: desde ?? null, hasta: hasta ?? null },
    totales: {
      transacciones: total,
      valorTotal,
      valorPromedio: total === 0 ? 0 : Math.round(valorTotal / total),
      valorSospechoso,
      porEstado,
    },
    anomalias: {
      total: anomalias.length,
      transaccionesConAnomalia: conAnomalia,
      usuariosAfectados: afectados.size,
      porTipo,
      porNivel,
      porEstado: porEstadoAnomalia,
    },
    porcentajeSospechosas: porcentaje(conAnomalia, total),
    porPeriodo: {
      franjas: porFranja,
      horas,
      dias: [...dias.values()].sort((a, b) => a.fecha.localeCompare(b.fecha)),
    },
    usuariosActivos: {
      total: usuarios.size,
      top: [...usuarios.values()].sort((a, b) => b.transacciones - a.transacciones).slice(0, 10),
    },
    metodosPago: [...metodos.values()]
      .map((mp) => ({ ...mp, porcentaje: porcentaje(mp.transacciones, total) }))
      .sort((a, b) => b.transacciones - a.transacciones),
  };
}

/**
 * SIMULA el terminal de pago: completa idTxn (siguiente número), date (ahora),
 * ip (la del cliente) y firma la transacción con la llave secreta. Existe para
 * poder probar desde el frontend sin poner la llave en el navegador; en un
 * sistema real la firma la genera el terminal o la pasarela, nunca esta API.
 */
export async function firmarTransaccion({ user, value, paymentMethod } = {}, ip = "") {
  const ultima = await Transaccion.findOne().sort({ idTxn: -1 }).select("idTxn").lean();
  const txn = {
    idTxn: (ultima?.idTxn ?? 0) + 1,
    user: typeof user === "string" ? user.trim() : user,
    date: new Date().toISOString(),
    value,
    ip: ip.replace(/^::ffff:/, "").replace(/^::1$/, "127.0.0.1"),
    paymentMethod: typeof paymentMethod === "string" ? paymentMethod.trim() : paymentMethod,
  };
  validarEntrada(txn); // mismos mensajes de error que al procesar
  return { ...txn, hash: generarHash(txn) };
}

/** Cambia el estado de revisión de una anomalía (abierta, revisada, descartada). */
export async function actualizarEstadoAnomalia(id, estado) {
  if (!mongoose.isValidObjectId(id)) throw errorHttp(400, "El id de la anomalía no es válido");
  const anomalia = await Anomalia.findByIdAndUpdate(
    id,
    { estado },
    { returnDocument: "after", runValidators: true } // devuelve la versión ya actualizada
  ).lean();
  if (!anomalia) throw errorHttp(404, "No existe una anomalía con ese id");
  return anomalia;
}
