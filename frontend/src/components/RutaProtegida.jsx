// ── Ruta protegida por sesión y rol ──────────────────────────────
// Sin sesión → /login. Con sesión pero sin el rol → aviso. Si no, la página.
// Contrato: docs/CONTRATOS.md §2. Funciona tal cual en cuanto AuthContext
// tenga la sesión real.

import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { RUTA_LOGIN } from "../rutas.js";

export default function RutaProtegida({ roles, children }) {
  const { autenticado, cargando, tieneRol } = useAuth();
  const ubicacion = useLocation();

  if (cargando) return <p className="cargando">Comprobando sesión…</p>;
  if (!autenticado) return <Navigate to={RUTA_LOGIN} replace state={{ desde: ubicacion.pathname }} />;
  if (roles && !tieneRol(...roles)) {
    return (
      <div className="panel">
        <h2>No tienes permiso para ver esta página</h2>
        <p className="texto-suave">Pide a un administrador que revise tu rol.</p>
      </div>
    );
  }
  return children;
}
