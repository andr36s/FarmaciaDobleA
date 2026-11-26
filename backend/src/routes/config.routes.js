// ── Rutas de configuración: /api/config ───────────────────────────
// Parámetros del despacho: rendimiento de la moto, precio de la gasolina y
// sede. Todos los del personal los ven; solo el admin los cambia.

import { Router } from "express";
import Config from "../models/Config.js";
import * as despacho from "../servicios/despacho.js";
import { errorHttp } from "../utils/errorHttp.js";
import { autorizar } from "../middlewares/autorizar.js";

const router = Router();

// GET /api/config
router.get("/", async (req, res) => {
  res.json(await Config.obtener());
});

// PUT /api/config  (solo admin)  body: { rendimientoKmL?, precioLitroCOP?, sede? }
// Solo se actualizan los campos enviados. Aplica a las próximas entregas.
router.put("/", autorizar("admin"), async (req, res) => {
  const { rendimientoKmL, precioLitroCOP, sede } = req.body ?? {};
  const cambios = {};

  if (rendimientoKmL !== undefined) {
    if (!(Number(rendimientoKmL) > 0)) throw errorHttp(400, "El rendimiento (km/L) debe ser mayor que 0");
    cambios.rendimientoKmL = Number(rendimientoKmL);
  }
  if (precioLitroCOP !== undefined) {
    if (!(Number(precioLitroCOP) >= 0)) throw errorHttp(400, "El precio del litro no puede ser negativo");
    cambios.precioLitroCOP = Number(precioLitroCOP);
  }
  if (sede !== undefined) {
    if (!despacho.obtenerGrafo().tieneNodo(sede)) throw errorHttp(400, `La comuna "${sede}" no existe`);
    cambios.sede = sede;
  }
  if (Object.keys(cambios).length === 0) {
    throw errorHttp(400, "Envíe al menos uno de: rendimientoKmL, precioLitroCOP, sede");
  }

  const config = await Config.obtener();
  Object.assign(config, cambios);
  await config.save();
  res.json(config);
});

export default router;
