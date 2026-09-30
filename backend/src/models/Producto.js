import mongoose from "mongoose";

// Producto del catálogo de la farmacia. Precio en pesos colombianos (COP).
const productoSchema = new mongoose.Schema(
  {
    codigo: { type: Number, required: true, unique: true },
    nombre: { type: String, required: true },
    categoria: { type: String, required: true },
    precio: { type: Number, required: true, min: 0 },
  },
  { versionKey: false }
);

export default mongoose.model("Producto", productoSchema);
