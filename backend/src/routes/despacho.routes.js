import { Router } from "express";
import * as despacho from "../servicios/despacho.js";

const router = Router();

// GET /api/despacho/estado → cola, pila y acumulados
router.get("/estado", (req, res) => {
  res.json(despacho.estado());
});

// POST /api/despacho/atender → atiende el frente de la cola
router.post("/atender", async (req, res) => {
  res.json(await despacho.atender());
});

// POST /api/despacho/cancelar → cancela el frente de la cola
router.post("/cancelar", async (req, res) => {
  res.json(await despacho.cancelar());
});

// POST /api/despacho/deshacer → revierte la última acción (tope de la pila)
router.post("/deshacer", async (req, res) => {
  res.json(await despacho.deshacer());
});

export default router;
