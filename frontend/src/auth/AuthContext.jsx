// ── Sesión del usuario (login con JWT) ───────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §2 (sección Frontend).
//
//   Al abrir la app: ¿hay token en localStorage? → GET /auth/yo
//        ├─ responde → sesión abierta con ese usuario
//        └─ 401      → se borra el token (vencido o inválido)
//   iniciarSesion  → POST /auth/login, guarda token y usuario
//   cerrarSesion   → borra el token y lleva a /login
//   Un 401 en cualquier petición (evento "fda:sesion-expirada") cierra la sesión.
//
// Ocultar páginas según el rol es solo comodidad: quien hace cumplir los
// permisos es el backend.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CLAVE_TOKEN, EVENTO_SESION_EXPIRADA, leerToken } from "../api/cliente.js";
import { iniciarSesion as pedirToken, obtenerUsuarioActual } from "../api/operacion.js";
import { RUTA_LOGIN } from "../rutas.js";

const AuthContext = createContext(null);

function guardarToken(token) {
  try {
    if (token) localStorage.setItem(CLAVE_TOKEN, token);
    else localStorage.removeItem(CLAVE_TOKEN);
  } catch {
    // modo privado sin almacenamiento: la sesión dura lo que la pestaña
  }
}

export function AuthProvider({ children }) {
  const navegar = useNavigate();
  const [token, setToken] = useState(() => leerToken());
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(() => Boolean(leerToken()));

  // Con un token guardado, se pregunta al backend quién es (y si sigue vigente).
  useEffect(() => {
    if (!token || usuario) return;
    let activo = true;
    obtenerUsuarioActual()
      .then((u) => activo && setUsuario(u))
      .catch(() => {
        if (!activo) return;
        guardarToken(null);
        setToken(null);
      })
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [token, usuario]);

  const cerrarSesion = useCallback(() => {
    guardarToken(null);
    setToken(null);
    setUsuario(null);
    setCargando(false);
    navegar(RUTA_LOGIN, { replace: true });
  }, [navegar]);

  // api/cliente.js avisa cuando el backend responde 401.
  useEffect(() => {
    window.addEventListener(EVENTO_SESION_EXPIRADA, cerrarSesion);
    return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, cerrarSesion);
  }, [cerrarSesion]);

  const iniciarSesion = useCallback(async (email, password) => {
    const respuesta = await pedirToken(email, password);
    guardarToken(respuesta.token);
    setToken(respuesta.token);
    setUsuario(respuesta.usuario);
    setCargando(false);
    return respuesta.usuario;
  }, []);

  const valor = useMemo(
    () => ({
      usuario,
      token,
      autenticado: Boolean(token && usuario),
      cargando,
      iniciarSesion,
      cerrarSesion,
      actualizarUsuario: setUsuario,
      tieneRol: (...roles) => Boolean(usuario && roles.includes(usuario.rol)),
    }),
    [usuario, token, cargando, iniciarSesion, cerrarSesion]
  );
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return contexto;
}
