import mongoose from "mongoose";

// Los tres primeros los generan las reglas de la Actividad 3; los demás son
// del proyecto final (docs/CONTRATOS.md §5): Simple Statistics y el modelo de IA.
export const TIPOS_ANOMALIA = [
  "POSIBLE_FRAUDE",
  "HASH_INVALIDO",
  "LIMITE_HORARIO",
  "ATIPICO_MONTO",
  "ANULACIONES_EXCESIVAS",
  "IA_FRAUDE",
];
export const NIVELES_ANOMALIA = ["bajo", "medio", "alto", "critico"];
export const ESTADOS_ANOMALIA = ["abierta", "revisada", "descartada"];

// Irregularidad detectada al procesar una transacción.
const anomaliaSchema = new mongoose.Schema(
  {
    transaccion_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Transaccion",
      required: true,
      index: true,
    },
    tipo: { type: String, enum: TIPOS_ANOMALIA, required: true },
    nivel: { type: String, enum: NIVELES_ANOMALIA, required: true },
    // Cuántas transacciones del usuario había en la ventana (o en la franja
    // horaria, para LIMITE_HORARIO) cuando se detectó la anomalía.
    cantidad_transacciones: { type: Number, default: 1 },
    ventana_segundos: { type: Number, default: 0 },
    usuario: { type: String, required: true, index: true },
    // Seguimiento de la revisión (PATCH /api/anomalias/:id).
    estado: { type: String, enum: ESTADOS_ANOMALIA, default: "abierta" },
    fecha_creacion: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

export default mongoose.model("Anomalia", anomaliaSchema, "anomalias");
