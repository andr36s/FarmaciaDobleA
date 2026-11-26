import mongoose from "mongoose";

// Producto del catálogo de la farmacia. Precio en pesos colombianos (COP).
const productoSchema = new mongoose.Schema(
  {
    codigo: { type: Number, required: true, unique: true },
    nombre: { type: String, required: true },
    categoria: { type: String, required: true },
    precio: { type: Number, required: true, min: 0 },
    // Proyecto final (docs/CONTRATOS.md §4). "categoria" (texto) se conserva
    // por compatibilidad con las Actividades 1–3.
    categoriaId: { type: mongoose.Schema.Types.ObjectId, ref: "Categoria", default: null },
    stock: { type: Number, default: 0, min: 0 },
    stockMinimo: { type: Number, default: 5, min: 0 },
  },
  { versionKey: false }
);

export default mongoose.model("Producto", productoSchema);
