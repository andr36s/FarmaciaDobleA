import { Router } from "express";
import Pedido from "../models/Pedido.js";
import { benchmark, TAMANOS_POR_DEFECTO } from "../algoritmos/benchmark.js";
import { progresion } from "../analisis/progresion.js";
import { regresion, DIAS_FUTUROS_POR_DEFECTO } from "../analisis/regresion.js";
import { errorHttp } from "../utils/errorHttp.js";
import { fechaLocalISO } from "../utils/fechas.js";

const router = Router();

const N_MAXIMO = 200000; // evita que un n enorme congele el servidor
const DIAS_HISTORICOS = 30;
const MS_DIA = 24 * 60 * 60 * 1000;

/** Convierte "10,100,1000" en [10, 100, 1000]; si no viene, usa el valor por defecto. */
function leerLista(texto, porDefecto, nombre) {
  if (texto === undefined || texto === "") return porDefecto;
  const valores = String(texto).split(",").map((v) => Number(v.trim()));
  if (valores.some((v) => !Number.isFinite(v))) {
    throw errorHttp(400, `"${nombre}" debe ser una lista de números separados por comas`);
  }
  return valores;
}

// GET /api/analisis/benchmark?n=10,100,1000,10000
router.get("/benchmark", (req, res) => {
  const tamanos = leerLista(req.query.n, TAMANOS_POR_DEFECTO, "n");
  if (tamanos.some((n) => !Number.isInteger(n) || n < 1 || n > N_MAXIMO)) {
    throw errorHttp(400, `Cada n debe ser un entero entre 1 y ${N_MAXIMO}`);
  }
  res.json(benchmark(tamanos));
});

// GET /api/analisis/progresion?a1=2&d=2&limites=42,72,120
router.get("/progresion", (req, res) => {
  const a1 = req.query.a1 === undefined ? 2 : Number(req.query.a1);
  const d = req.query.d === undefined ? 2 : Number(req.query.d);
  const limites = leerLista(req.query.limites, [42, 72, 120], "limites");
  res.json(progresion(a1, d, limites));
});

// GET /api/analisis/regresion?dias=2,5,7
// Cuenta los pedidos creados cada día en los últimos 30 días (x = 0 hace 29 días, x = 29 hoy).
router.get("/regresion", async (req, res) => {
  const dias = leerLista(req.query.dias, DIAS_FUTUROS_POR_DEFECTO, "dias");
  if (dias.some((d) => !Number.isInteger(d) || d < 1 || d > 365)) {
    throw errorHttp(400, "Cada día futuro debe ser un entero entre 1 y 365");
  }

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const desde = new Date(hoy.getTime() - (DIAS_HISTORICOS - 1) * MS_DIA);

  const pedidos = await Pedido.find({ fechaCreacion: { $gte: desde } }, { fechaCreacion: 1 }).lean();

  // Conteo por día hecho a mano: índice x según los días transcurridos desde "desde".
  const conteo = new Array(DIAS_HISTORICOS).fill(0);
  for (const { fechaCreacion } of pedidos) {
    const inicioDia = new Date(fechaCreacion);
    inicioDia.setHours(0, 0, 0, 0);
    const x = Math.round((inicioDia - desde) / MS_DIA);
    if (x >= 0 && x < DIAS_HISTORICOS) conteo[x]++;
  }

  const puntos = conteo.map((y, x) => ({
    x,
    y,
    fecha: fechaLocalISO(new Date(desde.getTime() + x * MS_DIA)),
  }));

  res.json(regresion(puntos, dias, hoy));
});

export default router;
