import mongoose from "mongoose";
import { CANALES } from "../config/parametros.js";

// Cada ítem guarda una copia del nombre y del precio al momento de la compra,
// así el pedido no cambia si luego se modifica el catálogo.
const itemSchema = new mongoose.Schema(
  {
    productoCodigo: { type: Number, required: true },
    nombre: { type: String, required: true },
    cantidad: { type: Number, required: true, min: 1 },
    precioUnitario: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const pedidoSchema = new mongoose.Schema(
  {
    // Secuencial desde 1001. "unique" crea un índice, lo que además permite
    // traer la lista ordenada por código para la búsqueda binaria.
    codigo: { type: Number, required: true, unique: true },
    clienteCodigo: { type: Number, required: true },
    comunaDestino: { type: String, required: true }, // id del Nodo destino
    items: { type: [itemSchema], required: true },
    total: { type: Number, required: true, min: 0 }, // COP
    estado: {
      type: String,
      enum: ["pendiente", "entregado", "cancelado"],
      default: "pendiente",
    },
    fechaCreacion: { type: Date, default: Date.now },
    // Proyecto final (docs/CONTRATOS.md §4).
    canal: { type: String, enum: CANALES, default: "domicilio" },
    empleadoId: { type: mongoose.Schema.Types.ObjectId, ref: "Usuario", default: null },
    creadoPor: { type: mongoose.Schema.Types.ObjectId, ref: "Usuario", default: null },
    // Hash encadenado (integridad/cadena.js): cada pedido firma también el hash del anterior.
    hash: { type: String, default: "" },
    hashAnterior: { type: String, default: "" },
  },
  { versionKey: false }
);

export default mongoose.model("Pedido", pedidoSchema);
