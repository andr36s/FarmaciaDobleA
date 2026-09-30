import mongoose from "mongoose";

// Comuna de Medellín = vértice del grafo.
// x, y son coordenadas para dibujarla en un lienzo SVG de 800x600 (norte arriba).
const nodoSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true }, // ej. "candelaria"
    nombre: { type: String, required: true },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
  },
  // id: false desactiva el virtual "id" de Mongoose, porque aquí "id"
  // es un campo propio del documento.
  { versionKey: false, id: false }
);

export default mongoose.model("Nodo", nodoSchema);
