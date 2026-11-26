import mongoose from "mongoose";

// Factura de un pedido (docs/CONTRATOS.md §4). Dueño: Gómez.
// hash / hashAnterior forman la cadena de integridad: cada factura firma
// sus datos junto con el hash de la anterior. La primera usa "0" × 64.
// Anular NO cambia el hash: anulada, motivoAnulacion y anuladaPor no se firman.
const facturaSchema = new mongoose.Schema(
  {
    numero: { type: Number, required: true, unique: true }, // consecutivo (Contador "factura")
    pedidoCodigo: { type: Number, required: true, index: true },
    usuarioEmail: { type: String, required: true, index: true },
    empleadoId: { type: mongoose.Schema.Types.ObjectId, ref: "Usuario", default: null },
    subtotal: { type: Number, required: true, min: 0 },
    descuento: { type: Number, default: 0, min: 0 }, // COP
    iva: { type: Number, required: true, min: 0 }, // IVA × (subtotal − descuento)
    total: { type: Number, required: true, min: 0 },
    anulada: { type: Boolean, default: false },
    motivoAnulacion: { type: String, default: "" },
    anuladaPor: { type: mongoose.Schema.Types.ObjectId, ref: "Usuario", default: null },
    fecha: { type: Date, default: Date.now },
    hash: { type: String, required: true },
    hashAnterior: { type: String, required: true },
  },
  { versionKey: false }
);

export default mongoose.model("Factura", facturaSchema, "facturas");
