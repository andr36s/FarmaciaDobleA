// ── Perfiles de usuario (Simple Statistics) ──────────────────────
// Dueño: Solorzano. Contrato: docs/CONTRATOS.md §5. Montado para el personal.
import { Router } from "express";
import * as perfiles from "../analisis/perfilUsuario.js";
import { errorHttp } from "../utils/errorHttp.js";

const router = Router();

// GET /api/perfiles/usuarios → todos los perfiles, del mayor score al menor
router.get("/usuarios", async (req, res) => {
  res.json(await perfiles.listarPerfiles());
});

// GET /api/perfiles/usuarios/:email → { email, n, media, desviacion, q1, q2, q3, iqr,
//   limiteInferior, limiteSuperior, tasaAnulaciones, tasaDescuentos, score }
router.get("/usuarios/:email", async (req, res) => {
  const perfil = await perfiles.perfilDe(req.params.email);
  if (!perfil) throw errorHttp(404, `No hay datos del usuario ${req.params.email}`);
  res.json(perfil);
});

// GET /api/perfiles/alertas → [{ email, tipo, valor, umbral }]
router.get("/alertas", async (req, res) => {
  res.json(await perfiles.alertas());
});

export default router;
