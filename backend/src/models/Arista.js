import mongoose from "mongoose";

// Vía entre dos comunas = arista NO dirigida del grafo, con peso en km.
const aristaSchema = new mongoose.Schema(
  {
    origen: { type: String, required: true }, // id de Nodo
    destino: { type: String, required: true }, // id de Nodo
    km: { type: Number, required: true, min: 0 },
  },
  { versionKey: false }
);

export default mongoose.model("Arista", aristaSchema);
