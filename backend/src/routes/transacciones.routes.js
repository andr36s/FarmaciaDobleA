// ── Rutas de transacciones y anomalías: /api ──────────────────────
// Entrada de pagos con detección de fraude (Actividad 3): POST /transacciones
// es pública porque la protege la firma HMAC; el resto es solo del personal.

import { Router } from "express";
import Transaccion from "../models/Transaccion.js";
import Anomalia, { TIPOS_ANOMALIA, NIVELES_ANOMALIA, ESTADOS_ANOMALIA } from "../models/Anomalia.js";
import * as transacciones from "../servicios/transacciones.js";
import { errorHttp } from "../utils/errorHttp.js";
import { autenticar } from "../middlewares/autenticar.js";
import { autorizar } from "../middlewares/autorizar.js";

// Se monta en /api, por eso aquí aparecen /transacciones y /anomalias.
// Permisos por ruta (docs/CONTRATOS.md §3): POST /transacciones es pública
// (la protege la firma HMAC; la usa el generador del docente); el resto es
// solo para el personal.
const router = Router();
const personal = [autenticar, autorizar("admin", "empleado")];

const ESTADOS_TXN = ["procesada", "sospechosa", "rechazada"];
const LIMITE_POR_DEFECTO = 50;
const LIMITE_MAXIMO = 500;

/** Lee ?limite= con los mismos valores que GET /api/pedidos. */
function leerLimite(valor) {
  const limite = valor === undefined ? LIMITE_POR_DEFECTO : Number(valor);
  if (!Number.isInteger(limite) || limite < 1 || limite > LIMITE_MAXIMO) {
    throw errorHttp(400, `El límite debe ser un entero entre 1 y ${LIMITE_MAXIMO}`);
  }
  return limite;
}

/** Lanza 400 si el valor no está en la lista de opciones. */
function validarOpcion(valor, opciones, nombre) {
  if (valor && !opciones.includes(valor)) {
    throw errorHttp(400, `${nombre} inválido. Use uno de: ${opciones.join(", ")}`);
  }
}

// POST /api/transacciones
// body: { idTxn, user, date, value, ip, paymentMethod, hash }
router.post("/transacciones", async (req, res) => {
  res.status(201).json(await transacciones.procesarTransaccion(req.body));
});

// POST /api/transacciones/firmar  body: { user, value, paymentMethod }
// Simula el terminal de pago: devuelve la transacción completa (idTxn, date,
// ip) y firmada, lista para enviarla a POST /api/transacciones.
router.post("/transacciones/firmar", ...personal, async (req, res) => {
  res.json(await transacciones.firmarTransaccion(req.body, req.ip));
});

// GET /api/transacciones?user=&estado=&desde=&hasta=&limite=  → las más recientes primero
router.get("/transacciones", ...personal, async (req, res) => {
  const { user, estado, desde, hasta } = req.query;
  validarOpcion(estado, ESTADOS_TXN, "Estado");
  const limite = leerLimite(req.query.limite);

  const filtro = transacciones.filtroFechas(desde, hasta);
  if (user) filtro.user = user;
  if (estado) filtro.estado = estado;

  const [total, lista] = await Promise.all([
    Transaccion.countDocuments(filtro),
    Transaccion.find(filtro).sort({ date: -1 }).limit(limite).lean(),
  ]);
  res.json({ total, transacciones: lista });
});

// GET /api/transacciones/estadisticas?desde=&hasta=
router.get("/transacciones/estadisticas", ...personal, async (req, res) => {
  const { desde, hasta } = req.query;
  res.json(await transacciones.estadisticas({ desde, hasta }));
});

// GET /api/anomalias?tipo=&nivel=&user=&estado=&desde=&hasta=&limite=  → las más recientes primero
// desde/hasta filtran por la fecha de la transacción que originó la anomalía.
router.get("/anomalias", ...personal, async (req, res) => {
  const { tipo, nivel, user, estado, desde, hasta } = req.query;
  validarOpcion(tipo, TIPOS_ANOMALIA, "Tipo");
  validarOpcion(nivel, NIVELES_ANOMALIA, "Nivel");
  validarOpcion(estado, ESTADOS_ANOMALIA, "Estado");
  const limite = leerLimite(req.query.limite);

  const filtro = {};
  if (tipo) filtro.tipo = tipo;
  if (nivel) filtro.nivel = nivel;
  if (user) filtro.usuario = user;
  if (estado) filtro.estado = estado;
  const rango = transacciones.filtroFechas(desde, hasta);
  if (rango.date) {
    filtro.transaccion_id = { $in: await Transaccion.find(rango).distinct("_id") };
  }

  const [total, lista] = await Promise.all([
    Anomalia.countDocuments(filtro),
    Anomalia.find(filtro)
      .sort({ fecha_creacion: -1, _id: -1 })
      .limit(limite)
      // Trae los datos básicos de la transacción para no tener que pedirlos aparte.
      .populate("transaccion_id", "idTxn date value paymentMethod ip estado")
      .lean(),
  ]);
  res.json({ total, anomalias: lista });
});

// PATCH /api/anomalias/:id  body: { estado: "abierta" | "revisada" | "descartada" }
// El empleado solo puede marcarla "revisada"; descartar o reabrir es del admin.
router.patch("/anomalias/:id", ...personal, async (req, res) => {
  const estado = req.body?.estado;
  if (!ESTADOS_ANOMALIA.includes(estado)) {
    throw errorHttp(400, `Estado inválido. Use uno de: ${ESTADOS_ANOMALIA.join(", ")}`);
  }
  if (req.usuario.rol === "empleado" && estado !== "revisada") {
    throw errorHttp(403, "Un empleado solo puede marcar anomalías como revisadas");
  }
  res.json(await transacciones.actualizarEstadoAnomalia(req.params.id, estado));
});

export default router;
