// Pruebas de la parte operativa (Gómez), sin base de datos:
// JWT, autorización por rol, hash encadenado, totales de factura e inventario.

import { test } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { firmarToken, verificarToken } from "../src/operacion/tokens.js";
import { autorizar } from "../src/middlewares/autorizar.js";
import { encadenar, verificarCadena, HASH_INICIAL } from "../src/integridad/cadena.js";
import { calcularTotales } from "../src/operacion/facturas.js";
import { agruparItems } from "../src/operacion/inventario.js";
import { normalizarNombre } from "../src/operacion/catalogo.js";

const USUARIO = { _id: "65a000000000000000000001", email: "ana@correo.com", rol: "empleado" };

// ── JWT ──────────────────────────────────────────────────────────

test("token válido: devuelve sub, email y rol", () => {
  const payload = verificarToken(firmarToken(USUARIO, "llave"), "llave");
  assert.equal(payload.sub, USUARIO._id);
  assert.equal(payload.email, USUARIO.email);
  assert.equal(payload.rol, "empleado");
});

test("token con otra llave, alterado o vencido: null", () => {
  const token = firmarToken(USUARIO, "llave");
  assert.equal(verificarToken(token, "otra"), null);

  // Cambiar el rol en el payload sin volver a firmar rompe la firma.
  const [cabecera, , firma] = token.split(".");
  const falso = Buffer.from(JSON.stringify({ sub: USUARIO._id, rol: "admin" })).toString("base64url");
  assert.equal(verificarToken(`${cabecera}.${falso}.${firma}`, "llave"), null);

  const vencido = jwt.sign({ sub: USUARIO._id, exp: Math.floor(Date.now() / 1000) - 10 }, "llave");
  assert.equal(verificarToken(vencido, "llave"), null);
});

test('token con "alg: none" no se acepta', () => {
  const sinFirma = jwt.sign({ sub: USUARIO._id, rol: "admin" }, null, { algorithm: "none" });
  assert.equal(verificarToken(sinFirma, "llave"), null);
});

// ── Autorización ─────────────────────────────────────────────────

/** Ejecuta el middleware y devuelve el status del error, o "next". */
function probar(middleware, usuario) {
  try {
    let resultado;
    middleware({ usuario }, {}, () => (resultado = "next"));
    return resultado;
  } catch (error) {
    return error.status;
  }
}

test("autorizar deja pasar los roles permitidos y responde 403 a los demás", () => {
  const personal = autorizar("admin", "empleado");
  assert.equal(probar(personal, { rol: "admin" }), "next");
  assert.equal(probar(personal, { rol: "empleado" }), "next");
  assert.equal(probar(personal, { rol: "cliente" }), 403);
  assert.equal(probar(personal, undefined), 401);
});

test("autorizar con un rol mal escrito falla al arrancar", () => {
  assert.throws(() => autorizar("admn"), /Rol desconocido/);
});

// ── Hash encadenado ──────────────────────────────────────────────

function cadenaDeFacturas(n) {
  const lista = [];
  let anterior = HASH_INICIAL;
  for (let i = 1; i <= n; i++) {
    const f = encadenar(
      "facturas",
      {
        numero: i, pedidoCodigo: 1000 + i, usuarioEmail: "a@a.co", empleadoId: USUARIO._id,
        ...calcularTotales(10000 * i, 0), fecha: new Date(2026, 0, i),
      },
      anterior
    );
    anterior = f.hash;
    lista.push(f);
  }
  return lista;
}

test("una cadena recién creada es válida y el primer eslabón apunta a 000…0", () => {
  const cadena = cadenaDeFacturas(5);
  assert.equal(cadena[0].hashAnterior, "0".repeat(64));
  assert.equal(cadena[1].hashAnterior, cadena[0].hash);
  assert.deepEqual(verificarCadena("facturas", cadena), { coleccion: "facturas", total: 5, valida: true, primerRoto: null });
});

test("alterar el total de una factura rompe la cadena justo en ella", () => {
  const cadena = cadenaDeFacturas(5);
  cadena[2].total += 1000;
  const r = verificarCadena("facturas", cadena);
  assert.equal(r.valida, false);
  assert.equal(r.primerRoto.numero, 3);
  assert.equal(r.primerRoto.motivo, "hash");
});

test("borrar una factura se detecta en la siguiente (hashAnterior)", () => {
  const cadena = cadenaDeFacturas(5);
  cadena.splice(1, 1);
  const r = verificarCadena("facturas", cadena);
  assert.equal(r.primerRoto.numero, 3);
  assert.equal(r.primerRoto.motivo, "hashAnterior");
});

test("anular (campos no firmados) no rompe la cadena", () => {
  const cadena = cadenaDeFacturas(3);
  Object.assign(cadena[1], { anulada: true, motivoAnulacion: "Error", anuladaPor: USUARIO._id });
  assert.equal(verificarCadena("facturas", cadena).valida, true);
});

// ── Factura e inventario ─────────────────────────────────────────

test("IVA del 19 % sobre (subtotal − descuento)", () => {
  assert.deepEqual(calcularTotales(100000, 10000, 0.19), { subtotal: 100000, descuento: 10000, iva: 17100, total: 107100 });
  assert.deepEqual(calcularTotales(3500, 0, 0.19), { subtotal: 3500, descuento: 0, iva: 665, total: 4165 });
});

test("agruparItems suma las filas repetidas de un mismo producto", () => {
  assert.deepEqual(
    agruparItems([
      { productoCodigo: 1, cantidad: 2 },
      { productoCodigo: 3, cantidad: 1 },
      { productoCodigo: 1, cantidad: 4 },
    ]),
    [
      { productoCodigo: 1, cantidad: 6 },
      { productoCodigo: 3, cantidad: 1 },
    ]
  );
});

test("normalizarNombre de categorías", () => {
  assert.equal(normalizarNombre("  cuidado   PERSONAL "), "Cuidado personal");
});
