// ── Pagos y comprobantes ─────────────────────────────────────────
// Dueño: Gómez. Cliente: paga sus facturas y adjunta comprobante.
// Empleado: registra pagos en tienda. Admin: ve todos.
// Cada pago crea una transacción firmada que pasa por la detección de fraude.

import { useCallback, useEffect, useState } from "react";
import { obtenerFacturas, obtenerPagos, registrarPago, abrirComprobante } from "../../api/operacion.js";
import { useAuth } from "../../auth/AuthContext.jsx";
import { pesos, fechaCorta, entero } from "../../utils/formato.js";

const METODOS = ["Efectivo", "Tarjeta", "Débito", "Nequi", "Daviplata", "Transferencia"];

export default function Pagos() {
  const { tieneRol } = useAuth();
  const esPersonal = tieneRol("admin", "empleado");
  const [pagos, setPagos] = useState(null);
  const [pendientes, setPendientes] = useState([]);
  const [aviso, setAviso] = useState(null);

  const cargar = useCallback(() => {
    obtenerPagos({ limite: 100 })
      .then(setPagos)
      .catch((e) => setAviso({ tipo: "error", texto: e.message }));
    obtenerFacturas({ anulada: "false", limite: 200 })
      .then((d) => setPendientes(d.facturas.filter((f) => f.saldo > 0)))
      .catch(() => setPendientes([]));
  }, []);
  useEffect(cargar, [cargar]);

  async function pagar(datos) {
    setAviso(null);
    try {
      const r = await registrarPago(datos);
      const fraude = r.anomalias.length ? ` ⚠️ Detección de fraude: ${r.anomalias.join(", ")}` : "";
      setAviso({
        tipo: r.anomalias.length ? "info" : "exito",
        texto: `Pago #${r.pago.numero} por ${pesos(r.pago.valor)} (transacción ${r.transaccion.idTxn}, ${r.transaccion.estado}). Saldo: ${pesos(r.saldoPendiente)}.${fraude}`,
      });
      cargar();
    } catch (e) {
      setAviso({ tipo: "error", texto: e.message });
    }
  }

  async function verComprobante(numero) {
    try {
      window.open(await abrirComprobante(numero), "_blank", "noopener");
    } catch (e) {
      setAviso({ tipo: "error", texto: e.message });
    }
  }

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Pagos</h1>
          <p className="texto-suave">
            Cada pago genera una transacción firmada con HMAC que revisa el módulo de fraude.
          </p>
        </div>
      </header>

      {aviso && <div className={`aviso aviso-${aviso.tipo}`}>{aviso.texto}</div>}

      <div className="pedidos-grid">
        <FormularioPago pendientes={pendientes} esPersonal={esPersonal} alPagar={pagar} />

        <div className="panel">
          <div className="panel-cabecera">
            <h2>{esPersonal ? "Últimos pagos" : "Mis pagos"}</h2>
          </div>
          {!pagos && <p className="cargando">Cargando…</p>}
          {pagos && (
            <>
              <p className="texto-suave">Mostrando {pagos.pagos.length} de {entero(pagos.total)}</p>
              <div className="tabla-contenedor">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>N.º</th>
                      <th>Factura</th>
                      <th>Método</th>
                      <th className="derecha">Valor</th>
                      <th>Txn</th>
                      <th>Comprobante</th>
                      <th>Fecha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagos.pagos.map((p) => (
                      <tr key={p.numero}>
                        <td><strong>#{p.numero}</strong></td>
                        <td>#{p.facturaNumero}</td>
                        <td>{p.metodo}</td>
                        <td className="derecha">{pesos(p.valor)}</td>
                        <td className="texto-suave">{p.idTxn ?? "—"}</td>
                        <td>
                          {p.comprobante ? (
                            <button type="button" className="boton boton-pequeno boton-secundario" onClick={() => verComprobante(p.numero)}>
                              Ver
                            </button>
                          ) : (
                            <span className="texto-suave">—</span>
                          )}
                        </td>
                        <td className="texto-suave">{fechaCorta(p.fecha)}</td>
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

function FormularioPago({ pendientes, esPersonal, alPagar }) {
  const [facturaNumero, setFacturaNumero] = useState("");
  const [metodo, setMetodo] = useState(METODOS[0]);
  const [valor, setValor] = useState("");
  const [comprobante, setComprobante] = useState(null);
  const [clave, setClave] = useState(0); // reinicia el input de archivo

  const factura = pendientes.find((f) => f.numero === Number(facturaNumero));

  return (
    <form
      className="panel formulario"
      onSubmit={(e) => {
        e.preventDefault();
        alPagar({ facturaNumero: Number(facturaNumero), metodo, valor: valor ? Number(valor) : undefined, comprobante });
        setFacturaNumero("");
        setValor("");
        setComprobante(null);
        setClave((k) => k + 1);
      }}
    >
      <div className="panel-cabecera">
        <h2>{esPersonal ? "Registrar pago en tienda" : "Pagar una factura"}</h2>
      </div>
      <label className="etiqueta-campo">
        Factura con saldo
        <select className="campo" value={facturaNumero} onChange={(e) => setFacturaNumero(e.target.value)} required>
          <option value="">Selecciona…</option>
          {pendientes.map((f) => (
            <option key={f.numero} value={f.numero}>
              #{f.numero} · pedido #{f.pedidoCodigo} · saldo {pesos(f.saldo)}
            </option>
          ))}
        </select>
      </label>
      {pendientes.length === 0 && <p className="texto-suave">No hay facturas con saldo pendiente.</p>}
      <label className="etiqueta-campo">
        Método
        <select className="campo" value={metodo} onChange={(e) => setMetodo(e.target.value)}>
          {METODOS.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      <label className="etiqueta-campo">
        Valor (vacío = todo el saldo)
        <input
          className="campo"
          type="number"
          min="1"
          max={factura?.saldo}
          placeholder={factura ? String(factura.saldo) : ""}
          value={valor}
          onChange={(e) => setValor(e.target.value)}
        />
      </label>
      <label className="etiqueta-campo">
        Comprobante (imagen o PDF, máx. 2 MB)
        <input
          key={clave}
          className="campo"
          type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          onChange={(e) => setComprobante(e.target.files?.[0] ?? null)}
        />
      </label>
      <div className="formulario-pie">
        <span>{factura && <>Saldo: <strong>{pesos(factura.saldo)}</strong></>}</span>
        <button className="boton boton-primario" disabled={!facturaNumero}>Pagar</button>
      </div>
    </form>
  );
}
