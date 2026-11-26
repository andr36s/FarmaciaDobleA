import mongoose from "mongoose";

// Transacción de pago recibida por la API. El "hash" es la firma HMAC-SHA256
// que envía el cliente; el servicio la verifica para detectar alteraciones.
const transaccionSchema = new mongoose.Schema(
  {
    idTxn: { type: Number, required: true, unique: true },
    user: { type: String, required: true, index: true }, // email del usuario
    date: { type: Date, required: true, index: true },
    value: { type: Number, required: true, min: 0 }, // COP
    ip: { type: String, default: "" },
    paymentMethod: { type: String, required: true },
    // procesada: sin anomalías · sospechosa: con alguna anomalía ·
    // rechazada: el hash no coincide (posible alteración de los datos)
    estado: {
      type: String,
      enum: ["procesada", "sospechosa", "rechazada"],
      default: "procesada",
    },
    hash: { type: String, default: "" },
    // Resultado del clasificador de IA (docs/CONTRATOS.md §5). null si el
    // microservicio no respondió o la transacción aún no se ha clasificado.
    clasificacionIA: {
      type: {
        probabilidad: { type: Number, min: 0, max: 1 },
        clase: { type: String, enum: ["normal", "fraudulenta"] },
        version: { type: String },
      },
      default: null,
      _id: false,
    },
  },
  { timestamps: true, versionKey: false } // createdAt y updatedAt automáticos
);

export default mongoose.model("Transaccion", transaccionSchema, "transacciones");
