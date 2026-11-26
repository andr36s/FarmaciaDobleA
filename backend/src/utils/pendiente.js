// Router provisional para los módulos que aún no existen: responde
// 501 (Not Implemented) en todas sus rutas, con el dueño y la sección del
// contrato. Cada dueño lo reemplaza al implementar su módulo.
import { Router } from "express";

export function routerPendiente(modulo, dueno, seccion) {
  const router = Router();
  router.use((req, res) => {
    res.status(501).json({
      error: `El módulo "${modulo}" está en construcción (${dueno}). Ver docs/CONTRATOS.md ${seccion}.`,
    });
  });
  return router;
}
