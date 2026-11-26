// ── Panel: resumen de todo el sistema en una sola vista ──────────
// Dueño: Solorzano. Contrato: docs/CONTRATOS.md §5. Montado para el personal.
//   admin    → completo (ventas, alertas, despacho, calidad, benchmark, modelo)
//   empleado → vista operativa (ventas, alertas y despacho)
import { Router } from "express";
import Pedido from "../models/Pedido.js";
import Anomalia from "../models/Anomalia.js";
import * as despacho from "../servicios/despacho.js";
import { diagnosticar } from "../calidad/limpieza.js";
import { ultimoBenchmark } from "../algoritmos/tiempos.js";
import { alertas as alertasPerfiles } from "../analisis/perfilUsuario.js";
import { metricas as metricasIA } from "../ia/clienteML.js";

const router = Router();
const MS_DIA = 24 * 60 * 60 * 1000;

/** Ventas (pedidos no cancelados): hoy, últimos 7 días, por canal y por día. */
async function ventas() {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const semana = new Date(hoy.getTime() - 6 * MS_DIA);
  const pedidos = await Pedido.find(
    { estado: { $ne: "cancelado" }, fechaCreacion: { $gte: semana } },
    { total: 1, canal: 1, fechaCreacion: 1 }
  ).lean();

  const porCanal = new Map();
  const porDia = new Map();
  const resumen = { hoy: { pedidos: 0, valor: 0 }, semana: { pedidos: 0, valor: 0 } };
  for (const p of pedidos) {
    resumen.semana.pedidos++;
    resumen.semana.valor += p.total;
    if (p.fechaCreacion >= hoy) {
      resumen.hoy.pedidos++;
      resumen.hoy.valor += p.total;
    }
    const canal = p.canal ?? "domicilio";
    const c = porCanal.get(canal) ?? { canal, pedidos: 0, valor: 0 };
    c.pedidos++;
    c.valor += p.total;
    porCanal.set(canal, c);

    const f = new Date(p.fechaCreacion);
    const dia = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
    porDia.set(dia, (porDia.get(dia) ?? 0) + p.total);
  }
  return {
    ...resumen,
    porCanal: [...porCanal.values()].sort((a, b) => b.valor - a.valor),
    porDia: [...porDia].sort(([a], [b]) => a.localeCompare(b)).map(([fecha, valor]) => ({ fecha, valor })),
  };
}

async function alertas() {
  const [abiertas, porTipo, perfiles] = await Promise.all([
    Anomalia.countDocuments({ estado: "abierta" }),
    Anomalia.aggregate([{ $match: { estado: "abierta" } }, { $group: { _id: "$tipo", n: { $sum: 1 } } }]),
    alertasPerfiles(),
  ]);
  return {
    abiertas,
    porTipo: Object.fromEntries(porTipo.map((t) => [t._id, t.n])),
    perfiles: perfiles.length, // ATIPICO_MONTO y ANULACIONES_EXCESIVAS (se calculan al consultar)
  };
}

// GET /api/panel/resumen
router.get("/resumen", async (req, res) => {
  const estadoDespacho = despacho.estado();
  const base = {
    rol: req.usuario.rol,
    ventas: await ventas(),
    alertas: await alertas(),
    despacho: {
      enCola: estadoDespacho.tamanoCola,
      entregas: estadoDespacho.entregas,
      kmAcumulados: estadoDespacho.kmAcumulados,
      costoTotal: estadoDespacho.costoTotal,
    },
  };
  if (req.usuario.rol !== "admin") return res.json(base);

  const [calidad, ia] = await Promise.all([diagnosticar(), metricasIA()]);
  const benchmark = ultimoBenchmark();
  res.json({
    ...base,
    calidad: calidad.map(({ modulo, total, validos, corregidos, rechazados }) => ({ modulo, total, validos, corregidos, rechazados })),
    benchmark: {
      ultimo: benchmark && {
        fecha: benchmark.fecha,
        // El n más grande que se midió: ahí se ve mejor la diferencia.
        filas: benchmark.filas.filter((f) => f.n === Math.max(...benchmark.filas.map((x) => x.n))),
      },
    },
    modelo: ia.modelo
      ? { accuracy: ia.modelo.accuracy, recall: ia.modelo.recall, f1: ia.modelo.f1, version: ia.modelo.version }
      : null,
    clasificadas: ia.transacciones,
  });
});

export default router;
