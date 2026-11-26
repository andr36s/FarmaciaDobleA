// ── Calidad de datos ─────────────────────────────────────────────
// Dueño: Solorzano. Contrato: docs/CONTRATOS.md §5. Montado para el personal.
import { Router } from "express";
import { autorizar } from "../middlewares/autorizar.js";
import { diagnosticar, limpiar, ultimaLimpiezaRealizada } from "../calidad/limpieza.js";

const router = Router();

// GET /api/calidad → [{ modulo, total, validos, corregidos, rechazados, problemas, ejemplos }]
router.get("/", async (req, res) => {
  res.json(await diagnosticar());
});

// GET /api/calidad/ultima → fecha y cantidad de la última limpieza (o null)
router.get("/ultima", (req, res) => {
  res.json(ultimaLimpiezaRealizada());
});

// POST /api/calidad/limpiar (solo admin) → mismo formato, después de limpiar
router.post("/limpiar", autorizar("admin"), async (req, res) => {
  res.json(await limpiar());
});

export default router;
