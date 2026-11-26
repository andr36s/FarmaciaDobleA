import mongoose from "mongoose";

export const METODOS_PAGO = ["Efectivo", "Tarjeta", "Débito", "Nequi", "Daviplata", "Transferencia"];

// Pago de una factura (docs/CONTRATOS.md §4). Dueño: Gómez.
// Cada pago crea además una Transaccion firmada (idTxn) para que pase por
// las reglas de fraude y por el clasificador de IA.
const pagoSchema = new mongoose.Schema(
  {
    numero: { type: Number, required: true, unique: true }, // consecutivo (Contador "pago")
    facturaNumero: { type: Number, required: true, index: true },
    metodo: { type: String, enum: METODOS_PAGO, required: true },
    valor: { type: Number, required: true, min: 0 },
    comprobante: { type: String, default: "" }, // nombre del archivo o URL
    // SHA-256 del archivo del comprobante ("" si no hay). Se firma en la cadena.
    comprobanteSha256: { type: String, default: "" },
    fecha: { type: Date, default: Date.now },
    idTxn: { type: Number, default: null },
    hash: { type: String, required: true },
    hashAnterior: { type: String, required: true },
  },
  { versionKey: false }
);

export default mongoose.model("Pago", pagoSchema, "pagos");
