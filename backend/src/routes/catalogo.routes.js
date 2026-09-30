import { Router } from "express";
import Cliente from "../models/Cliente.js";
import Producto from "../models/Producto.js";

// Rutas de solo lectura para llenar el formulario de "crear pedido" del frontend.
const router = Router();

// GET /api/clientes → código, nombre y comuna, ordenados por nombre
router.get("/clientes", async (req, res) => {
  res.json(await Cliente.find({}, { _id: 0 }).sort({ nombre: 1 }).lean());
});

// GET /api/productos → catálogo ordenado por código
router.get("/productos", async (req, res) => {
  res.json(await Producto.find({}, { _id: 0 }).sort({ codigo: 1 }).lean());
});

export default router;
