// ── Parámetros generales del sistema ─────────────────────────────
// Carga las variables de entorno del archivo backend/.env y centraliza
// los valores por defecto que usan el seed, los modelos y los servicios.

import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

// Se resuelve la ruta del .env relativa a este archivo, así funciona
// sin importar desde qué carpeta se ejecute el comando.
const carpetaActual = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(carpetaActual, "../../.env"), quiet: true });

export const PORT = Number(process.env.PORT) || 3000;
export const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/farmaciadoblea";

// Valores iniciales del documento Config (se pueden cambiar con PUT /api/config).
export const CONFIG_POR_DEFECTO = {
  rendimientoKmL: 35, // km que recorre la moto con 1 litro de gasolina
  precioLitroCOP: 4300, // precio de ejemplo del litro, ajustable
  sede: "candelaria", // comuna donde está la farmacia (origen de Dijkstra)
};

// Los pedidos se numeran secuencialmente desde este valor.
export const CODIGO_INICIAL_PEDIDO = 1001;

// ── Detección de fraude en transacciones ─────────────────────────
// Llave secreta del HMAC-SHA256 que firma cada transacción (la misma que usa
// el generador del docente).
export const HASH_SECRET = process.env.HASH_SECRET || "mi_llave_privada_123";
// Tamaño de la ventana deslizante (segundos) y cantidad de transacciones
// del mismo usuario dentro de ella a partir de la cual se sospecha fraude.
export const VENTANA_SEGUNDOS = Number(process.env.VENTANA_SEGUNDOS) || 3;
export const LIMITE_VENTANA = Number(process.env.LIMITE_VENTANA) || 3;
// Máximo de TRANSACCIONES (no segundos) de un mismo usuario en cada franja
// del día. Superarlo genera LIMITE_HORARIO.
export const LIMITES_HORARIO = {
  manana: Number(process.env.LIMITE_MANANA) || 10,
  tarde: Number(process.env.LIMITE_TARDE) || 6,
  noche: Number(process.env.LIMITE_NOCHE) || 3,
};

// ── Autenticación (proyecto final, ver docs/CONTRATOS.md §2) ──────
// El valor por defecto solo sirve para desarrollo: en el .env debe ir uno propio.
export const JWT_SECRET = process.env.JWT_SECRET || "cambia_esta_llave_jwt";
export const JWT_EXPIRA = process.env.JWT_EXPIRA || "8h";
export const BCRYPT_COSTO = 10; // rondas de bcryptjs (2^10 iteraciones)
export const ROLES = ["admin", "empleado", "cliente"];

// ── Facturación ──────────────────────────────────────────────────
export const IVA = Number(process.env.IVA ?? 0.19);
// tienda = venta presencial en el mostrador; app = aplicación móvil del cliente.
export const CANALES = ["tienda", "web", "app", "telefono", "domicilio"];

// ── Microservicio de IA (Python + Keras, carpeta ml/) ─────────────
export const ML_URL = process.env.ML_URL || "http://127.0.0.1:8000";
export const ML_TIMEOUT_MS = Number(process.env.ML_TIMEOUT_MS) || 2000;
