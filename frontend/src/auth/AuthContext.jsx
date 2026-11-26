// ── Sesión del usuario (login con JWT) ───────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §2 (sección Frontend).
//
// HORA 0: STUB. Simula una sesión abierta con permiso para todo, así la app
// sigue funcionando y el menú muestra todas las páginas mientras se implementa.
//
// Implementación esperada:
//   - Al cargar: leer el token de localStorage (CLAVE_TOKEN) y pedir GET /auth/yo.
//   - iniciarSesion(email, password): POST /auth/login, guardar token y usuario.
//   - cerrarSesion(): borrar el token y volver a /login.
//   - Escuchar window "fda:sesion-expirada" (lo emite api/cliente.js ante un 401).
//   - tieneRol(...roles): roles.includes(usuario.rol).

import { createContext, useContext } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // TODO(Gómez): reemplazar por la sesión real.
  const valor = {
    usuario: null,
    token: null,
    autenticado: true,
    cargando: false,
    iniciarSesion: async () => {
      throw new Error("El inicio de sesión todavía no está implementado");
    },
    cerrarSesion: () => {},
    tieneRol: () => true,
  };
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return contexto;
}
