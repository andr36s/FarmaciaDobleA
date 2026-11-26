// ── Catálogo: categorías y productos (CRUD + stock) ──────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §4.
// Producto.categoria (texto) se mantiene sincronizado con el nombre de su
// Categoria, porque las Actividades 1–3 y el seed lo siguen usando.

import mongoose from "mongoose";
import Categoria from "../models/Categoria.js";
import Producto from "../models/Producto.js";
import { errorHttp } from "../utils/errorHttp.js";

/** "  analgésicos   Y antipiréticos " → "Analgésicos y antipiréticos". */
export function normalizarNombre(texto) {
  const limpio = String(texto ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

/** Expresión regular que encuentra el nombre exacto sin importar mayúsculas. */
const mismoNombre = (nombre) => new RegExp(`^${nombre.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");

function validarId(id, que) {
  if (!mongoose.isValidObjectId(id)) throw errorHttp(400, `El id de ${que} no es válido`);
}

// ── Categorías ───────────────────────────────────────────────────

/** Todas las categorías con cuántos productos tiene cada una. */
export async function listarCategorias({ soloActivas = false } = {}) {
  const [categorias, conteos] = await Promise.all([
    Categoria.find(soloActivas ? { activa: true } : {}).sort({ nombre: 1 }).lean(),
    Producto.aggregate([{ $group: { _id: "$categoriaId", productos: { $sum: 1 } } }]),
  ]);
  const porId = new Map(conteos.map((c) => [String(c._id), c.productos]));
  return categorias.map((c) => ({ ...c, productos: porId.get(String(c._id)) ?? 0 }));
}

export async function crearCategoria({ nombre, descripcion = "" } = {}) {
  const limpio = normalizarNombre(nombre);
  if (limpio.length < 3) throw errorHttp(400, "El nombre de la categoría debe tener al menos 3 caracteres");
  if (await Categoria.exists({ nombre: mismoNombre(limpio) })) {
    throw errorHttp(409, `Ya existe la categoría "${limpio}"`);
  }
  return (await Categoria.create({ nombre: limpio, descripcion: String(descripcion).trim() })).toObject();
}

export async function actualizarCategoria(id, { nombre, descripcion, activa } = {}) {
  validarId(id, "la categoría");
  const categoria = await Categoria.findById(id);
  if (!categoria) throw errorHttp(404, "No existe la categoría");

  if (nombre !== undefined) {
    const limpio = normalizarNombre(nombre);
    if (limpio.length < 3) throw errorHttp(400, "El nombre de la categoría debe tener al menos 3 caracteres");
    if (await Categoria.exists({ _id: { $ne: id }, nombre: mismoNombre(limpio) })) {
      throw errorHttp(409, `Ya existe la categoría "${limpio}"`);
    }
    categoria.nombre = limpio;
    // El texto de los productos sigue al nombre de su categoría.
    await Producto.updateMany({ categoriaId: categoria._id }, { categoria: limpio });
  }
  if (descripcion !== undefined) categoria.descripcion = String(descripcion).trim();
  if (activa !== undefined) categoria.activa = Boolean(activa);
  await categoria.save();
  return categoria.toObject();
}

/** Solo se borra si no tiene productos; si tiene, se puede desactivar. */
export async function eliminarCategoria(id) {
  validarId(id, "la categoría");
  const productos = await Producto.countDocuments({ categoriaId: id });
  if (productos > 0) {
    throw errorHttp(409, `La categoría tiene ${productos} productos: muévelos o desactívala en lugar de borrarla`);
  }
  const { deletedCount } = await Categoria.deleteOne({ _id: id });
  if (!deletedCount) throw errorHttp(404, "No existe la categoría");
}

// ── Productos ────────────────────────────────────────────────────

async function categoriaValida(categoriaId) {
  validarId(categoriaId, "la categoría");
  const categoria = await Categoria.findById(categoriaId).lean();
  if (!categoria) throw errorHttp(400, "La categoría no existe");
  if (!categoria.activa) throw errorHttp(400, `La categoría "${categoria.nombre}" está desactivada`);
  return categoria;
}

function numero(valor, nombre, { entero = false, minimo = 0 } = {}) {
  const n = Number(valor);
  if (!Number.isFinite(n) || n < minimo || (entero && !Number.isInteger(n))) {
    throw errorHttp(400, `${nombre} debe ser un ${entero ? "entero" : "número"} mayor o igual a ${minimo}`);
  }
  return n;
}

export async function listarProductos() {
  const productos = await Producto.find({}, { _id: 0 }).sort({ codigo: 1 }).lean();
  return productos.map((p) => ({ ...p, bajoStock: p.stock <= p.stockMinimo }));
}

export async function crearProducto({ nombre, categoriaId, precio, stock = 0, stockMinimo = 5 } = {}) {
  const limpio = String(nombre ?? "").trim().replace(/\s+/g, " ");
  if (limpio.length < 3) throw errorHttp(400, "El nombre del producto debe tener al menos 3 caracteres");
  if (await Producto.exists({ nombre: mismoNombre(limpio) })) throw errorHttp(409, `Ya existe "${limpio}"`);
  const categoria = await categoriaValida(categoriaId);

  // Código secuencial: el mayor existente + 1.
  const ultimo = await Producto.findOne({}, { codigo: 1 }).sort({ codigo: -1 }).lean();
  const producto = await Producto.create({
    codigo: (ultimo?.codigo ?? 0) + 1,
    nombre: limpio,
    categoria: categoria.nombre,
    categoriaId: categoria._id,
    precio: numero(precio, "El precio", { minimo: 1 }),
    stock: numero(stock, "El stock", { entero: true }),
    stockMinimo: numero(stockMinimo, "El stock mínimo", { entero: true }),
  });
  const { _id, ...datos } = producto.toObject(); // eslint-disable-line no-unused-vars
  return datos;
}

async function buscarProducto(codigo) {
  const producto = await Producto.findOne({ codigo: Number(codigo) });
  if (!producto) throw errorHttp(404, `No existe el producto ${codigo}`);
  return producto;
}

/** PATCH (admin): nombre, categoriaId, precio, stock, stockMinimo. */
export async function actualizarProducto(codigo, cambios = {}) {
  const producto = await buscarProducto(codigo);
  const { nombre, categoriaId, precio, stock, stockMinimo } = cambios;
  if (nombre !== undefined) {
    const limpio = String(nombre).trim().replace(/\s+/g, " ");
    if (limpio.length < 3) throw errorHttp(400, "El nombre del producto debe tener al menos 3 caracteres");
    if (await Producto.exists({ codigo: { $ne: producto.codigo }, nombre: mismoNombre(limpio) })) {
      throw errorHttp(409, `Ya existe "${limpio}"`);
    }
    producto.nombre = limpio;
  }
  if (categoriaId !== undefined) {
    const categoria = await categoriaValida(categoriaId);
    producto.categoriaId = categoria._id;
    producto.categoria = categoria.nombre;
  }
  if (precio !== undefined) producto.precio = numero(precio, "El precio", { minimo: 1 });
  if (stock !== undefined) producto.stock = numero(stock, "El stock", { entero: true });
  if (stockMinimo !== undefined) producto.stockMinimo = numero(stockMinimo, "El stock mínimo", { entero: true });
  await producto.save();
  const { _id, ...datos } = producto.toObject(); // eslint-disable-line no-unused-vars
  return datos;
}

/**
 * PATCH /productos/:codigo/stock (admin y empleado): { ajuste } suma o resta
 * unidades (llegó mercancía, se dañó una caja). Atómico y nunca negativo.
 */
export async function ajustarStock(codigo, { ajuste } = {}) {
  const delta = Number(ajuste);
  if (!Number.isInteger(delta) || delta === 0) throw errorHttp(400, "El ajuste debe ser un entero distinto de 0");
  const condicion = { codigo: Number(codigo), ...(delta < 0 ? { stock: { $gte: -delta } } : {}) };
  const producto = await Producto.findOneAndUpdate(
    condicion,
    { $inc: { stock: delta } },
    { returnDocument: "after", projection: { _id: 0 } }
  ).lean();
  if (!producto) {
    await buscarProducto(codigo); // 404 si no existe
    throw errorHttp(409, "El ajuste dejaría el stock en negativo");
  }
  return producto;
}

/** Los pedidos guardan copia del nombre y precio, así que borrar no los afecta. */
export async function eliminarProducto(codigo) {
  const { deletedCount } = await Producto.deleteOne({ codigo: Number(codigo) });
  if (!deletedCount) throw errorHttp(404, `No existe el producto ${codigo}`);
}
