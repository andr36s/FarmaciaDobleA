import mongoose from "mongoose";

// Categoría del catálogo (docs/CONTRATOS.md §4). Dueño: Gómez.
const categoriaSchema = new mongoose.Schema(
  {
    nombre: { type: String, required: true, unique: true, trim: true }, // ya normalizado
    descripcion: { type: String, default: "" },
    activa: { type: Boolean, default: true },
  },
  { versionKey: false }
);

export default mongoose.model("Categoria", categoriaSchema, "categorias");
