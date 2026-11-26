// ── Rutas del grafo: /api/grafo ───────────────────────────────────
// Comunas (nodos) y vías (aristas) para dibujar el mapa, y la ruta más corta
// desde la sede a una comuna calculada con Dijkstra (Actividad 2).

import { Router } from "express";
import Nodo from "../models/Nodo.js";
import Arista from "../models/Arista.js";
import Config from "../models/Config.js";
import * as despacho from "../servicios/despacho.js";
import { dijkstra, reconstruirCamino } from "../estructuras/dijkstra.js";

const router = Router();

// GET /api/grafo → nodos (con coordenadas), aristas y sede
router.get("/", async (req, res) => {
  const [nodos, aristas, config] = await Promise.all([
    Nodo.find({}, { _id: 0 }).lean(),
    Arista.find({}, { _id: 0 }).lean(),
    Config.obtener(),
  ]);
  res.json({ nodos, aristas, sede: config.sede });
});

// GET /api/grafo/ruta/:destino → camino más corto desde la sede con Dijkstra
router.get("/ruta/:destino", async (req, res) => {
  const { destino } = req.params;
  const { sede } = await Config.obtener();

  // dijkstra y reconstruirCamino lanzan 404 si la comuna no existe.
  const { distancias, previos, operaciones } = dijkstra(despacho.obtenerGrafo(), sede);
  const camino = reconstruirCamino(previos, destino);
  const alcanzable = distancias[destino] !== Infinity;

  res.json({
    origen: sede,
    destino,
    camino: alcanzable ? camino : [],
    caminoNombres: alcanzable ? camino.map(despacho.nombreComuna) : [],
    distancia: alcanzable ? distancias[destino] : null,
    // JSON no admite Infinity: las comunas inalcanzables se envían como null.
    distancias: Object.fromEntries(
      Object.entries(distancias).map(([id, km]) => [id, km === Infinity ? null : km])
    ),
    operaciones,
  });
});

export default router;
