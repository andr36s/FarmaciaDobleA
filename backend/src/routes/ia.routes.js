// ── Modelo de IA (clasificador de fraude) ────────────────────────
// Dueño: Solorzano. Contrato: docs/CONTRATOS.md §5. Montado para el personal.
import { Router } from "express";
import { autorizar } from "../middlewares/autorizar.js";
import * as ia from "../ia/clienteML.js";

const router = Router();

// GET /api/ia/metricas → { disponible, modelo: { accuracy, precision, recall, f1, matriz, … }, transacciones }
router.get("/metricas", async (req, res) => {
  res.json(await ia.metricas());
});

// GET /api/ia/clasificadas?limite=20 → transacciones con mayor probabilidad de fraude
router.get("/clasificadas", async (req, res) => {
  const limite = Math.min(100, Math.max(1, Number(req.query.limite) || 20));
  res.json(await ia.ultimasClasificadas(limite));
});

// POST /api/ia/clasificar/:idTxn → { idTxn, probabilidad, clase, version, caracteristicas }
router.post("/clasificar/:idTxn", async (req, res) => {
  res.json(await ia.clasificar(req.params.idTxn));
});

// POST /api/ia/clasificar-pendientes → { clasificadas, fraudulentas }
router.post("/clasificar-pendientes", async (req, res) => {
  res.json(await ia.clasificarPendientes());
});

// POST /api/ia/reentrenar (solo admin) → métricas del modelo nuevo
router.post("/reentrenar", autorizar("admin"), async (req, res) => {
  res.json(await ia.reentrenar());
});

export default router;
