// ── Inicio de sesión ─────────────────────────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §2.
// Si el login sale bien, vuelve a la página que se quería abrir
// (location.state.desde) o a "/".

import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { RUTAS } from "../rutas.js";

export default function Login() {
  const { iniciarSesion, autenticado, cargando, usuario } = useAuth();
  const ubicacion = useLocation();
  const pendiente = ubicacion.state?.desde ?? "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  // Con la sesión abierta se va a la página pendiente; si no es para su rol
  // (p. ej. otro usuario la dejó abierta antes de salir), al inicio.
  if (!cargando && autenticado) {
    const ruta = RUTAS.find((r) => r.path === pendiente);
    const permitida = !ruta || ruta.roles.includes(usuario.rol);
    return <Navigate to={permitida ? pendiente : "/"} replace />;
  }

  async function entrar(evento) {
    evento.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      await iniciarSesion(email, password); // al abrirse la sesión, el Navigate de arriba redirige
    } catch (e) {
      setError(e.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="login">
      <form className="panel formulario login-caja" onSubmit={entrar}>
        <div className="marca login-marca">
          <span className="marca-logo" aria-hidden="true">+</span>
          <div>
            <strong>FarmaciaDobleA</strong>
            <small>Domicilios · Medellín</small>
          </div>
        </div>
        <h1>Iniciar sesión</h1>

        <label className="etiqueta-campo">
          Correo
          <input
            className="campo"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
        </label>
        <label className="etiqueta-campo">
          Contraseña
          <input
            className="campo"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>

        {error && <div className="aviso aviso-error">{error}</div>}
        <button className="boton boton-primario boton-grande" disabled={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
        <p className="texto-suave">Los usuarios de demostración están en docs/CONTRATOS.md.</p>
      </form>
    </main>
  );
}
