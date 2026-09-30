// ── Conexión a MongoDB con Mongoose ──────────────────────────────

import mongoose from "mongoose";
import { MONGO_URI } from "./parametros.js";

export async function conectarDB() {
  // serverSelectionTimeoutMS: si Mongo no responde en 5 s se lanza el error
  // en vez de quedarse esperando indefinidamente.
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  console.log(`✅ MongoDB conectado: ${mongoose.connection.name}`);
}

export async function desconectarDB() {
  await mongoose.disconnect();
}
