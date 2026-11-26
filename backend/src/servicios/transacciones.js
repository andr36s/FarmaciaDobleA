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
// 5. (Proyecto final) Después de guardarla, el modelo de IA la clasifica en
//    segundo plano (ia/clienteML.js): si dice fraude, anomalía IA_FRAUDE.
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
import { VENTANA_SEGUNDOS, LIMITE_VENTANA, LIMITES_HORARIO } from "../config/parametros.js";
import Transaccion from "../models/Transaccion.js";
import Anomalia from "../models/Anomalia.js";
import { clasificarEnSegundoPlano } from "../ia/clienteML.js";

const ventana = new VentanaDeslizante(VENTANA_SEGUNDOS);

// Máximo de TRANSACCIONES de un mismo usuario en cada franja del día
// (10 / 6 / 3 por defecto, configurable en parametros.js o en el .env).
export { LIMITES_HORARIO };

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
 * Franja del día a la que pertenece una fecha, según la HORA DEL CAMPO date
 * de la transacción (bordes inclusivos, al segundo):
 *   mañana 05:00:01 – 12:00:00 · tarde 12:00:01 – 20:00:00 · noche 20:00:01 – 05:00:00
 * La noche cruza la medianoche: 02:00 del martes pertenece a la noche que
 * empezó el lunes a las 20:00:01. Devuelve el nombre, el máximo permitido y
 * el rango [inicio, fin] de esa franja concreta, para contar en Mongo.
 */
export function franjaHoraria(fecha) {
  const f = new Date(fecha);
  const segundos = f.getHours() * 3600 + f.getMinutes() * 60 + f.getSeconds();
  const a = f.getFullYear();
  const m = f.getMonth();
  const d = f.getDate();
  const en = (dia, h, s, ms) => new Date(a, m, dia, h, 0, s, ms); // h:00:ss.ms
  const H = 3600;

  let nombre, inicio, fin;
  if (segundos > 5 * H && segundos <= 12 * H) {
    nombre = "manana";
    [inicio, fin] = [en(d, 5, 1, 0), en(d, 12, 0, 999)];
  } else if (segundos > 12 * H && segundos <= 20 * H) {
    nombre = "tarde";
    [inicio, fin] = [en(d, 12, 1, 0), en(d, 20, 0, 999)];
  } else if (segundos > 20 * H) {
    nombre = "noche"; // de hoy 20:00:01 a mañana 05:00:00
    [inicio, fin] = [en(d, 20, 1, 0), en(d + 1, 5, 0, 999)];
  } else {
    nombre = "noche"; // madrugada: la noche empezó ayer a las 20:00:01
    [inicio, fin] = [en(d - 1, 20, 1, 0), en(d, 5, 0, 999)];
  }
  return { nombre, maximo: LIMITES_HORARIO[nombre], inicio, fin };
}

// ── Validación de la entrada ─────────────────────────────────────

// "2026-09-23T10:30:01.120" (también con espacio en vez de T, sin segundos o
// sin milisegundos). Si trae zona ("Z", "-05:00") se ignora: la hora que
// cuenta es la escrita en el texto.
const FECHA_TEXTO = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?/;

/**
 * Convierte el campo date en un Date con la hora LOCAL tal como viene escrita
 * en el texto, para que la franja horaria use esa hora. Devuelve null si no
 * es una fecha válida. Un Date (lo usa el seed) se acepta tal cual.
 */
function leerFecha(date) {
  if (date instanceof Date) return Number.isNaN(date.getTime()) ? null : date;
  if (typeof date !== "string") return null;
  const p = FECHA_TEXTO.exec(date.trim());
  if (!p) return null;
  const [a, m, d, h, min, s] = p.slice(1, 7).map((x) => Number(x ?? 0));
  const ms = Number((p[7] ?? "0").padEnd(3, "0").slice(0, 3));
  const f = new Date(a, m - 1, d, h, min, s, ms);
  // Date "corre" las fechas imposibles (30 de febrero → 2 de marzo): se rechazan.
  const exacta = f.getMonth() === m - 1 && f.getDate() === d && h < 24 && min < 60 && s < 60;
  return exacta ? f : null;
}

/**
 * Exige idTxn, user, date, value, paymentMethod y hash; ip es opcional.
 * Devuelve la transacción lista para guardar y, aparte, "firmados": TODOS
 * los campos tal como llegaron menos el hash (date en su texto original y
 * cualquier campo extra), que son los que se verifican contra el hash.
 */
export function validarEntrada(datos) {
  const { idTxn, user, date, value, ip = "", paymentMethod, hash } = datos ?? {};

  if (!Number.isInteger(idTxn) || idTxn < 1) {
    throw errorHttp(400, "idTxn debe ser un número entero positivo");
  }
  if (typeof user !== "string" || !EMAIL.test(user)) {
    throw errorHttp(400, "user debe ser un email válido");
  }
  const fecha = leerFecha(date);
  if (!fecha) {
    throw errorHttp(400, "date debe ser una fecha válida (ej. 2026-09-23T10:30:01.120)");
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw errorHttp(400, "value debe ser un número mayor o igual a 0");
  }
  if (typeof paymentMethod !== "string" || paymentMethod.trim() === "") {
    throw errorHttp(400, "paymentMethod es obligatorio");
  }
  if (typeof hash !== "string" || hash.trim() === "") {
    throw errorHttp(400, "hash es obligatorio");
  }
  if (typeof ip !== "string") {
    throw errorHttp(400, "ip debe ser texto");
  }
  const { hash: _hash, ...firmados } = datos; // eslint-disable-line no-unused-vars
  return {
    idTxn,
    user: user.trim(),
    date: fecha,
    value,
    ip,
    paymentMethod: paymentMethod.trim(),
    hash: hash.trim(),
    firmados,
  };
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
  // Se verifica sobre los campos tal como llegaron (txn.firmados); si no
  // vienen (pruebas de esta función), sobre la misma transacción.
  if (!verificarHash(txn.firmados ?? txn, txn.hash)) {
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
export function procesarTransaccion(datos, { clasificar = true } = {}) {
  const resultado = enSerie(async () => {
    const { firmados, ...txn } = validarEntrada(datos);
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

    const { detectadas, estado } = aplicarReglas({ ...txn, firmados }, ventana, enFranja);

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
  // Proyecto final: el modelo de IA la clasifica DESPUÉS de responder, sin
  // hacer esperar al emisor. Si el servicio de IA está apagado, se omite.
  if (clasificar) resultado.then((r) => clasificarEnSegundoPlano(r.transaccion)).catch(() => {});
  return resultado;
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

/** Fecha y hora local como texto, sin zona: "2026-09-23T10:30:01.120". */
function fechaHoraLocal(f) {
  const dos = (n) => String(n).padStart(2, "0");
  const ms = String(f.getMilliseconds()).padStart(3, "0");
  return `${fechaLocalISO(f)}T${dos(f.getHours())}:${dos(f.getMinutes())}:${dos(f.getSeconds())}.${ms}`;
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
    date: fechaHoraLocal(new Date()), // mismo formato que el generador del docente
    value,
    ip: ip.replace(/^::ffff:/, "").replace(/^::1$/, "127.0.0.1"),
    paymentMethod: typeof paymentMethod === "string" ? paymentMethod.trim() : paymentMethod,
  };
  const firmada = { ...txn, hash: generarHash(txn) }; // firma todos los campos, también ip
  validarEntrada(firmada); // mismos mensajes de error que al procesar
  return firmada;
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
