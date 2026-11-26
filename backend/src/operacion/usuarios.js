// ── Usuarios: login, perfil y CRUD ───────────────────────────────
// Dueño: Gómez. Contrato: docs/CONTRATOS.md §2 y §3.
// Las contraseñas se guardan solo como hash de bcryptjs (costo 10). La
// respuesta nunca incluye passwordHash (select:false en el modelo).

import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import Usuario from "../models/Usuario.js";
import Cliente from "../models/Cliente.js";
import { BCRYPT_COSTO, ROLES } from "../config/parametros.js";
import { errorHttp } from "../utils/errorHttp.js";
import { firmarToken } from "./tokens.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PASSWORD_MINIMO = 8;
const CREDENCIALES_INVALIDAS = "Correo o contraseña incorrectos";

// Hash de una clave cualquiera: si el correo no existe se compara igual contra
// este hash, así el login tarda lo mismo y no revela qué correos existen.
const HASH_SEÑUELO = bcrypt.hashSync("clave-que-nadie-usa", BCRYPT_COSTO);

/** Datos públicos de un usuario (lo que puede ver el frontend). */
export function usuarioPublico(u) {
  return {
    id: String(u._id),
    email: u.email,
    nombre: u.nombre,
    rol: u.rol,
    clienteCodigo: u.clienteCodigo ?? null,
    activo: u.activo,
    ultimoAcceso: u.ultimoAcceso ?? null,
    createdAt: u.createdAt,
  };
}

function validarPassword(password) {
  if (typeof password !== "string" || password.length < PASSWORD_MINIMO) {
    throw errorHttp(400, `La contraseña debe tener al menos ${PASSWORD_MINIMO} caracteres`);
  }
}

function validarId(id) {
  if (!mongoose.isValidObjectId(id)) throw errorHttp(400, "El id del usuario no es válido");
}

/** Comprueba que clienteCodigo exista en la colección de clientes. */
async function validarClienteCodigo(codigo) {
  const numero = Number(codigo);
  if (!Number.isInteger(numero)) throw errorHttp(400, "clienteCodigo debe ser un número entero");
  if (!(await Cliente.exists({ codigo: numero }))) throw errorHttp(400, `No existe el cliente ${numero}`);
  return numero;
}

// ── Sesión ───────────────────────────────────────────────────────

/** POST /auth/login → { token, usuario } o 401 con un único mensaje. */
export async function iniciarSesion({ email, password } = {}) {
  if (typeof email !== "string" || typeof password !== "string") {
    throw errorHttp(400, "Envía email y password");
  }
  const usuario = await Usuario.findOne({ email: email.trim().toLowerCase() }).select("+passwordHash");
  const coincide = await bcrypt.compare(password, usuario?.passwordHash ?? HASH_SEÑUELO);
  if (!usuario || !coincide || !usuario.activo) throw errorHttp(401, CREDENCIALES_INVALIDAS);

  usuario.ultimoAcceso = new Date();
  await usuario.save();
  const { id, email: correo, nombre, rol, clienteCodigo } = usuarioPublico(usuario);
  return { token: firmarToken(usuario), usuario: { id, email: correo, nombre, rol, clienteCodigo } };
}

export async function obtenerUsuario(id) {
  validarId(id);
  const usuario = await Usuario.findById(id).lean();
  if (!usuario) throw errorHttp(404, "No existe el usuario");
  return usuarioPublico(usuario);
}

/** PATCH /auth/yo/password: exige la clave actual. */
export async function cambiarPassword(id, { actual, nueva } = {}) {
  validarPassword(nueva);
  const usuario = await Usuario.findById(id).select("+passwordHash");
  if (!usuario || !(await bcrypt.compare(String(actual ?? ""), usuario.passwordHash))) {
    throw errorHttp(400, "La contraseña actual no es correcta");
  }
  usuario.passwordHash = await bcrypt.hash(nueva, BCRYPT_COSTO);
  await usuario.save();
}

/** PATCH /auth/yo: cada quien puede cambiar su nombre, nunca su rol. */
export async function actualizarPerfil(id, { nombre } = {}) {
  if (typeof nombre !== "string" || nombre.trim().length < 2) {
    throw errorHttp(400, "El nombre debe tener al menos 2 caracteres");
  }
  const usuario = await Usuario.findByIdAndUpdate(id, { nombre: nombre.trim() }, { returnDocument: "after" }).lean();
  return usuarioPublico(usuario);
}

// ── CRUD (admin; empleado solo clientes) ─────────────────────────

export async function listarUsuarios({ rol } = {}) {
  if (rol && !ROLES.includes(rol)) throw errorHttp(400, `Rol inválido. Use uno de: ${ROLES.join(", ")}`);
  const filtro = rol ? { rol } : {};
  const usuarios = await Usuario.find(filtro).sort({ rol: 1, email: 1 }).lean();
  return { total: usuarios.length, usuarios: usuarios.map(usuarioPublico) };
}

export async function crearUsuario({ email, nombre, password, rol, clienteCodigo } = {}) {
  if (typeof email !== "string" || !EMAIL.test(email.trim())) throw errorHttp(400, "El email no es válido");
  if (typeof nombre !== "string" || nombre.trim().length < 2) {
    throw errorHttp(400, "El nombre debe tener al menos 2 caracteres");
  }
  if (!ROLES.includes(rol)) throw errorHttp(400, `Rol inválido. Use uno de: ${ROLES.join(", ")}`);
  validarPassword(password);

  // Un cliente necesita su ficha de Cliente (la comuna para Dijkstra).
  let codigo = null;
  if (rol === "cliente") {
    if (clienteCodigo === undefined || clienteCodigo === null || clienteCodigo === "") {
      throw errorHttp(400, "Un usuario cliente necesita clienteCodigo");
    }
    codigo = await validarClienteCodigo(clienteCodigo);
  }

  const correo = email.trim().toLowerCase();
  if (await Usuario.exists({ email: correo })) throw errorHttp(409, `Ya existe un usuario con el correo ${correo}`);

  const usuario = await Usuario.create({
    email: correo,
    nombre: nombre.trim(),
    rol,
    clienteCodigo: codigo,
    passwordHash: await bcrypt.hash(password, BCRYPT_COSTO),
  });
  return usuarioPublico(usuario);
}

/** PATCH /usuarios/:id (admin). Si trae password, se vuelve a hashear. */
export async function actualizarUsuario(id, cambios = {}, quien) {
  validarId(id);
  const usuario = await Usuario.findById(id);
  if (!usuario) throw errorHttp(404, "No existe el usuario");

  const { nombre, email, rol, clienteCodigo, activo, password } = cambios;
  const esElMismo = quien && String(usuario._id) === quien.id;

  if (nombre !== undefined) {
    if (typeof nombre !== "string" || nombre.trim().length < 2) throw errorHttp(400, "El nombre es muy corto");
    usuario.nombre = nombre.trim();
  }
  if (email !== undefined) {
    if (typeof email !== "string" || !EMAIL.test(email.trim())) throw errorHttp(400, "El email no es válido");
    const correo = email.trim().toLowerCase();
    if (correo !== usuario.email && (await Usuario.exists({ email: correo }))) {
      throw errorHttp(409, `Ya existe un usuario con el correo ${correo}`);
    }
    usuario.email = correo;
  }
  if (rol !== undefined) {
    if (!ROLES.includes(rol)) throw errorHttp(400, `Rol inválido. Use uno de: ${ROLES.join(", ")}`);
    // Evita que el único admin con sesión se quite a sí mismo el acceso.
    if (esElMismo && rol !== "admin") throw errorHttp(400, "No puedes quitarte tu propio rol de administrador");
    usuario.rol = rol;
  }
  if (clienteCodigo !== undefined) {
    usuario.clienteCodigo = clienteCodigo === null || clienteCodigo === "" ? null : await validarClienteCodigo(clienteCodigo);
  }
  if (usuario.rol === "cliente" && usuario.clienteCodigo === null) {
    throw errorHttp(400, "Un usuario cliente necesita clienteCodigo");
  }
  if (usuario.rol !== "cliente") usuario.clienteCodigo = null;
  if (activo !== undefined) {
    if (esElMismo && !activo) throw errorHttp(400, "No puedes desactivar tu propia cuenta");
    usuario.activo = Boolean(activo);
  }
  if (password !== undefined) {
    validarPassword(password);
    usuario.passwordHash = await bcrypt.hash(password, BCRYPT_COSTO);
  }

  await usuario.save();
  return usuarioPublico(usuario);
}

/** DELETE /usuarios/:id → no se borra: queda activo:false (conserva su historial). */
export function desactivarUsuario(id, quien) {
  return actualizarUsuario(id, { activo: false }, quien);
}
