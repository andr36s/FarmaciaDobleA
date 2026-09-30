import mongoose from "mongoose";
import { CONFIG_POR_DEFECTO } from "../config/parametros.js";

// Documento ÚNICO con los parámetros de despacho (rendimiento de la moto,
// precio de la gasolina y comuna sede).
const configSchema = new mongoose.Schema(
  {
    rendimientoKmL: { type: Number, default: CONFIG_POR_DEFECTO.rendimientoKmL, min: 0.1 },
    precioLitroCOP: { type: Number, default: CONFIG_POR_DEFECTO.precioLitroCOP, min: 0 },
    sede: { type: String, default: CONFIG_POR_DEFECTO.sede },
  },
  { versionKey: false }
);

// Devuelve el documento de configuración; si no existe, lo crea con los valores por defecto.
configSchema.statics.obtener = async function () {
  const config = await this.findOne();
  return config ?? this.create({});
};

export default mongoose.model("Config", configSchema);
