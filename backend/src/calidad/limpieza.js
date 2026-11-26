// ── Calidad de datos: diagnóstico y limpieza ─────────────────────
// Dueño: Solorzano. Contrato: docs/CONTRATOS.md §5.
//
// Para cada módulo (clientes, categorías, productos, usuarios, transacciones, pedidos)
// se revisa cada registro con las reglas de calidad/reglas.js y se clasifica:
//   válido     → sin problemas
//   corregible → todos sus problemas tienen arreglo automático
//   rechazado  → al menos un problema necesita a una persona (teléfono de 5
//                dígitos, comuna inexistente, monto 0…)
//
// GET  /api/calidad          diagnóstico: "corregidos" = los que se PUEDEN corregir
// POST /api/calidad/limpiar  aplica los arreglos y responde el diagnóstico
//                            nuevo: "corregidos" = los que se corrigieron ahora
//
// Nota sobre transacciones: la limpieza solo normaliza cómo se escriben el
// correo y el método (para que los análisis agrupen bien). La firma HMAC se
// verificó al recibir la transacción y su resultado (estado) no cambia.

import * as reglas from "./reglas.js";
import Cliente from "../models/Cliente.js";
import Producto from "../models/Producto.js";
import Usuario from "../models/Usuario.js";
import Transaccion from "../models/Transaccion.js";
import Pedido from "../models/Pedido.js";
import Nodo from "../models/Nodo.js";
import Categoria from "../models/Categoria.js";
import { normalizarNombre } from "../operacion/catalogo.js";

const PRECIO_MAXIMO = 2_000_000;

/** Agrega el resultado de una regla al registro revisado. */
function anotar(revisado, campo, { valor, problema }) {
  if (!problema) return;
  revisado.problemas.push({ campo, tipo: problema.tipo, corregible: problema.corregible });
  if (problema.corregible) revisado.cambios[campo] = valor;
}

const nuevo = (doc) => ({ doc, problemas: [], cambios: {}, borrar: false });

// ── Definición de cada módulo ────────────────────────────────────
// cargar(): documentos + contexto · revisar(docs, ctx): registros revisados

const MODULOS = [
  {
    modulo: "clientes",
    modelo: Cliente,
    async cargar() {
      const [docs, comunas, conPedidos, conUsuario] = await Promise.all([
        Cliente.find().sort({ codigo: 1 }).lean(),
        Nodo.distinct("id"),
        Pedido.distinct("clienteCodigo"),
        Usuario.distinct("clienteCodigo"),
      ]);
      return { docs, ctx: { comunas: new Set(comunas), referenciados: new Set([...conPedidos, ...conUsuario]) } };
    },
    revisar(docs, { comunas, referenciados }) {
      const revisados = docs.map((doc) => {
        const r = nuevo(doc);
        anotar(r, "nombre", reglas.nombrePersona(doc.nombre));
        anotar(r, "telefono", reglas.telefono(doc.telefono));
        anotar(r, "comuna", reglas.comuna(doc.comuna, comunas));
        return r;
      });
      // Duplicado = mismo nombre y mismo teléfono, ya normalizados.
      const llave = (r) =>
        `${reglas.sinTildes(r.cambios.nombre ?? r.doc.nombre).trim()}|${String(r.doc.telefono).replace(/\D/g, "").slice(-10)}`;
      for (const i of reglas.duplicados(revisados, llave)) {
        const r = revisados[i];
        // Se puede borrar solo si nadie lo usa (pedidos o cuenta de usuario).
        const libre = !referenciados.has(r.doc.codigo);
        r.problemas.push({ campo: "registro", tipo: "duplicado", corregible: libre });
        r.borrar = libre;
      }
      return revisados;
    },
  },
  {
    // Categorías inconsistentes (el docente las nombra en el contexto):
    //   " analgésicos " / "cuidado   de la piel" → nombre normalizado (corregible)
    //   "ANTIALERGICOS" junto a "Antialérgicos"   → duplicada: se FUSIONA con la
    //       original (sus productos pasan a la original) y se borra (corregible)
    //   "" o "x"                                   → vacío: revisión manual
    // Se revisan en orden de creación: la primera de cada nombre es la original.
    modulo: "categorias",
    modelo: Categoria,
    async cargar() {
      return { docs: await Categoria.find().sort({ _id: 1 }).lean(), ctx: {} };
    },
    revisar(docs) {
      const revisados = docs.map((doc) => {
        const r = nuevo(doc);
        const limpio = normalizarNombre(doc.nombre);
        if (limpio.length < 3) anotar(r, "nombre", { valor: null, problema: { tipo: "vacio", corregible: false } });
        else if (limpio !== doc.nombre) anotar(r, "nombre", { valor: limpio, problema: { tipo: "no_normalizado", corregible: true } });
        return r;
      });
      // Duplicada = mismo nombre normalizado y sin tildes ("Antialérgicos" = "ANTIALERGICOS").
      const llave = (r) => reglas.sinTildes(normalizarNombre(r.doc.nombre));
      const original = new Map(); // llave → categoría que se conserva
      revisados.forEach((r, i) => {
        const k = llave(r);
        if (k.length < 3) return;
        if (!original.has(k)) original.set(k, r.doc);
        else revisados[i].fusionarCon = original.get(k);
      });
      for (const r of revisados) {
        if (!r.fusionarCon) continue;
        r.problemas.push({ campo: "nombre", tipo: "duplicado", corregible: true });
        delete r.cambios.nombre; // no se renombra: se fusiona y se borra
      }
      return revisados;
    },
    /** Arreglo de una categoría: fusionar la duplicada o normalizar su nombre. */
    async aplicar(r) {
      if (r.fusionarCon) {
        await Producto.updateMany(
          { categoriaId: r.doc._id },
          { categoriaId: r.fusionarCon._id, categoria: normalizarNombre(r.fusionarCon.nombre) }
        );
        await Categoria.deleteOne({ _id: r.doc._id });
      } else {
        await Categoria.updateOne({ _id: r.doc._id }, { $set: r.cambios });
      }
    },
  },
  {
    modulo: "productos",
    modelo: Producto,
    async cargar() {
      const [docs, categorias] = await Promise.all([
        Producto.find().sort({ codigo: 1 }).lean(),
        Categoria.find({}, { nombre: 1 }).lean(),
      ]);
      return { docs, ctx: { categorias: new Map(categorias.map((c) => [String(c._id), c.nombre])) } };
    },
    revisar(docs, { categorias }) {
      const revisados = docs.map((doc) => {
        const r = nuevo(doc);
        const limpio = String(doc.nombre ?? "").trim().replace(/\s+/g, " ");
        if (!limpio) anotar(r, "nombre", { valor: null, problema: { tipo: "vacio", corregible: false } });
        else if (limpio !== doc.nombre) anotar(r, "nombre", { valor: limpio, problema: { tipo: "no_normalizado", corregible: true } });
        anotar(r, "precio", reglas.rango(doc.precio, 1, PRECIO_MAXIMO));

        // La categoría debe existir y su texto debe ser el nombre de esa categoría.
        const nombreCategoria = doc.categoriaId ? categorias.get(String(doc.categoriaId)) : undefined;
        if (!nombreCategoria) {
          anotar(r, "categoriaId", { valor: null, problema: { tipo: "vacio", corregible: false } });
        } else if (doc.categoria !== nombreCategoria) {
          anotar(r, "categoria", { valor: nombreCategoria, problema: { tipo: "no_normalizado", corregible: true } });
        }
        return r;
      });
      for (const i of reglas.duplicados(revisados, (r) => reglas.sinTildes(r.cambios.nombre ?? r.doc.nombre))) {
        revisados[i].problemas.push({ campo: "nombre", tipo: "duplicado", corregible: false });
      }
      return revisados;
    },
  },
  {
    modulo: "usuarios",
    modelo: Usuario,
    async cargar() {
      return { docs: await Usuario.find().lean(), ctx: {} };
    },
    revisar(docs) {
      return docs.map((doc) => {
        const r = nuevo(doc);
        anotar(r, "email", reglas.email(doc.email));
        if (!String(doc.nombre ?? "").trim()) anotar(r, "nombre", { valor: null, problema: { tipo: "vacio", corregible: false } });
        if (doc.rol === "cliente" && !doc.clienteCodigo) {
          anotar(r, "clienteCodigo", { valor: null, problema: { tipo: "vacio", corregible: false } });
        }
        return r;
      });
    },
  },
  {
    modulo: "transacciones",
    modelo: Transaccion,
    async cargar() {
      return { docs: await Transaccion.find({}, { user: 1, value: 1, date: 1, ip: 1, paymentMethod: 1, idTxn: 1 }).sort({ idTxn: 1 }).lean(), ctx: {} };
    },
    revisar(docs) {
      const revisados = docs.map((doc) => {
        const r = nuevo(doc);
        anotar(r, "user", reglas.email(doc.user));
        anotar(r, "paymentMethod", reglas.metodoPago(doc.paymentMethod));
        anotar(r, "value", reglas.rango(doc.value, 1, reglas.VALOR_MAXIMO_TXN));
        anotar(r, "ip", reglas.ip(doc.ip));
        return r;
      });
      // Mismo usuario, mismo valor y mismo instante: registro repetido. No se
      // borra (es evidencia para auditoría): queda para revisión manual.
      const llave = (r) => `${(r.cambios.user ?? r.doc.user).trim().toLowerCase()}|${r.doc.value}|${new Date(r.doc.date).getTime()}`;
      for (const i of reglas.duplicados(revisados, llave)) {
        revisados[i].problemas.push({ campo: "registro", tipo: "duplicado", corregible: false });
      }
      return revisados;
    },
  },
  {
    modulo: "pedidos",
    modelo: Pedido,
    async cargar() {
      const [docs, comunas] = await Promise.all([
        Pedido.find({}, { codigo: 1, items: 1, total: 1, comunaDestino: 1 }).lean(),
        Nodo.distinct("id"),
      ]);
      return { docs, ctx: { comunas: new Set(comunas) } };
    },
    revisar(docs, { comunas }) {
      return docs.map((doc) => {
        const r = nuevo(doc);
        if (!doc.items?.length) {
          anotar(r, "items", { valor: null, problema: { tipo: "vacio", corregible: false } });
        } else {
          // El total guardado debe ser la suma de cantidad × precio de los ítems.
          const suma = doc.items.reduce((s, it) => s + it.cantidad * it.precioUnitario, 0);
          if (suma !== doc.total) anotar(r, "total", { valor: suma, problema: { tipo: "fuera_de_rango", corregible: true } });
        }
        anotar(r, "comunaDestino", reglas.comuna(doc.comunaDestino, comunas));
        return r;
      });
    },
  },
];

/** Resumen de un módulo en el formato del contrato. */
function resumir(modulo, revisados, corregidosAhora = null) {
  const problemas = new Map(); // "campo|tipo" → cantidad
  let validos = 0;
  let corregibles = 0;
  let rechazados = 0;
  for (const r of revisados) {
    if (r.problemas.length === 0) validos++;
    else if (r.problemas.every((p) => p.corregible)) corregibles++;
    else rechazados++;
    for (const p of r.problemas) {
      const k = `${p.campo}|${p.tipo}`;
      problemas.set(k, (problemas.get(k) ?? 0) + 1);
    }
  }
  return {
    modulo,
    total: revisados.length,
    validos,
    corregidos: corregidosAhora ?? corregibles,
    rechazados,
    problemas: [...problemas].map(([k, cantidad]) => {
      const [campo, tipo] = k.split("|");
      return { campo, tipo, cantidad };
    }),
    // Ejemplos para mostrar en pantalla (máximo 5 por módulo).
    ejemplos: revisados
      .filter((r) => r.problemas.length)
      .slice(0, 5)
      .map((r) => ({
        id: r.doc.codigo ?? r.doc.idTxn ?? r.doc.email ?? (r.doc.nombre !== undefined ? `"${r.doc.nombre}"` : String(r.doc._id)),
        problemas: r.problemas.map((p) => `${p.campo}: ${p.tipo}${p.corregible ? "" : " (revisión manual)"}`),
        cambios: r.cambios,
      })),
  };
}

/** Definición de un módulo por nombre (las pruebas usan su revisar() sin Mongo). */
export const definicionModulo = (nombre) => MODULOS.find((m) => m.modulo === nombre);

let ultimaLimpieza = null;

/** GET /api/calidad: diagnóstico de todos los módulos. */
export async function diagnosticar() {
  const reportes = [];
  for (const def of MODULOS) {
    const { docs, ctx } = await def.cargar();
    reportes.push(resumir(def.modulo, def.revisar(docs, ctx)));
  }
  return reportes;
}

/**
 * POST /api/calidad/limpiar: aplica en cada registro corregible TODOS sus
 * arreglos ($set de los campos o borrado del duplicado) y vuelve a diagnosticar.
 * Los registros rechazados no se tocan: necesitan revisión manual.
 */
export async function limpiar() {
  const reportes = [];
  for (const def of MODULOS) {
    const { docs, ctx } = await def.cargar();
    const revisados = def.revisar(docs, ctx);
    let corregidos = 0;
    for (const r of revisados) {
      if (r.problemas.length === 0 || !r.problemas.every((p) => p.corregible)) continue;
      if (def.aplicar) await def.aplicar(r); // módulo con arreglo propio (categorías: fusionar)
      else if (r.borrar) await def.modelo.deleteOne({ _id: r.doc._id });
      else await def.modelo.updateOne({ _id: r.doc._id }, { $set: r.cambios });
      corregidos++;
    }
    const despues = await def.cargar();
    reportes.push(resumir(def.modulo, def.revisar(despues.docs, despues.ctx), corregidos));
  }
  ultimaLimpieza = { fecha: new Date().toISOString(), corregidos: reportes.reduce((s, r) => s + r.corregidos, 0) };
  return reportes;
}

export const ultimaLimpiezaRealizada = () => ultimaLimpieza;
