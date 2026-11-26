// ── Pedidos: búsqueda lineal vs binaria, crear pedido y listado ──

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  buscarPedido,
  crearPedido,
  obtenerPedidos,
  obtenerClientes,
  obtenerProductos,
  obtenerGrafo,
} from "../api/cliente.js";
import { cancelarPedidoPendiente } from "../api/operacion.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { pesos, fechaHora, fechaCorta, entero } from "../utils/formato.js";
import BannerActividad from "../components/BannerActividad.jsx";

// Canales que puede elegir el cliente: la web o la app móvil (aquí se simula).
const CANALES_CLIENTE = [
  { valor: "web", texto: "Web" },
  { valor: "app", texto: "App móvil" },
];

// Canales que puede elegir el personal.
const CANALES = [
  { valor: "domicilio", texto: "Domicilio (entra a la cola)" },
  { valor: "telefono", texto: "Teléfono (entra a la cola)" },
  { valor: "tienda", texto: "Tienda / presencial (se entrega en el mostrador)" },
];

const ESTADOS = [
  { valor: "", texto: "Todos" },
  { valor: "pendiente", texto: "Pendientes" },
  { valor: "entregado", texto: "Entregados" },
  { valor: "cancelado", texto: "Cancelados" },
];

// Requisitos de la Actividad 2 que se cumplen en esta página.
const REQUISITOS = [
  "Búsqueda lineal O(n) vs binaria O(log n)",
  "Conteo de operaciones",
  "Creación de pedidos con código secuencial",
];

export default function Pedidos() {
  const { tieneRol } = useAuth();
  const esPersonal = tieneRol("admin", "empleado");
  const [clientes, setClientes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [comunas, setComunas] = useState({}); // id → nombre
  const [error, setError] = useState(null);
  const [recarga, setRecarga] = useState(0); // al crear un pedido se refresca la lista

  // El cliente no puede ver la lista de clientes ni el grafo: solo el catálogo.
  useEffect(() => {
    const vacio = Promise.resolve(null);
    Promise.all([esPersonal ? obtenerClientes() : vacio, obtenerProductos(), esPersonal ? obtenerGrafo() : vacio])
      .then(([c, p, g]) => {
        setClientes(c ?? []);
        setProductos(p);
        if (g) setComunas(Object.fromEntries(g.nodos.map((n) => [n.id, n.nombre])));
      })
      .catch((e) => setError(e.message));
  }, [esPersonal]);

  const nombreCliente = useMemo(
    () => Object.fromEntries(clientes.map((c) => [c.codigo, c.nombre])),
    [clientes]
  );

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>{esPersonal ? "Pedidos" : "Mis pedidos"}</h1>
          <p className="texto-suave">
            {esPersonal
              ? "Buscar por código, registrar un pedido nuevo y consultar el historial."
              : "Haz un pedido a domicilio y sigue su estado."}
          </p>
        </div>
      </header>

      {esPersonal && <BannerActividad actividad={2} requisitos={REQUISITOS} />}

      {error && <div className="aviso aviso-error">{error}</div>}

      {esPersonal && <Buscador comunas={comunas} nombreCliente={nombreCliente} />}

      <div className="pedidos-grid">
        <FormularioPedido
          esPersonal={esPersonal}
          clientes={clientes}
          productos={productos}
          comunas={comunas}
          alCrear={() => setRecarga((r) => r + 1)}
        />
        <ListaPedidos
          esPersonal={esPersonal}
          recarga={recarga}
          alCambiar={() => setRecarga((r) => r + 1)}
          comunas={comunas}
          nombreCliente={nombreCliente}
        />
      </div>
    </section>
  );
}

// ── Búsqueda: ejecuta las dos versiones y compara las operaciones ──
function Buscador({ comunas, nombreCliente }) {
  const [codigo, setCodigo] = useState("");
  const [resultados, setResultados] = useState(null);
  const [error, setError] = useState(null);
  const [buscando, setBuscando] = useState(false);

  async function buscar(evento) {
    evento.preventDefault();
    if (!codigo) return;
    setBuscando(true);
    setError(null);
    try {
      const [lineal, binaria] = await Promise.all([
        buscarPedido(codigo, "lineal"),
        buscarPedido(codigo, "binaria"),
      ]);
      setResultados({ lineal, binaria });
    } catch (e) {
      setError(e.message);
      setResultados(null);
    } finally {
      setBuscando(false);
    }
  }

  const pedido = resultados?.lineal.pedido;
  const maxOps = resultados ? Math.max(resultados.lineal.operaciones, resultados.binaria.operaciones, 1) : 1;

  return (
    <div className="panel">
      <div className="panel-cabecera">
        <h2>Buscar pedido por código</h2>
        <span className="texto-suave">Se ejecutan las dos búsquedas sobre la lista ordenada por código</span>
      </div>

      <form className="fila-formulario" onSubmit={buscar}>
        <input
          className="campo"
          type="number"
          min="1"
          placeholder="Ej. 1500"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          aria-label="Código del pedido"
        />
        <button className="boton boton-primario" disabled={buscando || !codigo}>
          {buscando ? "Buscando…" : "Buscar"}
        </button>
      </form>

      {error && <div className="aviso aviso-error">{error}</div>}

      {resultados && (
        <>
          <div className="comparacion">
            {[
              { clave: "lineal", titulo: "Búsqueda lineal", bigO: "O(n)", color: "ambar" },
              { clave: "binaria", titulo: "Búsqueda binaria", bigO: "O(log n)", color: "verde" },
            ].map(({ clave, titulo, bigO, color }) => {
              const r = resultados[clave];
              return (
                <div key={clave} className={`comparacion-item comparacion-${color}`}>
                  <div className="comparacion-cabecera">
                    <strong>{titulo}</strong>
                    <span className="etiqueta">{bigO}</span>
                  </div>
                  <span className="comparacion-ops">{entero(r.operaciones)}</span>
                  <span className="texto-suave">comparaciones sobre {entero(r.n)} pedidos</span>
                  <div className="barra">
                    <div className="barra-relleno" style={{ width: `${(r.operaciones / maxOps) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {pedido ? (
            <div className="pedido-encontrado">
              <div>
                <strong>Pedido #{pedido.codigo}</strong> <EstadoPedido estado={pedido.estado} />
                <p className="texto-suave">
                  {nombreCliente[pedido.clienteCodigo] ?? `Cliente ${pedido.clienteCodigo}`} ·{" "}
                  {comunas[pedido.comunaDestino] ?? pedido.comunaDestino} · {fechaHora(pedido.fechaCreacion)} ·
                  índice {resultados.lineal.posicion} en la lista ordenada
                </p>
              </div>
              <ul className="items">
                {/* Se usa el índice en la key: el formulario permite repetir un producto en dos filas. */}
                {pedido.items.map((it, i) => (
                  <li key={`${it.productoCodigo}-${i}`}>
                    {it.cantidad} × {it.nombre} <span>{pesos(it.cantidad * it.precioUnitario)}</span>
                  </li>
                ))}
                <li className="items-total">
                  Total <span>{pesos(pedido.total)}</span>
                </li>
              </ul>
            </div>
          ) : (
            <div className="aviso aviso-info">
              No existe un pedido con código {resultados.lineal.codigo}. Aun así, ambas búsquedas tuvieron que
              trabajar: este es su peor caso.
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Formulario para registrar un pedido (entra al final de la cola) ──
function FormularioPedido({ esPersonal, clientes, productos, comunas, alCrear }) {
  const [clienteCodigo, setClienteCodigo] = useState("");
  const [canal, setCanal] = useState(esPersonal ? "domicilio" : "web");
  const opcionesCanal = esPersonal ? CANALES : CANALES_CLIENTE;
  const [items, setItems] = useState([{ productoCodigo: "", cantidad: 1 }]);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState(null);

  const precio = useMemo(() => Object.fromEntries(productos.map((p) => [p.codigo, p.precio])), [productos]);
  const total = items.reduce((s, it) => s + (precio[it.productoCodigo] ?? 0) * (Number(it.cantidad) || 0), 0);
  const cliente = clientes.find((c) => c.codigo === Number(clienteCodigo));
  const valido = (cliente || !esPersonal) && items.every((it) => it.productoCodigo && Number(it.cantidad) >= 1);

  const cambiarItem = (i, campo, valor) =>
    setItems((lista) => lista.map((it, k) => (k === i ? { ...it, [campo]: valor } : it)));

  async function enviar(evento) {
    evento.preventDefault();
    setEnviando(true);
    setAviso(null);
    try {
      const r = await crearPedido({
        clienteCodigo: esPersonal ? Number(clienteCodigo) : undefined,
        canal,
        items: items.map((it) => ({ productoCodigo: Number(it.productoCodigo), cantidad: Number(it.cantidad) })),
      });
      setAviso({
        tipo: "exito",
        texto:
          r.posicionEnCola === null
            ? `Venta #${r.pedido.codigo} por ${pesos(r.pedido.total)} entregada en tienda.`
            : `Pedido #${r.pedido.codigo} creado por ${pesos(r.pedido.total)}. Quedó de ${r.posicionEnCola} en la cola.`,
      });
      setItems([{ productoCodigo: "", cantidad: 1 }]);
      alCrear();
    } catch (e) {
      setAviso({ tipo: "error", texto: e.message });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="panel formulario" onSubmit={enviar}>
      <div className="panel-cabecera">
        <h2>Nuevo pedido</h2>
        <span className="texto-suave">Se encola al final</span>
      </div>

      <label className="etiqueta-campo">
        Canal
        <select className="campo" value={canal} onChange={(e) => setCanal(e.target.value)}>
          {opcionesCanal.map((c) => (
            <option key={c.valor} value={c.valor}>{c.texto}</option>
          ))}
        </select>
      </label>
      {esPersonal && (
      <label className="etiqueta-campo">
        Cliente
        <select className="campo" value={clienteCodigo} onChange={(e) => setClienteCodigo(e.target.value)} required>
          <option value="">Selecciona un cliente…</option>
          {clientes.map((c) => (
            <option key={c.codigo} value={c.codigo}>
              {c.nombre} — {comunas[c.comuna] ?? c.comuna}
            </option>
          ))}
        </select>
      </label>
      )}
      {cliente && <p className="texto-suave">📍 Se entregará en {comunas[cliente.comuna] ?? cliente.comuna}</p>}
      {!esPersonal && <p className="texto-suave">📍 Se entregará en la dirección de tu cuenta.</p>}

      <span className="etiqueta-campo">Productos</span>
      {items.map((it, i) => (
        <div key={i} className="fila-item">
          <select
            className="campo"
            value={it.productoCodigo}
            onChange={(e) => cambiarItem(i, "productoCodigo", e.target.value)}
            required
            aria-label={`Producto ${i + 1}`}
          >
            <option value="">Producto…</option>
            {productos.map((p) => (
              <option key={p.codigo} value={p.codigo} disabled={p.stock === 0}>
                {p.nombre} ({pesos(p.precio)}){p.stock === 0 ? " — agotado" : ""}
              </option>
            ))}
          </select>
          <input
            className="campo campo-cantidad"
            type="number"
            min="1"
            max="99"
            value={it.cantidad}
            onChange={(e) => cambiarItem(i, "cantidad", e.target.value)}
            aria-label={`Cantidad ${i + 1}`}
          />
          <button
            type="button"
            className="boton boton-icono"
            onClick={() => setItems((lista) => lista.filter((_, k) => k !== i))}
            disabled={items.length === 1}
            aria-label="Quitar producto"
          >
            ✕
          </button>
        </div>
      ))}
      <button
        type="button"
        className="boton boton-secundario"
        onClick={() => setItems((lista) => [...lista, { productoCodigo: "", cantidad: 1 }])}
        disabled={items.length >= 5}
      >
        + Agregar producto
      </button>

      <div className="formulario-pie">
        <span>
          Total: <strong>{pesos(total)}</strong>
        </span>
        <button className="boton boton-primario" disabled={!valido || enviando}>
          {enviando ? "Guardando…" : "Crear pedido"}
        </button>
      </div>
      {aviso && <div className={`aviso aviso-${aviso.tipo}`}>{aviso.texto}</div>}
    </form>
  );
}

// ── Listado de pedidos con filtro por estado ──
function ListaPedidos({ esPersonal, recarga, alCambiar, comunas, nombreCliente }) {
  const [estado, setEstado] = useState("");
  const [aviso, setAviso] = useState(null);

  async function cancelar(codigo) {
    if (!confirm(`¿Cancelar el pedido #${codigo}? Los productos vuelven al inventario.`)) return;
    try {
      await cancelarPedidoPendiente(codigo);
      setAviso({ tipo: "exito", texto: `Pedido #${codigo} cancelado` });
      alCambiar();
    } catch (e) {
      setAviso({ tipo: "error", texto: e.message });
    }
  }
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);

  const cargar = useCallback(() => {
    obtenerPedidos({ estado, limite: 50 })
      .then((d) => {
        setDatos(d);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [estado]);

  useEffect(cargar, [cargar, recarga]);

  return (
    <div className="panel">
      <div className="panel-cabecera">
        <h2>Últimos pedidos</h2>
        <select className="campo campo-pequeno" value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Filtrar por estado">
          {ESTADOS.map((e) => (
            <option key={e.valor} value={e.valor}>{e.texto}</option>
          ))}
        </select>
      </div>
      {error && <div className="aviso aviso-error">{error}</div>}
      {aviso && <div className={`aviso aviso-${aviso.tipo}`}>{aviso.texto}</div>}
      {!datos && !error && <p className="cargando">Cargando pedidos…</p>}
      {datos && (
        <>
          <p className="texto-suave">
            Mostrando {datos.pedidos.length} de {entero(datos.total)}
          </p>
          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Código</th>
                  {esPersonal && <th>Cliente</th>}
                  {esPersonal && <th>Comuna</th>}
                  <th>Canal</th>
                  <th className="derecha">Total</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {datos.pedidos.map((p) => (
                  <tr key={p.codigo}>
                    <td><strong>#{p.codigo}</strong></td>
                    {esPersonal && <td>{nombreCliente[p.clienteCodigo] ?? p.clienteCodigo}</td>}
                    {esPersonal && <td>{comunas[p.comunaDestino] ?? p.comunaDestino}</td>}
                    <td className="texto-suave">{p.canal ?? "domicilio"}</td>
                    <td className="derecha">{pesos(p.total)}</td>
                    <td><EstadoPedido estado={p.estado} /></td>
                    <td className="texto-suave">{fechaCorta(p.fechaCreacion)}</td>
                    <td>
                      {p.estado === "pendiente" && (
                        <button type="button" className="boton boton-pequeno boton-secundario" onClick={() => cancelar(p.codigo)}>
                          Cancelar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function EstadoPedido({ estado }) {
  return <span className={`insignia insignia-${estado}`}>{estado}</span>;
}
