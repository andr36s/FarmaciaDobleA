// ── Middleware de autorización por rol ───────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §2 y §3.
// Uso: router.put("/", autorizar("admin"), manejador)
//
// HORA 0: es un STUB que deja pasar todo. Implementación esperada:
//   si req.usuario?.rol no está en roles → 403 "No tienes permiso para esta acción".

import { ROLES } from "../config/parametros.js";

export function autorizar(...roles) {
  const desconocidos = roles.filter((r) => !ROLES.includes(r));
  if (desconocidos.length) throw new Error(`Rol desconocido en autorizar(): ${desconocidos.join(", ")}`);

  // eslint-disable-next-line no-unused-vars
  return (req, res, next) => {
    next(); // TODO(Gómez): comparar req.usuario.rol con roles
  };
}
