import mongoose from "mongoose";

// Cliente de la farmacia. "comuna" es el id del Nodo (ej. "laureles")
// donde vive y a donde se le envían los domicilios.
const clienteSchema = new mongoose.Schema(
  {
    codigo: { type: Number, required: true, unique: true },
    nombre: { type: String, required: true },
    telefono: { type: String, required: true },
    comuna: { type: String, required: true },
  },
  { versionKey: false }
);

export default mongoose.model("Cliente", clienteSchema);
