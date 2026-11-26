import mongoose from "mongoose";
import { ROLES } from "../config/parametros.js";

// Usuario del sistema con rol (docs/CONTRATOS.md §2). Dueño: Gómez.
// La contraseña NUNCA se guarda en texto: solo su hash de bcryptjs, y
// select:false hace que no salga en las consultas salvo que se pida con
// .select("+passwordHash") (solo lo hace el login).
const usuarioSchema = new mongoose.Schema(
  {
    // Mismo valor que Transaccion.user: así se cruzan fraude y usuario.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    nombre: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    rol: { type: String, enum: ROLES, required: true },
    // Solo para rol cliente: código del Cliente (su comuna se usa en Dijkstra).
    clienteCodigo: { type: Number, default: null },
    activo: { type: Boolean, default: true }, // "eliminar" = desactivar
    ultimoAcceso: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

export default mongoose.model("Usuario", usuarioSchema, "usuarios");
