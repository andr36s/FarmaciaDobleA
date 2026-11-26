// ── Middleware de autenticación (JWT) ────────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §2.
//
// HORA 0: es un STUB que deja pasar todo (llama a next() sin verificar) para
// que la app siga funcionando mientras se implementa. app.js ya lo aplica en
// cada montaje según la matriz de permisos.
//
// Implementación esperada:
//   1. Leer "Authorization: Bearer <token>"; si falta → 401 "Debes iniciar sesión".
//   2. jwt.verify(token, JWT_SECRET); si falla o expiró → 401 "La sesión expiró o no es válida".
//   3. Buscar el Usuario por payload.sub; si no existe o activo:false → mismo 401.
//   4. req.usuario = { id, email, rol, clienteCodigo }; next().

// eslint-disable-next-line no-unused-vars
export function autenticar(req, res, next) {
  next(); // TODO(Gómez): verificar el token
}
