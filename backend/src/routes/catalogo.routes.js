// ── Catálogo: clientes y productos ───────────────────────────────
// Se monta en /api SIN middleware (docs/CONTRATOS.md §3), así que cada ruta
// aplica sus propios permisos:
//   GET /clientes            personal (los datos de los clientes no son públicos)
//   GET /productos           cualquier usuario con sesión (catálogo)
//   POST/PATCH/DELETE        admin · PATCH /productos/:codigo/stock también empleado
import { Router } from "express";
import Cliente from "../models/Cliente.js";
import { autenticar } from "../middlewares/autenticar.js";
import { autorizar } from "../middlewares/autorizar.js";
import * as catalogo from "../operacion/catalogo.js";

const router = Router();
const personal = [autenticar, autorizar("admin", "empleado")];
const soloAdmin = [autenticar, autorizar("admin")];

// GET /api/clientes → código, nombre y comuna, ordenados por nombre
router.get("/clientes", ...personal, async (req, res) => {
  res.json(await Cliente.find({}, { _id: 0 }).sort({ nombre: 1 }).lean());
});

// GET /api/productos → catálogo ordenado por código (con stock y bajoStock)
router.get("/productos", autenticar, async (req, res) => {
  res.json(await catalogo.listarProductos());
});

// POST /api/productos  body: { nombre, categoriaId, precio, stock?, stockMinimo? }
router.post("/productos", ...soloAdmin, async (req, res) => {
  res.status(201).json(await catalogo.crearProducto(req.body));
});

// PATCH /api/productos/:codigo/stock  body: { ajuste: +n | -n }
router.patch("/productos/:codigo/stock", ...personal, async (req, res) => {
  res.json(await catalogo.ajustarStock(req.params.codigo, req.body));
});

// PATCH /api/productos/:codigo  campos parciales
router.patch("/productos/:codigo", ...soloAdmin, async (req, res) => {
  res.json(await catalogo.actualizarProducto(req.params.codigo, req.body));
});

// DELETE /api/productos/:codigo → 204
router.delete("/productos/:codigo", ...soloAdmin, async (req, res) => {
  await catalogo.eliminarProducto(req.params.codigo);
  res.status(204).end();
});

export default router;
