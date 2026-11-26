// ── Inicio de sesión ─────────────────────────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §2.
// HORA 0: provisional. Implementación esperada: formulario de email y
// contraseña → useAuth().iniciarSesion(); si sale bien, volver a la página
// de location.state.desde (o a "/").

import { Link } from "react-router-dom";

export default function Login() {
  return (
    <main className="contenido">
      <div className="panel">
        <h1>Iniciar sesión</h1>
        <p className="texto-suave">El inicio de sesión está en construcción (Gómez).</p>
        <Link to="/">Ir al inicio</Link>
      </div>
    </main>
  );
}
