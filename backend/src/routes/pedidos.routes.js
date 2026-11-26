// ── Rutas de pedidos: /api/pedidos ────────────────────────────────
// Listar, buscar por código (lineal vs. binaria, contando comparaciones),
// crear y cancelar. El cliente solo ve y crea los suyos.

import { Router } from "express";
import Pedido from "../models/Pedido.js";
import * as despacho from "../servicios/despacho.js";
import { busquedaLineal, busquedaBinaria } from "../algoritmos/busqueda.js";
import { errorHttp } from "../utils/errorHttp.js";
import { autorizar, esPersonal } from "../middlewares/autorizar.js";

// Montado con autenticar (docs/CONTRATOS.md §3):
//   personal → ve y gestiona todos · cliente → solo los suyos
const router = Router();

const ESTADOS = ["pendiente", "entregado", "cancelado"];
const LIMITE_POR_DEFECTO = 50;
const LIMITE_MAXIMO = 500;

// GET /api/pedidos?estado=&limite=  → los más recientes primero
router.get("/", async (req, res) => {
  const { estado } = req.query;
  if (estado && !ESTADOS.includes(estado)) {
    throw errorHttp(400, `Estado inválido. Use uno de: ${ESTADOS.join(", ")}`);
  }

  const limite = req.query.limite === undefined ? LIMITE_POR_DEFECTO : Number(req.query.limite);
  if (!Number.isInteger(limite) || limite < 1 || limite > LIMITE_MAXIMO) {
    throw errorHttp(400, `El límite debe ser un entero entre 1 y ${LIMITE_MAXIMO}`);
  }

  const filtro = estado ? { estado } : {};
  // Un cliente solo ve sus propios pedidos.
  if (!esPersonal(req.usuario)) filtro.clienteCodigo = req.usuario.clienteCodigo ?? -1;
  const [total, pedidos] = await Promise.all([
    Pedido.countDocuments(filtro),
    Pedido.find(filtro).sort({ codigo: -1 }).limit(limite).lean(),
  ]);
  res.json({ total, pedidos });
});

// GET /api/pedidos/buscar/:codigo?metodo=lineal|binaria
// Trae TODOS los pedidos ordenados por código y ejecuta la búsqueda hecha a mano,
// devolviendo cuántas comparaciones necesitó.
router.get("/buscar/:codigo", autorizar("admin", "empleado"), async (req, res) => {
  const codigo = Number(req.params.codigo);
  if (!Number.isInteger(codigo)) throw errorHttp(400, "El código debe ser un número entero");

  const metodo = req.query.metodo ?? "lineal";
  if (!["lineal", "binaria"].includes(metodo)) {
    throw errorHttp(400, 'El método debe ser "lineal" o "binaria"');
  }

  const lista = await Pedido.find().sort({ codigo: 1 }).lean();
  const busqueda = metodo === "lineal" ? busquedaLineal : busquedaBinaria;
  const { resultado, posicion, operaciones } = busqueda(lista, codigo);

  // No encontrarlo también es un resultado válido de la búsqueda (con sus
  // operaciones), por eso se responde 200 con encontrado = false.
  res.json({
    metodo,
    codigo,
    n: lista.length,
    encontrado: resultado !== null,
    posicion,
    operaciones,
    pedido: resultado,
  });
});

// POST /api/pedidos  body: { clienteCodigo, canal?, items: [{ productoCodigo, cantidad }] }
// El cliente no elige clienteCodigo: se toma de su sesión. Su canal es "web" o "app".
router.post("/", async (req, res) => {
  const resultado = await despacho.crearPedido(req.body, req.usuario);
  res.status(201).json(resultado);
});

// PATCH /api/pedidos/:codigo/cancelar → solo si sigue pendiente (cliente: los suyos)
router.patch("/:codigo/cancelar", async (req, res) => {
  const codigo = Number(req.params.codigo);
  if (!Number.isInteger(codigo)) throw errorHttp(400, "El código debe ser un número entero");
  res.json(await despacho.cancelarPedido(codigo, req.usuario));
});

export default router;
