// Pruebas de integridad del proyecto final: cadena de PEDIDOS y huella
// SHA-256 de los comprobantes de pago. Sin Mongo ni archivos reales.

import { test } from "node:test";
import assert from "node:assert/strict";
import { encadenar, verificarCadena, HASH_INICIAL } from "../src/integridad/cadena.js";
import { sha256, verificarComprobantes } from "../src/integridad/comprobantes.js";

function cadenaDePedidos(n) {
  const pedidos = [];
  let anterior = HASH_INICIAL;
  for (let i = 0; i < n; i++) {
    const p = encadenar(
      "pedidos",
      {
        codigo: 1001 + i,
        clienteCodigo: 7,
        comunaDestino: "laureles",
        items: [{ productoCodigo: 1, nombre: "Acetaminofén 500 mg", cantidad: 2, precioUnitario: 3500 }],
        total: 7000,
        estado: "pendiente",
        canal: "web",
        fechaCreacion: new Date(2026, 10, 1, 10, i),
        empleadoId: null,
        creadoPor: null,
      },
      anterior
    );
    anterior = p.hash;
    pedidos.push(p);
  }
  return pedidos;
}

test("pedidos: una cadena recién creada es válida", () => {
  const cadena = cadenaDePedidos(4);
  assert.equal(cadena[0].hashAnterior, HASH_INICIAL);
  assert.equal(cadena[2].hashAnterior, cadena[1].hash);
  assert.equal(verificarCadena("pedidos", cadena).valida, true);
});

test("pedidos: alterar la cantidad de un ítem rompe la cadena en ese pedido", () => {
  const cadena = cadenaDePedidos(4);
  cadena[2].items[0].cantidad = 20; // alguien infla el pedido en la base
  const r = verificarCadena("pedidos", cadena);
  assert.equal(r.valida, false);
  assert.equal(r.primerRoto.numero, 1003); // en pedidos se identifica por código
  assert.equal(r.primerRoto.motivo, "hash");
});

test("pedidos: borrar un pedido rompe el enlace del siguiente", () => {
  const cadena = cadenaDePedidos(4);
  cadena.splice(1, 1);
  const r = verificarCadena("pedidos", cadena);
  assert.equal(r.primerRoto.numero, 1003);
  assert.equal(r.primerRoto.motivo, "hashAnterior");
});

test("pedidos: cambiar el estado, el total o la comuna NO rompe la cadena (no se firman)", () => {
  const cadena = cadenaDePedidos(3);
  cadena[0].estado = "entregado"; // despacho
  cadena[1].total = 7000.0; // limpieza de Calidad: total = Σ ítems
  cadena[2].comunaDestino = "laureles"; // comuna normalizada
  assert.equal(verificarCadena("pedidos", cadena).valida, true);
});

test("pedidos: los ítems leídos de Mongo (objetos planos) dan el mismo hash", () => {
  const [p] = cadenaDePedidos(1);
  const desdeMongo = JSON.parse(JSON.stringify(p)); // fechas como texto, como un documento .lean() serializado
  desdeMongo.fechaCreacion = new Date(desdeMongo.fechaCreacion);
  assert.equal(verificarCadena("pedidos", [desdeMongo]).valida, true);
});

test("pagos: cambiar la huella del comprobante en la base rompe la cadena", () => {
  const pago = encadenar(
    "pagos",
    {
      numero: 1, facturaNumero: 1, metodo: "Nequi", valor: 4165, comprobante: "a.pdf",
      comprobanteSha256: sha256("archivo original"), fecha: new Date(2026, 10, 25), idTxn: 517,
    },
    HASH_INICIAL
  );
  assert.equal(verificarCadena("pagos", [pago]).valida, true);
  pago.comprobanteSha256 = sha256("otro archivo");
  assert.equal(verificarCadena("pagos", [pago]).valida, false);
});

test("sha256: huella conocida y sensible a un solo byte", () => {
  assert.equal(sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.notEqual(sha256("comprobante 1"), sha256("comprobante 2"));
});

test("comprobantes: detecta alterados, faltantes y reutilizados", async () => {
  const disco = { "a.pdf": "A", "b.pdf": "B-editado", "d.pdf": "D", "e.pdf": "D" };
  const leerHuella = async (nombre) => (nombre in disco ? sha256(disco[nombre]) : null);
  const pagos = [
    { numero: 1, comprobante: "a.pdf", comprobanteSha256: sha256("A") }, // bien
    { numero: 2, comprobante: "b.pdf", comprobanteSha256: sha256("B") }, // alterado en el disco
    { numero: 3, comprobante: "c.pdf", comprobanteSha256: sha256("C") }, // borrado
    { numero: 4, comprobante: "d.pdf", comprobanteSha256: sha256("D") }, // mismo archivo
    { numero: 5, comprobante: "e.pdf", comprobanteSha256: sha256("D") }, // que el pago 4
    { numero: 6, comprobante: "", comprobanteSha256: "" }, // sin comprobante
  ];
  const r = await verificarComprobantes(pagos, leerHuella);
  assert.equal(r.conComprobante, 5);
  assert.deepEqual(r.alterados.map((a) => a.numero), [2]);
  assert.deepEqual(r.faltantes, [3]);
  assert.deepEqual(r.reutilizados.map((x) => x.pagos), [[4, 5]]);
  assert.equal(r.validos, 3);
  assert.equal(r.valido, false);
});

test("comprobantes: todo en orden → válido", async () => {
  const pagos = [{ numero: 1, comprobante: "a.pdf", comprobanteSha256: sha256("A") }];
  const r = await verificarComprobantes(pagos, async () => sha256("A"));
  assert.equal(r.valido, true);
  assert.equal(r.validos, 1);
});
