import mongoose from "mongoose";

// Contadores para los números consecutivos de facturas y pagos
// (docs/CONTRATOS.md §4). Dueño: Gómez.
// findOneAndUpdate con $inc es atómico en MongoDB: dos peticiones simultáneas
// nunca reciben el mismo número.
const contadorSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true }, // "factura" | "pago"
    valor: { type: Number, default: 0 },
  },
  { versionKey: false }
);

/** Devuelve el siguiente número de la secuencia (1, 2, 3, …). */
contadorSchema.statics.siguiente = async function (nombre) {
  const contador = await this.findOneAndUpdate(
    { _id: nombre },
    { $inc: { valor: 1 } },
    { upsert: true, returnDocument: "after" }
  );
  return contador.valor;
};

export default mongoose.model("Contador", contadorSchema, "contadores");
