// Pruebas de la limpieza de CATEGORÍAS y de la coherencia producto ↔ categoría
// (módulo de Calidad, proyecto final). Solo se usa revisar(): sin Mongo.

import { test } from "node:test";
import assert from "node:assert/strict";
import { definicionModulo } from "../src/calidad/limpieza.js";

const categorias = definicionModulo("categorias");
const productos = definicionModulo("productos");

// Mismo orden en que se crearon (la primera de cada nombre es la original).
const docs = [
  { _id: "c1", nombre: "Antialérgicos" },
  { _id: "c2", nombre: "Primeros auxilios" },
  { _id: "c3", nombre: "  vitaminas y   SUPLEMENTOS " },
  { _id: "c4", nombre: "ANTIALERGICOS" },
  { _id: "c5", nombre: "primeros auxilios " },
  { _id: "c6", nombre: "x" },
];

test("categorías: una bien escrita no tiene problemas", () => {
  const [r] = categorias.revisar([docs[0]]);
  assert.deepEqual(r.problemas, []);
});

test("categorías: nombre mal escrito → se normaliza (corregible)", () => {
  const r = categorias.revisar(docs)[2];
  assert.equal(r.cambios.nombre, "Vitaminas y suplementos");
  assert.deepEqual(r.problemas, [{ campo: "nombre", tipo: "no_normalizado", corregible: true }]);
});

test("categorías: duplicada sin tilde o con espacios → se fusiona con la original", () => {
  const revisadas = categorias.revisar(docs);
  assert.equal(revisadas[3].fusionarCon._id, "c1"); // ANTIALERGICOS → Antialérgicos
  assert.equal(revisadas[4].fusionarCon._id, "c2"); // "primeros auxilios " → Primeros auxilios
  assert.ok(revisadas[3].problemas.some((p) => p.tipo === "duplicado" && p.corregible));
  // No se renombra: se fusiona y se borra (renombrarla chocaría con la original).
  assert.equal(revisadas[3].cambios.nombre, undefined);
  // Las originales no se marcan.
  assert.equal(revisadas[0].fusionarCon, undefined);
});

test("categorías: sin nombre útil → revisión manual", () => {
  const r = categorias.revisar(docs)[5];
  assert.deepEqual(r.problemas, [{ campo: "nombre", tipo: "vacio", corregible: false }]);
});

test("productos: el texto de la categoría debe ser el nombre de su categoría", () => {
  const ctx = { categorias: new Map([["c1", "Antialérgicos"]]) };
  const [bien, malTexto, sinCategoria] = productos.revisar(
    [
      { codigo: 1, nombre: "Loratadina 10 mg", precio: 6000, categoriaId: "c1", categoria: "Antialérgicos" },
      { codigo: 2, nombre: "Cetirizina 10 mg", precio: 7000, categoriaId: "c1", categoria: "ANTIALERGICOS" },
      { codigo: 3, nombre: "Gasas", precio: 3000, categoriaId: "c9", categoria: "Primeros auxilios" },
    ],
    ctx
  );
  assert.deepEqual(bien.problemas, []);
  assert.equal(malTexto.cambios.categoria, "Antialérgicos");
  assert.ok(malTexto.problemas.every((p) => p.corregible));
  assert.deepEqual(sinCategoria.problemas, [{ campo: "categoriaId", tipo: "vacio", corregible: false }]);
});
