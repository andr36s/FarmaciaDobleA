// ── Integridad: verificar las cadenas de hashes y los comprobantes ──
// Dueño: Gómez. Solo admin. Recorre pedidos, facturas y pagos en orden y
// recalcula cada HMAC-SHA256 encadenado; muestra el primer eslabón roto si lo
// hay. Además compara la huella SHA-256 de cada comprobante con su archivo.

import { useState } from "react";
import { verificarIntegridad, verificarComprobantes } from "../api/operacion.js";
import { entero } from "../utils/formato.js";

const COLECCIONES = [
  { id: "pedidos", titulo: "Pedidos", eslabon: "pedido" },
  { id: "facturas", titulo: "Facturas", eslabon: "factura" },
  { id: "pagos", titulo: "Pagos", eslabon: "pago" },
];

export default function Integridad() {
  const [resultados, setResultados] = useState({});
  const [comprobantes, setComprobantes] = useState(null);
  const [error, setError] = useState(null);
  const [verificando, setVerificando] = useState(false);

  async function verificar() {
    setVerificando(true);
    setError(null);
    try {
      const [cadenas, archivos] = await Promise.all([
        Promise.all(COLECCIONES.map((c) => verificarIntegridad(c.id))),
        verificarComprobantes(),
      ]);
      setResultados(Object.fromEntries(COLECCIONES.map((c, i) => [c.id, cadenas[i]])));
      setComprobantes(archivos);
    } catch (e) {
      setError(e.message);
    } finally {
      setVerificando(false);
    }
  }

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Integridad</h1>
          <p className="texto-suave">Cadenas de hashes HMAC-SHA256 de pedidos, facturas y pagos, y huella de los comprobantes.</p>
        </div>
        <button className="boton boton-primario" onClick={verificar} disabled={verificando}>
          {verificando ? "Verificando…" : "Verificar todo"}
        </button>
      </header>

      {error && <div className="aviso aviso-error">{error}</div>}

      <div className="panel">
        <h2>¿Cómo funciona?</h2>
        <pre className="formula-bloque" style={{ fontFamily: "Consolas, 'Courier New', monospace", whiteSpace: "pre", overflowX: "auto" }}>
{`factura 1               factura 2               factura 3
hashAnterior = 000…0 ┌► hashAnterior = h1   ┌► hashAnterior = h2
hash = h1 ───────────┘  hash = h2 ──────────┘  hash = h3

hash = HMAC-SHA256(llave, JSON canónico de los campos + hashAnterior)`}
        </pre>
        <p className="texto-suave">
          Si alguien cambia un valor directamente en la base de datos, el hash de ese documento deja de coincidir. Sin la
          llave no puede recalcularlo, y aunque la tuviera, el eslabón siguiente quedaría apuntando a un hash viejo.
          Lo que cambia legítimamente no se firma: el estado del pedido (entregado, cancelado) y la anulación de una
          factura. Del pedido se firman los ítems, así que su total también queda protegido.
        </p>
      </div>

      <div className="grid-tarjetas">
        {COLECCIONES.map((c) => {
          const r = resultados[c.id];
          return (
            <div key={c.id} className="panel">
              <div className="panel-cabecera">
                <h2>{c.titulo}</h2>
                {r && (
                  <span className={`insignia ${r.valida ? "insignia-entregado" : "insignia-cancelado"}`}>
                    {r.valida ? "cadena válida" : "cadena rota"}
                  </span>
                )}
              </div>
              {!r && <p className="texto-suave">Pulsa “Verificar todo”.</p>}
              {r && (
                <>
                  <p>
                    {entero(r.total)} documentos revisados en {r.ms} ms (un recorrido: O(n)).
                  </p>
                  {r.primerRoto && (
                    <div className="aviso aviso-error">
                      Primer eslabón roto: {c.eslabon} #{r.primerRoto.numero} (
                      {r.primerRoto.motivo === "hash" ? "sus datos no coinciden con su hash" : "no apunta al hash anterior"}).
                      <br />
                      Esperado <code>{r.primerRoto.esperado.slice(0, 20)}…</code>
                      <br />
                      Guardado <code>{String(r.primerRoto.guardado).slice(0, 20)}…</code>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className="panel">
        <div className="panel-cabecera">
          <h2>Comprobantes de pago</h2>
          {comprobantes && (
            <span className={`insignia ${comprobantes.valido ? "insignia-entregado" : "insignia-cancelado"}`}>
              {comprobantes.valido ? "todos corresponden" : "hay problemas"}
            </span>
          )}
        </div>
        <p className="texto-suave">
          Al registrar el pago se guarda el <strong>SHA-256 del archivo</strong> (su huella: cambia por completo si
          cambia un solo byte) y esa huella queda firmada en la cadena de pagos. Aquí se recalcula con el archivo actual.
        </p>
        {comprobantes && (
          <>
            <p>
              {entero(comprobantes.conComprobante)} de {entero(comprobantes.pagos)} pagos tienen comprobante ·{" "}
              <strong>{entero(comprobantes.validos)}</strong> coinciden · revisado en {comprobantes.ms} ms.
            </p>
            {comprobantes.alterados.map((a) => (
              <div key={a.numero} className="aviso aviso-error">
                Pago #{a.numero}: el archivo fue <strong>alterado</strong> después del pago (huella guardada{" "}
                <code>{a.guardado.slice(0, 12)}…</code>, actual <code>{a.actual.slice(0, 12)}…</code>).
              </div>
            ))}
            {comprobantes.faltantes.length > 0 && (
              <div className="aviso aviso-error">
                Comprobantes que ya no están en el disco: pagos #{comprobantes.faltantes.join(", #")}.
              </div>
            )}
            {comprobantes.reutilizados.map((r) => (
              <div key={r.sha256} className="aviso aviso-error">
                El <strong>mismo archivo</strong> respalda los pagos #{r.pagos.join(", #")} (posible comprobante falso
                reutilizado).
              </div>
            ))}
            {comprobantes.sinHuella.length > 0 && (
              <p className="texto-suave">
                Pagos registrados antes de guardar huellas (no se pueden verificar): #{comprobantes.sinHuella.join(", #")}.
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
