// ── Integridad: verificación de la cadena de hashes ──────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §4. Montado solo para admin.
import { Router } from "express";
import Factura from "../models/Factura.js";
import Pago from "../models/Pago.js";
import { verificarCadena } from "../integridad/cadena.js";
import { errorHttp } from "../utils/errorHttp.js";

const router = Router();
const MODELOS = { facturas: Factura, pagos: Pago };

// GET /api/integridad/verificar?coleccion=facturas|pagos
//   → { coleccion, total, valida, primerRoto: { numero, motivo, esperado, guardado } | null, ms }
router.get("/verificar", async (req, res) => {
  const { coleccion } = req.query;
  if (!MODELOS[coleccion]) throw errorHttp(400, 'coleccion debe ser "facturas" o "pagos"');

  const inicio = performance.now();
  const documentos = await MODELOS[coleccion].find().sort({ numero: 1 }).lean();
  const resultado = verificarCadena(coleccion, documentos);
  res.json({ ...resultado, ms: Math.round(performance.now() - inicio) });
});

export default router;
