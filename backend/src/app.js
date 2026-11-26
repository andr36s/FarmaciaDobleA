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
// Proyecto final (docs/CONTRATOS.md). Gómez: auth, usuarios, categorías,
// facturas, pagos, integridad. Solorzano: calidad, ia, perfiles, panel.
import authRoutes from "./routes/auth.routes.js";
import usuariosRoutes from "./routes/usuarios.routes.js";
import categoriasRoutes from "./routes/categorias.routes.js";
import facturasRoutes from "./routes/facturas.routes.js";
import pagosRoutes from "./routes/pagos.routes.js";
import integridadRoutes from "./routes/integridad.routes.js";
import calidadRoutes from "./routes/calidad.routes.js";
import iaRoutes from "./routes/ia.routes.js";
import perfilesRoutes from "./routes/perfiles.routes.js";
import panelRoutes from "./routes/panel.routes.js";
import { autenticar } from "./middlewares/autenticar.js";
import { autorizar } from "./middlewares/autorizar.js";

const app = express();

// Atajos para la matriz de permisos (docs/CONTRATOS.md §3).
const personal = [autenticar, autorizar("admin", "empleado")];
const soloAdmin = [autenticar, autorizar("admin")];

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

// Montaje con la matriz de permisos (docs/CONTRATOS.md §3). Mientras
// autenticar y autorizar sean stubs, todas las rutas siguen abiertas.

// Público: el login. /auth/yo aplica autenticar dentro de su router.
app.use("/api/auth", authRoutes);

// Cualquier usuario con sesión; los permisos finos van dentro de cada router.
app.use("/api/usuarios", autenticar, usuariosRoutes);
app.use("/api/categorias", autenticar, categoriasRoutes);
app.use("/api/pedidos", autenticar, pedidosRoutes);
app.use("/api/facturas", autenticar, facturasRoutes);
app.use("/api/pagos", autenticar, pagosRoutes);

// Solo personal (admin y empleado).
app.use("/api/despacho", ...personal, despachoRoutes);
app.use("/api/grafo", ...personal, grafoRoutes);
app.use("/api/analisis", ...personal, analisisRoutes);
app.use("/api/config", ...personal, configRoutes); // PUT: solo admin, dentro del router
app.use("/api/calidad", ...personal, calidadRoutes); // POST /limpiar: solo admin
app.use("/api/ia", ...personal, iaRoutes); // POST /reentrenar: solo admin
app.use("/api/perfiles", ...personal, perfilesRoutes);
app.use("/api/panel", ...personal, panelRoutes);

// Solo admin.
app.use("/api/integridad", ...soloAdmin, integridadRoutes);

// Montados en /api SIN middleware: ponerlo aquí afectaría a todo /api.
// Cada ruta aplica autenticar/autorizar por su cuenta, y POST /transacciones
// queda pública (la protege la firma HMAC del generador del docente).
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
