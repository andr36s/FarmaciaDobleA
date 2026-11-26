// ── Facturas ─────────────────────────────────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §3 y §4. Montado con autenticar.
//   admin    → ve todas, anula cualquiera
//   empleado → genera, ve, anula las suyas con motivo
//   cliente  → ve las suyas
import { Router } from "express";
import { autorizar } from "../middlewares/autorizar.js";
import * as facturas from "../operacion/facturas.js";

const router = Router();
const personal = autorizar("admin", "empleado");

// GET /api/facturas?anulada=&pedidoCodigo=&usuarioEmail=&limite=
router.get("/", async (req, res) => {
  res.json(await facturas.listarFacturas(req.query, req.usuario));
});

// POST /api/facturas  body: { pedidoCodigo, descuento? }
router.post("/", personal, async (req, res) => {
  res.status(201).json(await facturas.crearFactura(req.body, req.usuario));
});

// GET /api/facturas/:numero → factura + pagos + saldo
router.get("/:numero", async (req, res) => {
  res.json(await facturas.obtenerFactura(req.params.numero, req.usuario));
});

// PATCH /api/facturas/:numero/anular  body: { motivo }
router.patch("/:numero/anular", personal, async (req, res) => {
  res.json(await facturas.anularFactura(req.params.numero, req.body, req.usuario));
});

export default router;
