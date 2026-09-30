// ── Aplicación Express: middlewares y rutas ──────────────────────
// Express 5 envía automáticamente al manejador de errores cualquier error
// lanzado dentro de una ruta async, por eso las rutas no usan try/catch.

import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import pedidosRoutes from "./routes/pedidos.routes.js";
import despachoRoutes from "./routes/despacho.routes.js";
import grafoRoutes from "./routes/grafo.routes.js";
import analisisRoutes from "./routes/analisis.routes.js";
import configRoutes from "./routes/config.routes.js";
import catalogoRoutes from "./routes/catalogo.routes.js";
import transaccionesRoutes from "./routes/transacciones.routes.js";

const app = express();

app.use(cors()); // permite que el frontend (Vite, otro puerto) llame a la API
app.use(express.json()); // convierte el cuerpo JSON de las peticiones en req.body

// Ruta de salud: sirve para comprobar que el servidor y la BD están arriba.
app.get("/api/salud", (req, res) => {
  const conectada = mongoose.connection.readyState === 1;
  res.json({
    ok: true,
    mensaje: "API de FarmaciaDobleA funcionando",
    baseDatos: conectada ? "conectada" : "desconectada",
    fecha: new Date().toISOString(),
  });
});

app.use("/api/pedidos", pedidosRoutes);
app.use("/api/despacho", despachoRoutes);
app.use("/api/grafo", grafoRoutes);
app.use("/api/analisis", analisisRoutes);
app.use("/api/config", configRoutes);
app.use("/api", catalogoRoutes); // /api/clientes y /api/productos
app.use("/api", transaccionesRoutes); // /api/transacciones y /api/anomalias

// Cualquier ruta que no exista.
app.use((req, res) => {
  res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
});

// Manejador central de errores: responde siempre con un mensaje en español.
// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "El cuerpo de la petición no es un JSON válido" });
  }
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({ error: "Datos inválidos: revisa el tipo y el formato de los campos enviados" });
  }
  if (!error.status) console.error(error); // solo se registran los errores inesperados
  res.status(error.status || 500).json({
    error: error.status ? error.message : "Error interno del servidor",
  });
});

export default app;
