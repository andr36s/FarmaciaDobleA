// ── Facturas: emitir, consultar y anular ─────────────────────────
// Dueño: Gómez. Personal: generar y anular (empleado solo las suyas, con motivo).
// Cliente: ver las suyas. Cada factura lleva su hash encadenado.

import { useCallback, useEffect, useState } from "react";
import { obtenerFacturas, obtenerFactura, crearFactura, anularFactura } from "../../api/operacion.js";
import { useAuth } from "../../auth/AuthContext.jsx";
import { pesos, fechaCorta, entero } from "../../utils/formato.js";

const FILTROS = [
  { valor: "", texto: "Todas" },
  { valor: "false", texto: "Vigentes" },
  { valor: "true", texto: "Anuladas" },
];

export default function Facturas() {
  const { tieneRol } = useAuth();
  const esPersonal = tieneRol("admin", "empleado");
  const [anulada, setAnulada] = useState("");
  const [datos, setDatos] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [aviso, setAviso] = useState(null);

  const cargar = useCallback(() => {
    obtenerFacturas({ anulada, limite: 100 })
      .then(setDatos)
      .catch((e) => setAviso({ tipo: "error", texto: e.message }));
  }, [anulada]);
  useEffect(cargar, [cargar]);

  async function ejecutar(accion, exito) {
    setAviso(null);
    try {
      const r = await accion();
      setAviso({ tipo: "exito", texto: exito(r) });
      cargar();
      if (detalle) setDetalle(await obtenerFactura(detalle.numero));
    } catch (e) {
      setAviso({ tipo: "error", texto: e.message });
    }
  }

  const ver = (numero) =>
    obtenerFactura(numero)
      .then(setDetalle)
      .catch((e) => setAviso({ tipo: "error", texto: e.message }));

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Facturas</h1>
          <p className="texto-suave">
            {esPersonal ? "IVA del 19 %, consecutivo y hash encadenado." : "Tus facturas y lo que falta por pagar."}
          </p>
        </div>
      </header>

      {aviso && <div className={`aviso aviso-${aviso.tipo}`}>{aviso.texto}</div>}

      <div className="pedidos-grid">
        <div>
          {esPersonal && (
            <NuevaFactura alCrear={(d) => ejecutar(() => crearFactura(d), (f) => `Factura #${f.numero} por ${pesos(f.total)}`)} />
          )}
          {detalle && <DetalleFactura factura={detalle} esPersonal={esPersonal} ejecutar={ejecutar} />}
        </div>

        <div className="panel">
          <div className="panel-cabecera">
            <h2>{esPersonal ? "Últimas facturas" : "Mis facturas"}</h2>
            <select className="campo campo-pequeno" value={anulada} onChange={(e) => setAnulada(e.target.value)} aria-label="Filtrar">
              {FILTROS.map((f) => (
                <option key={f.valor} value={f.valor}>{f.texto}</option>
              ))}
            </select>
          </div>
          {!datos && <p className="cargando">Cargando…</p>}
          {datos && (
            <>
              <p className="texto-suave">Mostrando {datos.facturas.length} de {entero(datos.total)}</p>
              <div className="tabla-contenedor">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>N.º</th>
                      <th>Pedido</th>
                      {esPersonal && <th>Cliente</th>}
                      <th className="derecha">Total</th>
                      <th className="derecha">Saldo</th>
                      <th>Fecha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {datos.facturas.map((f) => (
                      <tr key={f.numero} className={`fila-clicable${f.anulada ? " fila-atenuada" : ""}`} onClick={() => ver(f.numero)}>
                        <td><strong>#{f.numero}</strong></td>
                        <td>#{f.pedidoCodigo}</td>
                        {esPersonal && <td className="texto-suave">{f.usuarioEmail}</td>}
                        <td className="derecha">{pesos(f.total)}</td>
                        <td className="derecha">
                          {f.anulada ? <span className="insignia insignia-cancelado">anulada</span> : f.saldo > 0 ? pesos(f.saldo) : <span className="insignia insignia-entregado">pagada</span>}
                        </td>
                        <td className="texto-suave">{fechaCorta(f.fecha)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function NuevaFactura({ alCrear }) {
  const [pedidoCodigo, setPedidoCodigo] = useState("");
  const [descuento, setDescuento] = useState("0");
  return (
    <form
      className="panel formulario"
      onSubmit={(e) => {
        e.preventDefault();
        alCrear({ pedidoCodigo: Number(pedidoCodigo), descuento: Number(descuento || 0) });
        setPedidoCodigo("");
        setDescuento("0");
      }}
    >
      <div className="panel-cabecera">
        <h2>Generar factura</h2>
      </div>
      <label className="etiqueta-campo">
        Código del pedido
        <input className="campo" type="number" min="1001" value={pedidoCodigo} onChange={(e) => setPedidoCodigo(e.target.value)} required />
      </label>
      <label className="etiqueta-campo">
        Descuento (COP)
        <input className="campo" type="number" min="0" value={descuento} onChange={(e) => setDescuento(e.target.value)} />
      </label>
      <div className="formulario-pie">
        <span className="texto-suave">IVA = 19 % × (subtotal − descuento)</span>
        <button className="boton boton-primario">Generar</button>
      </div>
    </form>
  );
}

function DetalleFactura({ factura: f, esPersonal, ejecutar }) {
  const [motivo, setMotivo] = useState("");
  return (
    <div className="panel">
      <div className="panel-cabecera">
        <h2>Factura #{f.numero}</h2>
        {f.anulada && <span className="insignia insignia-cancelado">anulada</span>}
      </div>
      <ul className="items">
        <li>Pedido <span>#{f.pedidoCodigo}</span></li>
        <li>Cliente <span>{f.usuarioEmail}</span></li>
        <li>Emitida por <span>{f.empleadoId?.nombre ?? "Venta web"}</span></li>
        <li>Subtotal <span>{pesos(f.subtotal)}</span></li>
        <li>Descuento <span>− {pesos(f.descuento)}</span></li>
        <li>IVA <span>{pesos(f.iva)}</span></li>
        <li className="items-total">Total <span>{pesos(f.total)}</span></li>
        <li>Pagado <span>{pesos(f.pagado)}</span></li>
        <li>Saldo <span>{pesos(f.saldo)}</span></li>
      </ul>
      {f.anulada && <p className="texto-suave">Motivo de anulación: {f.motivoAnulacion}</p>}
      <p className="texto-suave hash">
        hash <code>{f.hash.slice(0, 16)}…</code> · anterior <code>{f.hashAnterior.slice(0, 16)}…</code>
      </p>
      {f.pagos.length > 0 && (
        <p className="texto-suave">
          Pagos: {f.pagos.map((p) => `#${p.numero} ${p.metodo} ${pesos(p.valor)}`).join(" · ")}
        </p>
      )}
      {esPersonal && !f.anulada && (
        <form
          className="fila-formulario"
          onSubmit={(e) => {
            e.preventDefault();
            ejecutar(() => anularFactura(f.numero, motivo), () => `Factura #${f.numero} anulada`);
            setMotivo("");
          }}
        >
          <input className="campo" placeholder="Motivo de la anulación" value={motivo} onChange={(e) => setMotivo(e.target.value)} required minLength={5} />
          <button className="boton boton-peligro">Anular</button>
        </form>
      )}
    </div>
  );
}
