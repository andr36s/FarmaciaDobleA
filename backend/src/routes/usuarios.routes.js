// ── Usuarios (CRUD) ──────────────────────────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §2 y §3. Montado con autenticar.
//   admin    → todo
//   empleado → ver y crear SOLO clientes
//   cliente  → nada aquí (su perfil está en /api/auth/yo)
import { Router } from "express";
import { autorizar } from "../middlewares/autorizar.js";
import * as usuarios from "../operacion/usuarios.js";
import { errorHttp } from "../utils/errorHttp.js";

const router = Router();
const personal = autorizar("admin", "empleado");
const soloAdmin = autorizar("admin");

// GET /api/usuarios?rol=  → { total, usuarios }
router.get("/", personal, async (req, res) => {
  let { rol } = req.query;
  if (req.usuario.rol === "empleado") {
    if (rol && rol !== "cliente") throw errorHttp(403, "No tienes permiso para esta acción");
    rol = "cliente";
  }
  res.json(await usuarios.listarUsuarios({ rol }));
});

// POST /api/usuarios  body: { email, nombre, password, rol, clienteCodigo? }
router.post("/", personal, async (req, res) => {
  if (req.usuario.rol === "empleado" && req.body?.rol !== "cliente") {
    throw errorHttp(403, "Un empleado solo puede crear usuarios con rol cliente");
  }
  res.status(201).json(await usuarios.crearUsuario(req.body));
});

// PATCH /api/usuarios/:id  (admin) campos parciales
router.patch("/:id", soloAdmin, async (req, res) => {
  res.json(await usuarios.actualizarUsuario(req.params.id, req.body, req.usuario));
});

// DELETE /api/usuarios/:id  (admin) → activo:false
router.delete("/:id", soloAdmin, async (req, res) => {
  res.json(await usuarios.desactivarUsuario(req.params.id, req.usuario));
});

export default router;
