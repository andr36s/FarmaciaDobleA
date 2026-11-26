// ── Tokens JWT ───────────────────────────────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §2.
// HS256 = HMAC-SHA256 con JWT_SECRET: la misma idea que la firma de las
// transacciones. Si alguien cambia el rol dentro del token, la firma deja de
// coincidir y jwt.verify lo rechaza.

import jwt from "jsonwebtoken";
import { JWT_SECRET, JWT_EXPIRA } from "../config/parametros.js";

/** Firma un token con { sub, email, rol } que vence en JWT_EXPIRA. */
export function firmarToken(usuario, secreto = JWT_SECRET, expira = JWT_EXPIRA) {
  return jwt.sign({ sub: String(usuario._id ?? usuario.id), email: usuario.email, rol: usuario.rol }, secreto, {
    algorithm: "HS256",
    expiresIn: expira,
  });
}

/** Payload del token, o null si está alterado, vencido o mal formado. */
export function verificarToken(token, secreto = JWT_SECRET) {
  try {
    // algorithms fijo: evita que un token con "alg: none" pase la verificación.
    const payload = jwt.verify(token, secreto, { algorithms: ["HS256"] });
    return /^[0-9a-f]{24}$/i.test(payload?.sub ?? "") ? payload : null;
  } catch {
    return null;
  }
}
