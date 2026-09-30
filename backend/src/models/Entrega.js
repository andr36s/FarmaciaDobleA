import mongoose from "mongoose";

// Resultado de despachar un pedido: la ruta calculada con Dijkstra
// y el consumo de gasolina del viaje de ida y vuelta.
const entregaSchema = new mongoose.Schema(
  {
    pedidoCodigo: { type: Number, required: true, index: true },
    ruta: { type: [String], required: true }, // ids de Nodo, de la sede al destino
    distanciaIdaKm: { type: Number, required: true },
    distanciaTotalKm: { type: Number, required: true }, // ida y vuelta = 2 × ida
    litros: { type: Number, required: true },
    costoCombustible: { type: Number, required: true }, // COP
    fecha: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

export default mongoose.model("Entrega", entregaSchema);
