// ── Autenticación ────────────────────────────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §2. Montado en /api/auth (público):
// /login no lleva token; /yo y sus variantes aplican autenticar aquí.
import { Router } from "express";
import { autenticar } from "../middlewares/autenticar.js";
import * as usuarios from "../operacion/usuarios.js";

const router = Router();

// POST /api/auth/login  body: { email, password } → { token, usuario }
router.post("/login", async (req, res) => {
  res.json(await usuarios.iniciarSesion(req.body));
});

// GET /api/auth/yo → usuario de la sesión (sin hash)
router.get("/yo", autenticar, async (req, res) => {
  res.json(await usuarios.obtenerUsuario(req.usuario.id));
});

// PATCH /api/auth/yo  body: { nombre } → cada quien edita su nombre (nunca el rol)
router.patch("/yo", autenticar, async (req, res) => {
  res.json(await usuarios.actualizarPerfil(req.usuario.id, req.body));
});

// PATCH /api/auth/yo/password  body: { actual, nueva } → 204
router.patch("/yo/password", autenticar, async (req, res) => {
  await usuarios.cambiarPassword(req.usuario.id, req.body);
  res.status(204).end();
});

export default router;
