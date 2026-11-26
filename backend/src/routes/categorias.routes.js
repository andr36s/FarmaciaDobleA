// ── Categorías ───────────────────────────────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §4. Montado con autenticar.
// Todos ven las categorías (el cliente solo las activas); solo el admin las cambia.
import { Router } from "express";
import { autorizar, esPersonal } from "../middlewares/autorizar.js";
import * as catalogo from "../operacion/catalogo.js";

const router = Router();
const soloAdmin = autorizar("admin");

// GET /api/categorias → [{ _id, nombre, descripcion, activa, productos }]
router.get("/", async (req, res) => {
  res.json(await catalogo.listarCategorias({ soloActivas: !esPersonal(req.usuario) }));
});

// POST /api/categorias  body: { nombre, descripcion? }
router.post("/", soloAdmin, async (req, res) => {
  res.status(201).json(await catalogo.crearCategoria(req.body));
});

// PATCH /api/categorias/:id  body: { nombre?, descripcion?, activa? }
router.patch("/:id", soloAdmin, async (req, res) => {
  res.json(await catalogo.actualizarCategoria(req.params.id, req.body));
});

// DELETE /api/categorias/:id → 204 (409 si tiene productos)
router.delete("/:id", soloAdmin, async (req, res) => {
  await catalogo.eliminarCategoria(req.params.id);
  res.status(204).end();
});

export default router;
