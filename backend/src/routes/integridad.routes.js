// ── Integridad: verificación de las cadenas de hashes y comprobantes ──
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §4. Montado solo para admin.
import path from "node:path";
import { Router } from "express";
import Pedido from "../models/Pedido.js";
import Factura from "../models/Factura.js";
import Pago from "../models/Pago.js";
import { verificarCadena, COLECCIONES, CAMPO_ID } from "../integridad/cadena.js";
import { verificarComprobantes, sha256Archivo } from "../integridad/comprobantes.js";
import { CARPETA_COMPROBANTES } from "../operacion/pagos.js";
import { errorHttp } from "../utils/errorHttp.js";

const router = Router();
const MODELOS = { pedidos: Pedido, facturas: Factura, pagos: Pago };

// GET /api/integridad/verificar?coleccion=pedidos|facturas|pagos
//   → { coleccion, total, valida, primerRoto: { numero, motivo, esperado, guardado } | null, ms }
router.get("/verificar", async (req, res) => {
  const { coleccion } = req.query;
  if (!MODELOS[coleccion]) throw errorHttp(400, `coleccion debe ser una de: ${COLECCIONES.join(", ")}`);

  const inicio = performance.now();
  const documentos = await MODELOS[coleccion].find().sort({ [CAMPO_ID[coleccion]]: 1 }).lean();
  const resultado = verificarCadena(coleccion, documentos);
  res.json({ ...resultado, ms: Math.round(performance.now() - inicio) });
});

// GET /api/integridad/comprobantes
//   → { pagos, conComprobante, validos, alterados, faltantes, sinHuella, reutilizados, valido, ms }
// Compara la huella SHA-256 guardada de cada comprobante con el archivo actual.
router.get("/comprobantes", async (req, res) => {
  const inicio = performance.now();
  const pagos = await Pago.find({}, { numero: 1, comprobante: 1, comprobanteSha256: 1 }).sort({ numero: 1 }).lean();
  const resultado = await verificarComprobantes(pagos, (nombre) =>
    sha256Archivo(path.join(CARPETA_COMPROBANTES, nombre))
  );
  res.json({ ...resultado, ms: Math.round(performance.now() - inicio) });
});

export default router;
