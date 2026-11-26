// ── API de los módulos operativos (Gómez) ────────────────────────
// Auth, usuarios, categorías, productos, facturas, pagos e integridad.
// Contrato: docs/CONTRATOS.md §2 y §4. Usa la instancia compartida de cliente.js.

// eslint-disable-next-line no-unused-vars
import { api } from "./cliente.js";

// Ejemplo de forma esperada:
// export const iniciarSesion = (email, password) => api.post("/auth/login", { email, password });
