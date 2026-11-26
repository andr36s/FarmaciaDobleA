// ── Algoritmos sobre los datos del sistema ───────────────────────
// Lo que pide el docente en "Algoritmos de complejidad", aplicado a los
// pedidos, facturas y transacciones reales de MongoDB:
//   búsqueda lineal por ID · suma de ventas · conteo por cliente ·
//   ordenamiento por fecha · y la OPTIMIZACIÓN documentada (objetivo 6):
//   conteo por cliente O(n²) → O(n), medido en milisegundos.
// Backend: backend/src/algoritmos/datosSistema.js y routes/analisis.routes.js.

import { useEffect, useState } from "react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { buscarPorId, obtenerAlgoritmosDatos, obtenerOptimizacion } from "../api/inteligencia.js";
import Tarjeta from "../components/Tarjeta.jsx";
import { entero, pesos, fechaHora } from "../utils/formato.js";
import { REJILLA, ejeProps, tooltipProps, leyendaProps } from "../utils/graficas.js";

const TIPOS = [
  { id: "pedido", texto: "Pedido (código)", ejemplo: 1001 },
  { id: "factura", texto: "Factura (número)", ejemplo: 1 },
  { id: "transaccion", texto: "Transacción (idTxn)", ejemplo: 1 },
];
const N_MAXIMO = 100000;
const decimal = (v, d = 3) => Number(v).toLocaleString("es-CO", { maximumFractionDigits: d });

function leerTamanos(texto) {
  const numeros = [...new Set(texto.split(",").map((t) => Number(t.trim())).filter((n) => n))].sort((a, b) => a - b);
  if (!numeros.length) throw new Error("Escribe al menos un tamaño n.");
  if (numeros.length > 6) throw new Error("Máximo 6 tamaños.");
  if (numeros.some((n) => !Number.isInteger(n) || n < 1 || n > N_MAXIMO)) {
    throw new Error(`Cada n debe ser un entero entre 1 y ${entero(N_MAXIMO)}.`);
  }
  return numeros;
}

export default function AlgoritmosDatos() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    obtenerAlgoritmosDatos().then(setDatos).catch((e) => setError(e.message));
  }, []);

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Algoritmos sobre los datos</h1>
          <p className="texto-suave">
            Búsqueda por ID, suma de ventas, conteo por cliente y orden por fecha sobre los pedidos, facturas y
            transacciones reales, contando operaciones.
          </p>
        </div>
      </header>

      {error && <div className="aviso aviso-error">{error}</div>}

      {datos && (
        <div className="grid-tarjetas">
          <Tarjeta
            titulo="Suma de ventas · O(n)"
            valor={pesos(datos.sumaVentas.total)}
            detalle={`${entero(datos.sumaVentas.vigentes)} facturas vigentes (${entero(datos.sumaVentas.anuladas)} anuladas no cuentan) · ${entero(datos.sumaVentas.operaciones)} operaciones`}
            icono="💰"
          />
          <Tarjeta
            titulo="Conteo por cliente · O(n)"
            valor={`${entero(datos.conteoPorCliente.clientes)} clientes`}
            detalle={`${entero(datos.conteoPorCliente.n)} pedidos → ${entero(datos.conteoPorCliente.operaciones)} operaciones (una por pedido)`}
            icono="👥"
            color="azul"
          />
          <Tarjeta
            titulo="Orden por fecha · O(n log n)"
            valor={`${entero(datos.ordenPorFecha.operaciones)} comparaciones`}
            detalle={`n = ${entero(datos.ordenPorFecha.n)} · máximo teórico n·log₂ n ≈ ${entero(datos.ordenPorFecha.teorico)}`}
            icono="📅"
            color="verde-oscuro"
          />
        </div>
      )}

      <BusquedaPorId />

      {datos && (
        <div className="graficas-dos">
          <div className="panel">
            <h2>Clientes con más pedidos</h2>
            <p className="texto-suave">
              Conteo en un solo recorrido con un <code>Map</code> (cliente → cantidad) y selección de los 10 mayores.
            </p>
            <table className="tabla tabla-numeros">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Cliente</th>
                  <th className="derecha">Pedidos</th>
                </tr>
              </thead>
              <tbody>
                {datos.conteoPorCliente.top.map((c, i) => (
                  <tr key={c.clienteCodigo}>
                    <td>{i + 1}</td>
                    <td>{c.nombre} <span className="texto-suave">({c.clienteCodigo})</span></td>
                    <td className="derecha"><strong>{c.pedidos}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="panel">
            <h2>Pedidos ordenados por fecha</h2>
            <p className="texto-suave">
              Merge sort hecho a mano comparando por <code>fechaCreacion</code> (los más recientes primero). Hizo{" "}
              <strong>{entero(datos.ordenPorFecha.operaciones)}</strong> comparaciones, menos que el máximo n·log₂ n ≈{" "}
              {entero(datos.ordenPorFecha.teorico)}, porque los pedidos ya venían casi en orden y cada mezcla termina
              antes.
            </p>
            <ul className="items">
              {datos.ordenPorFecha.recientes.map((p) => (
                <li key={p.codigo}>
                  Pedido {p.codigo} <span>{fechaHora(p.fechaCreacion)}</span>
                </li>
              ))}
              <li className="texto-suave">…</li>
              {datos.ordenPorFecha.antiguos.map((p) => (
                <li key={p.codigo}>
                  Pedido {p.codigo} <span>{fechaHora(p.fechaCreacion)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <Optimizacion />
    </section>
  );
}

/** Búsqueda lineal de un pedido, factura o transacción por su ID. */
function BusquedaPorId() {
  const [tipo, setTipo] = useState("factura");
  const [id, setId] = useState("");
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState(null);

  async function buscar(evento) {
    evento.preventDefault();
    setError(null);
    try {
      setResultado(await buscarPorId(tipo, Number(id)));
    } catch (e) {
      setError(e.message);
      setResultado(null);
    }
  }

  const ejemplo = TIPOS.find((t) => t.id === tipo)?.ejemplo;
  return (
    <div className="panel">
      <div className="panel-cabecera">
        <h2>Búsqueda lineal por ID · O(n)</h2>
      </div>
      <form className="fila-formulario-ancha" onSubmit={buscar}>
        <label className="etiqueta-campo">
          Buscar
          <select className="campo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            {TIPOS.map((t) => (
              <option key={t.id} value={t.id}>{t.texto}</option>
            ))}
          </select>
        </label>
        <label className="etiqueta-campo">
          ID
          <input className="campo" inputMode="numeric" placeholder={`ej. ${ejemplo}`} value={id} onChange={(e) => setId(e.target.value)} required />
        </label>
        <button className="boton boton-primario">Buscar</button>
      </form>
      {error && <div className="aviso aviso-error">{error}</div>}
      {resultado && (
        <p>
          {resultado.encontrado ? (
            <>
              ✔ Encontrado en la posición <strong>{entero(resultado.posicion + 1)}</strong> de {entero(resultado.n)}
            </>
          ) : (
            <>✘ No existe: se revisaron los {entero(resultado.n)} documentos (peor caso)</>
          )}
          {" · "}
          <strong>{entero(resultado.operaciones)}</strong> comparaciones · {decimal(resultado.ms)} ms
          {resultado.documento && (
            <span className="texto-suave"> · {resumen(resultado.tipo, resultado.documento)}</span>
          )}
        </p>
      )}
      <p className="texto-suave">
        Revisa los documentos uno por uno hasta encontrar el ID: en promedio (n + 1) / 2 comparaciones y n en el peor
        caso. Para pedidos, la página <em>Pedidos</em> la compara con la búsqueda binaria O(log n).
      </p>
    </div>
  );
}

function resumen(tipo, d) {
  if (tipo === "pedido") return `cliente ${d.clienteCodigo}, ${d.canal}, ${d.estado}, ${pesos(d.total)}`;
  if (tipo === "factura") return `pedido ${d.pedidoCodigo}, ${pesos(d.total)}${d.anulada ? " (anulada)" : ""}`;
  return `${d.user}, ${pesos(d.value)}, ${d.paymentMethod}, ${d.estado}`;
}

/** Objetivo 6: conteo por cliente antes (O(n²)) y después (O(n)). */
function Optimizacion() {
  const [texto, setTexto] = useState("1000, 2000, 5000, 10000");
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [midiendo, setMidiendo] = useState(false);

  async function medir(evento) {
    evento?.preventDefault();
    setError(null);
    setMidiendo(true);
    try {
      setDatos(await obtenerOptimizacion(leerTamanos(texto)));
    } catch (e) {
      setError(e.message);
    } finally {
      setMidiendo(false);
    }
  }

  const serie = (datos?.filas ?? []).map((f) => ({
    n: f.n,
    antes: f.antes ? Math.max(f.antes.ms, 0.001) : null,
    despues: Math.max(f.despues.ms, 0.001),
  }));

  return (
    <div className="panel">
      <div className="panel-cabecera">
        <h2>Optimización: conteo por cliente O(n²) → O(n)</h2>
      </div>
      <div className="graficas-dos">
        <div>
          <p>
            <strong>Antes:</strong> para cada pedido se recorre toda la lista contando los pedidos de su cliente → n·n =
            n² comparaciones.
          </p>
          <p>
            <strong>Después:</strong> un solo recorrido con un <code>Map</code> (tabla hash) cliente → cantidad; cada
            consulta cuesta O(1) → n operaciones.
          </p>
        </div>
        <p className="texto-suave">
          Se mide con los pedidos reales de la base (si n es mayor que los que hay, se repiten en ciclo). Mediana de 3
          corridas. La versión O(n²) se omite por encima de 10.000 para no bloquear el servidor. Si n se duplica, la
          versión ingenua tarda ~4 veces más y la optimizada ~2 veces más.
        </p>
      </div>
      <form className="fila-formulario-ancha" onSubmit={medir}>
        <label className="etiqueta-campo">
          Tamaños n (separados por comas, máx. {entero(N_MAXIMO)})
          <input className="campo" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
        <button className="boton boton-primario" disabled={midiendo}>
          {midiendo ? "Midiendo…" : "Medir"}
        </button>
      </form>
      {error && <div className="aviso aviso-error">{error}</div>}

      {datos && (
        <>
          <div className="grafica">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={serie} margin={{ top: 10, right: 24, bottom: 4, left: 8 }}>
                <CartesianGrid stroke={REJILLA} vertical={false} />
                <XAxis dataKey="n" type="number" scale="log" domain={["dataMin", "dataMax"]} ticks={serie.map((f) => f.n)} {...ejeProps} tickFormatter={entero} />
                <YAxis {...ejeProps} scale="log" domain={[0.001, "auto"]} allowDataOverflow tickFormatter={(v) => `${v} ms`} width={80} />
                <Tooltip {...tooltipProps} formatter={(v) => (v === null ? "omitido" : `${decimal(v)} ms`)} labelFormatter={(n) => `n = ${entero(n)}`} />
                <Legend {...leyendaProps} />
                <Line name="Antes · O(n²)" dataKey="antes" stroke="#c98100" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
                <Line name="Después · O(n)" dataKey="despues" stroke="#13925e" strokeWidth={2} strokeDasharray="6 3" dot={{ r: 3 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="nota-grafica texto-suave">Escala log-log: la pendiente de cada recta es el exponente (≈ 2 antes, ≈ 1 después).</p>
          <div className="tabla-contenedor">
            <table className="tabla tabla-numeros">
              <thead>
                <tr>
                  <th className="derecha">n</th>
                  <th className="derecha">Antes (ms)</th>
                  <th className="derecha">Antes (ops)</th>
                  <th className="derecha">Después (ms)</th>
                  <th className="derecha">Después (ops)</th>
                  <th className="derecha">Aceleración</th>
                  <th>¿Mismo resultado?</th>
                </tr>
              </thead>
              <tbody>
                {datos.filas.map((f) => (
                  <tr key={f.n}>
                    <td className="derecha">{entero(f.n)}</td>
                    <td className="derecha">{f.antes ? decimal(f.antes.ms) : "omitido"}</td>
                    <td className="derecha">{f.antes ? entero(f.antes.operaciones) : "—"}</td>
                    <td className="derecha">{decimal(f.despues.ms)}</td>
                    <td className="derecha">{entero(f.despues.operaciones)}</td>
                    <td className="derecha"><strong>{f.aceleracion ? `${entero(f.aceleracion)}×` : "—"}</strong></td>
                    <td>{f.iguales === null ? "—" : f.iguales ? "✔ Sí" : "✘ No"}</td>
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
