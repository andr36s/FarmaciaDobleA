// ── Pagos y comprobantes ─────────────────────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §3 y §4. Montado con autenticar.
//   admin → ve todos · empleado → registra pagos en tienda · cliente → paga los suyos
// POST llega como multipart/form-data: campos facturaNumero, metodo, valor?
// y el archivo "comprobante" (imagen o PDF, máximo 2 MB), opcional.
import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import multer from "multer";
import * as pagos from "../operacion/pagos.js";
import { errorHttp } from "../utils/errorHttp.js";

const router = Router();

const TIPOS_PERMITIDOS = { "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp", "application/pdf": ".pdf" };
const TAMANO_MAXIMO = 2 * 1024 * 1024;

fs.mkdirSync(pagos.CARPETA_COMPROBANTES, { recursive: true });

// El nombre lo pone el servidor (fecha + aleatorio): nunca se usa el nombre
// que envía el navegador, así no se puede escribir fuera de la carpeta.
const subida = multer({
  storage: multer.diskStorage({
    destination: pagos.CARPETA_COMPROBANTES,
    filename: (req, archivo, listo) =>
      listo(null, `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${TIPOS_PERMITIDOS[archivo.mimetype]}`),
  }),
  limits: { fileSize: TAMANO_MAXIMO, files: 1 },
  fileFilter: (req, archivo, listo) =>
    TIPOS_PERMITIDOS[archivo.mimetype]
      ? listo(null, true)
      : listo(errorHttp(400, "El comprobante debe ser una imagen (PNG, JPG, WEBP) o un PDF")),
});

/** Ejecuta multer y traduce sus errores a mensajes en español. */
function recibirComprobante(req, res, next) {
  subida.single("comprobante")(req, res, (error) => {
    if (error?.code === "LIMIT_FILE_SIZE") return next(errorHttp(400, "El comprobante no puede pesar más de 2 MB"));
    if (error instanceof multer.MulterError) return next(errorHttp(400, `Archivo inválido: ${error.message}`));
    next(error);
  });
}

// GET /api/pagos?facturaNumero=&limite=
router.get("/", async (req, res) => {
  res.json(await pagos.listarPagos(req.query, req.usuario));
});

// POST /api/pagos (multipart) → { pago, saldoPendiente, transaccion, anomalias }
router.post("/", recibirComprobante, async (req, res) => {
  try {
    const resultado = await pagos.registrarPago(req.body, req.file?.filename ?? "", req.usuario, req.ip);
    res.status(201).json(resultado);
  } catch (error) {
    if (req.file) fs.rm(req.file.path, { force: true }, () => {}); // no dejar archivos huérfanos
    throw error;
  }
});

// GET /api/pagos/:numero
router.get("/:numero", async (req, res) => {
  res.json(await pagos.obtenerPago(req.params.numero, req.usuario));
});

// GET /api/pagos/:numero/comprobante → el archivo
router.get("/:numero/comprobante", async (req, res) => {
  const ruta = await pagos.rutaComprobante(req.params.numero, req.usuario);
  res.sendFile(ruta, { headers: { "Content-Disposition": `inline; filename="${path.basename(ruta)}"` } });
});

export default router;
