// ── Catálogo: categorías y productos con stock ───────────────────
// Dueño: Gómez. Admin: CRUD completo. Empleado: ajustar stock. Cliente: ver.

import { useCallback, useEffect, useMemo, useState } from "react";
import { obtenerProductos } from "../../api/cliente.js";
import {
  obtenerCategorias,
  crearCategoria,
  actualizarCategoria,
  eliminarCategoria,
  crearProducto,
  actualizarProducto,
  ajustarStock,
  eliminarProducto,
} from "../../api/operacion.js";
import { useAuth } from "../../auth/AuthContext.jsx";
import { pesos, entero } from "../../utils/formato.js";

export default function Catalogo() {
  const { tieneRol } = useAuth();
  const esAdmin = tieneRol("admin");
  const esPersonal = tieneRol("admin", "empleado");
  const [categorias, setCategorias] = useState([]);
  const [productos, setProductos] = useState(null);
  const [filtro, setFiltro] = useState("");
  const [aviso, setAviso] = useState(null);

  const cargar = useCallback(() => {
    Promise.all([obtenerCategorias(), obtenerProductos()])
      .then(([c, p]) => {
        setCategorias(c);
        setProductos(p);
      })
      .catch((e) => setAviso({ tipo: "error", texto: e.message }));
  }, []);
  useEffect(cargar, [cargar]);

  async function ejecutar(accion, exito) {
    setAviso(null);
    try {
      await accion();
      setAviso({ tipo: "exito", texto: exito });
      cargar();
    } catch (e) {
      setAviso({ tipo: "error", texto: e.message });
    }
  }

  const visibles = useMemo(
    () => (productos ?? []).filter((p) => !filtro || String(p.categoriaId) === filtro),
    [productos, filtro]
  );
  const bajos = (productos ?? []).filter((p) => p.bajoStock).length;

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Catálogo</h1>
          <p className="texto-suave">
            {esAdmin
              ? "Categorías, productos, precios e inventario."
              : esPersonal
                ? "Consulta el catálogo y ajusta el stock cuando llegue o salga mercancía."
                : "Productos disponibles en la farmacia."}
          </p>
        </div>
      </header>

      {aviso && <div className={`aviso aviso-${aviso.tipo}`}>{aviso.texto}</div>}
      {esPersonal && bajos > 0 && (
        <div className="aviso aviso-info">⚠️ {bajos} productos están en su stock mínimo o por debajo.</div>
      )}

      <div className="pedidos-grid">
        <div>
          <Categorias categorias={categorias} esAdmin={esAdmin} ejecutar={ejecutar} />
          {esAdmin && <FormularioProducto categorias={categorias.filter((c) => c.activa)} ejecutar={ejecutar} />}
        </div>

        <div className="panel">
          <div className="panel-cabecera">
            <h2>Productos</h2>
            <select className="campo campo-pequeno" value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por categoría">
              <option value="">Todas las categorías</option>
              {categorias.map((c) => (
                <option key={c._id} value={c._id}>{c.nombre}</option>
              ))}
            </select>
          </div>
          {!productos && <p className="cargando">Cargando…</p>}
          {productos && (
            <div className="tabla-contenedor">
              <table className="tabla">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Producto</th>
                    <th className="derecha">Precio</th>
                    <th className="derecha">Stock</th>
                    {esPersonal && <th>Acciones</th>}
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((p) => (
                    <FilaProducto key={p.codigo} producto={p} esAdmin={esAdmin} esPersonal={esPersonal} ejecutar={ejecutar} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function FilaProducto({ producto: p, esAdmin, esPersonal, ejecutar }) {
  const [ajuste, setAjuste] = useState("");
  return (
    <tr>
      <td><strong>#{p.codigo}</strong></td>
      <td>
        {p.nombre}
        <div className="texto-suave">{p.categoria}</div>
      </td>
      <td className="derecha">{pesos(p.precio)}</td>
      <td className="derecha">
        <span className={p.bajoStock ? "insignia insignia-cancelado" : ""}>{entero(p.stock)}</span>
        {esPersonal && <div className="texto-suave">mín. {p.stockMinimo}</div>}
      </td>
      {esPersonal && (
        <td>
          <div className="filtros-linea">
            <input
              className="campo campo-pequeno campo-cantidad"
              type="number"
              placeholder="±"
              value={ajuste}
              onChange={(e) => setAjuste(e.target.value)}
              aria-label={`Ajuste de stock de ${p.nombre}`}
            />
            <button
              type="button"
              className="boton boton-pequeno boton-secundario"
              disabled={!Number(ajuste)}
              onClick={() => {
                ejecutar(() => ajustarStock(p.codigo, Number(ajuste)), `Stock de "${p.nombre}" ajustado en ${ajuste}`);
                setAjuste("");
              }}
            >
              Ajustar
            </button>
            {esAdmin && (
              <>
                <button
                  type="button"
                  className="boton boton-pequeno boton-secundario"
                  onClick={() => {
                    const precio = prompt(`Nuevo precio de "${p.nombre}"`, p.precio);
                    if (precio) ejecutar(() => actualizarProducto(p.codigo, { precio: Number(precio) }), "Precio actualizado");
                  }}
                >
                  Precio
                </button>
                <button
                  type="button"
                  className="boton boton-pequeno boton-peligro"
                  onClick={() =>
                    confirm(`¿Eliminar "${p.nombre}"? Los pedidos anteriores conservan su copia.`) &&
                    ejecutar(() => eliminarProducto(p.codigo), `"${p.nombre}" eliminado`)
                  }
                >
                  Eliminar
                </button>
              </>
            )}
          </div>
        </td>
      )}
    </tr>
  );
}

function Categorias({ categorias, esAdmin, ejecutar }) {
  const [nombre, setNombre] = useState("");
  return (
    <div className="panel">
      <div className="panel-cabecera">
        <h2>Categorías</h2>
        <span className="texto-suave">{categorias.length}</span>
      </div>
      {esAdmin && (
        <form
          className="fila-formulario"
          onSubmit={(e) => {
            e.preventDefault();
            ejecutar(() => crearCategoria({ nombre }), "Categoría creada");
            setNombre("");
          }}
        >
          <input className="campo" placeholder="Nueva categoría" value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={3} />
          <button className="boton boton-primario">Agregar</button>
        </form>
      )}
      <ul className="lista-simple">
        {categorias.map((c) => (
          <li key={c._id} className={c.activa ? "" : "fila-atenuada"}>
            <span>
              {c.nombre} <span className="texto-suave">· {c.productos} productos</span>
            </span>
            {esAdmin && (
              <span className="filtros-linea">
                <button
                  type="button"
                  className="boton boton-pequeno boton-secundario"
                  onClick={() => {
                    const nuevo = prompt("Nuevo nombre", c.nombre);
                    if (nuevo) ejecutar(() => actualizarCategoria(c._id, { nombre: nuevo }), "Categoría renombrada");
                  }}
                >
                  Renombrar
                </button>
                <button
                  type="button"
                  className="boton boton-pequeno boton-secundario"
                  onClick={() => ejecutar(() => actualizarCategoria(c._id, { activa: !c.activa }), c.activa ? "Desactivada" : "Activada")}
                >
                  {c.activa ? "Desactivar" : "Activar"}
                </button>
                {c.productos === 0 && (
                  <button
                    type="button"
                    className="boton boton-pequeno boton-peligro"
                    onClick={() => ejecutar(() => eliminarCategoria(c._id), "Categoría eliminada")}
                  >
                    ✕
                  </button>
                )}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FormularioProducto({ categorias, ejecutar }) {
  const vacio = { nombre: "", categoriaId: "", precio: "", stock: "", stockMinimo: "5" };
  const [form, setForm] = useState(vacio);
  const cambiar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  return (
    <form
      className="panel formulario"
      onSubmit={(e) => {
        e.preventDefault();
        ejecutar(
          () =>
            crearProducto({
              nombre: form.nombre,
              categoriaId: form.categoriaId,
              precio: Number(form.precio),
              stock: Number(form.stock || 0),
              stockMinimo: Number(form.stockMinimo || 0),
            }),
          `Producto "${form.nombre}" creado`
        );
        setForm(vacio);
      }}
    >
      <div className="panel-cabecera">
        <h2>Nuevo producto</h2>
      </div>
      <label className="etiqueta-campo">
        Nombre
        <input className="campo" value={form.nombre} onChange={cambiar("nombre")} required minLength={3} />
      </label>
      <label className="etiqueta-campo">
        Categoría
        <select className="campo" value={form.categoriaId} onChange={cambiar("categoriaId")} required>
          <option value="">Selecciona…</option>
          {categorias.map((c) => (
            <option key={c._id} value={c._id}>{c.nombre}</option>
          ))}
        </select>
      </label>
      <div className="fila-item">
        <label className="etiqueta-campo">
          Precio (COP)
          <input className="campo" type="number" min="1" value={form.precio} onChange={cambiar("precio")} required />
        </label>
        <label className="etiqueta-campo">
          Stock
          <input className="campo" type="number" min="0" value={form.stock} onChange={cambiar("stock")} />
        </label>
        <label className="etiqueta-campo">
          Mínimo
          <input className="campo" type="number" min="0" value={form.stockMinimo} onChange={cambiar("stockMinimo")} />
        </label>
      </div>
      <div className="formulario-pie">
        <span />
        <button className="boton boton-primario">Crear producto</button>
      </div>
    </form>
  );
}
