// ── Middleware de autorización por rol ───────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §2 y §3.
// Uso: router.put("/", autorizar("admin"), manejador)
// Va siempre DESPUÉS de autenticar (necesita req.usuario).

import { ROLES } from "../config/parametros.js";
import { errorHttp } from "../utils/errorHttp.js";

export function autorizar(...roles) {
  // Un error de escritura ("admn") se detecta al arrancar, no en producción.
  const desconocidos = roles.filter((r) => !ROLES.includes(r));
  if (desconocidos.length) throw new Error(`Rol desconocido en autorizar(): ${desconocidos.join(", ")}`);

  return (req, res, next) => {
    if (!req.usuario) throw errorHttp(401, "Debes iniciar sesión");
    if (!roles.includes(req.usuario.rol)) throw errorHttp(403, "No tienes permiso para esta acción");
    next();
  };
}

/** true si el usuario de la petición es admin o empleado. */
export const esPersonal = (usuario) => usuario?.rol === "admin" || usuario?.rol === "empleado";
