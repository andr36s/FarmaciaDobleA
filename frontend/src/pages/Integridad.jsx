// ── Integridad: verificar la cadena de hashes ────────────────────
// Dueño: Gómez. Solo admin. Recorre facturas y pagos en orden y recalcula
// cada HMAC-SHA256 encadenado; muestra el primer eslabón roto si lo hay.

import { useState } from "react";
import { verificarIntegridad } from "../api/operacion.js";
import { entero } from "../utils/formato.js";

const COLECCIONES = [
  { id: "facturas", titulo: "Facturas" },
  { id: "pagos", titulo: "Pagos" },
];

export default function Integridad() {
  const [resultados, setResultados] = useState({});
  const [error, setError] = useState(null);
  const [verificando, setVerificando] = useState(false);

  async function verificar() {
    setVerificando(true);
    setError(null);
    try {
      const [facturas, pagos] = await Promise.all(COLECCIONES.map((c) => verificarIntegridad(c.id)));
      setResultados({ facturas, pagos });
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
          <p className="texto-suave">Cadena de hashes HMAC-SHA256 de facturas y pagos.</p>
        </div>
        <button className="boton boton-primario" onClick={verificar} disabled={verificando}>
          {verificando ? "Verificando…" : "Verificar cadenas"}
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
          Anular una factura no rompe la cadena: la anulación se guarda en campos que no se firman.
        </p>
      </div>

      <div className="graficas-dos">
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
              {!r && <p className="texto-suave">Pulsa “Verificar cadenas”.</p>}
              {r && (
                <>
                  <p>
                    {entero(r.total)} documentos revisados en {r.ms} ms (un recorrido: O(n)).
                  </p>
                  {r.primerRoto && (
                    <div className="aviso aviso-error">
                      Primer eslabón roto: #{r.primerRoto.numero} (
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
    </section>
  );
}
