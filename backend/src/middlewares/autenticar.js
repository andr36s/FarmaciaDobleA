// ── Middleware de autenticación (JWT) ────────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §2.
//
//   Authorization: Bearer <token>
//        │
//        ├─ falta o no es "Bearer"      → 401 "Debes iniciar sesión"
//        ├─ firma inválida o vencido    → 401 "La sesión expiró o no es válida"
//        ├─ usuario borrado o inactivo  → 401 (mismo mensaje)
//        └─ ok → req.usuario = { id, email, nombre, rol, clienteCodigo } → next()
//
// Se consulta el usuario en Mongo en cada petición: así, si un admin lo
// desactiva o le cambia el rol, el cambio aplica de inmediato aunque el
// token todavía no haya vencido.
// Express 5 envía al manejador de errores lo que lance esta función async.

import { verificarToken } from "../operacion/tokens.js";
import Usuario from "../models/Usuario.js";
import { errorHttp } from "../utils/errorHttp.js";

const SESION_INVALIDA = "La sesión expiró o no es válida";

export async function autenticar(req, res, next) {
  const [tipo, token] = (req.headers.authorization ?? "").split(" ");
  if (tipo !== "Bearer" || !token) throw errorHttp(401, "Debes iniciar sesión");

  const payload = verificarToken(token); // null si la firma no cuadra o ya venció
  if (!payload) throw errorHttp(401, SESION_INVALIDA);

  const usuario = await Usuario.findById(payload.sub).lean();
  if (!usuario || !usuario.activo) throw errorHttp(401, SESION_INVALIDA);

  req.usuario = {
    id: String(usuario._id),
    email: usuario.email,
    nombre: usuario.nombre,
    rol: usuario.rol,
    clienteCodigo: usuario.clienteCodigo ?? null,
  };
  next();
}
