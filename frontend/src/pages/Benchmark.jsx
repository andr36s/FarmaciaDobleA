// ── Benchmark de tiempos: ordenamientos y ranking ────────────────
// Dueño: Solorzano. Mide en milisegundos (mediana de 5 corridas) cinco
// ordenamientos hechos a mano y los compara con Array.sort.

import { useEffect, useMemo, useState } from "react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { obtenerTiempos, obtenerRanking } from "../api/inteligencia.js";
import { entero, pesos } from "../utils/formato.js";
import { REJILLA, ejeProps, tooltipProps, leyendaProps } from "../utils/graficas.js";

const N_MAXIMO = 200000;
// Color y trazo por algoritmo: además del color, el trazo los distingue.
const ESTILO = {
  burbuja: { color: "#c98100", trazo: "0" },
  insercion: { color: "#c2417f", trazo: "6 3" },
  merge: { color: "#13925e", trazo: "0" },
  quick: { color: "#2d6db3", trazo: "8 4" },
  conteo: { color: "#6b5bb5", trazo: "2 3" },
  nativo: { color: "#5d6e66", trazo: "4 4" },
};
const EXPLICACION = [
  ["Burbuja / Inserción · O(n²)", "Comparan vecinos. Doblar n cuadruplica el trabajo: con n = 20.000 ya son ~200 millones de operaciones; por eso se omiten para n mayores."],
  ["Merge sort · O(n log n)", "Divide en mitades y mezcla. log₂ n niveles × n elementos por nivel. No depende del orden inicial."],
  ["Quick sort · O(n log n) promedio", "Parte alrededor de un pivote (mediana de tres). Peor caso O(n²) si el pivote siempre es un extremo, raro con la mediana de tres."],
  ["Conteo · O(n + k)", "No compara: cuenta cuántas veces aparece cada valor (k = 1.000 valores posibles). Gana cuando k es pequeño."],
];

function leerTamanos(texto) {
  const numeros = [...new Set(texto.split(",").map((t) => Number(t.trim())).filter((n) => n))].sort((a, b) => a - b);
  if (!numeros.length) throw new Error("Escribe al menos un tamaño n.");
  if (numeros.length > 6) throw new Error("Máximo 6 tamaños.");
  if (numeros.some((n) => !Number.isInteger(n) || n < 1 || n > N_MAXIMO)) {
    throw new Error(`Cada n debe ser un entero entre 1 y ${entero(N_MAXIMO)}.`);
  }
  return numeros;
}

export default function Benchmark() {
  const [texto, setTexto] = useState("1000, 5000, 20000, 100000");
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [midiendo, setMidiendo] = useState(false);
  const [logaritmica, setLogaritmica] = useState(true);

  async function medir(evento) {
    evento?.preventDefault();
    setError(null);
    setMidiendo(true);
    try {
      setDatos(await obtenerTiempos(leerTamanos(texto)));
    } catch (e) {
      setError(e.message);
    } finally {
      setMidiendo(false);
    }
  }

  // Una fila por n, una columna (ms) por algoritmo, para la gráfica.
  const { serie, algoritmos } = useMemo(() => {
    if (!datos) return { serie: [], algoritmos: [] };
    const porN = new Map();
    const algs = new Map();
    for (const f of datos.filas) {
      algs.set(f.algoritmo, `${f.nombre} ${f.algoritmo === "nativo" ? "" : f.complejidad}`.trim());
      const fila = porN.get(f.n) ?? { n: f.n };
      fila[f.algoritmo] = f.ms === null ? null : Math.max(f.ms, 0.001); // log(0) no existe
      porN.set(f.n, fila);
    }
    return { serie: [...porN.values()], algoritmos: [...algs] };
  }, [datos]);

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Benchmark de tiempos</h1>
          <p className="texto-suave">Ordenamientos hechos a mano: milisegundos reales vs. su complejidad.</p>
        </div>
      </header>

      <form className="panel fila-formulario-ancha" onSubmit={medir}>
        <label className="etiqueta-campo">
          Tamaños n (separados por comas, máx. {entero(N_MAXIMO)})
          <input className="campo" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
        <button className="boton boton-primario" disabled={midiendo}>
          {midiendo ? "Midiendo… (puede tardar unos segundos)" : "Medir"}
        </button>
      </form>

      {error && <div className="aviso aviso-error">{error}</div>}

      {datos && (
        <>
          <div className="panel">
            <div className="panel-cabecera">
              <h2>Tiempo (ms) vs. n</h2>
              <button type="button" className="boton boton-pequeno boton-secundario" onClick={() => setLogaritmica((l) => !l)}>
                {logaritmica ? "Escala lineal" : "Escala logarítmica"}
              </button>
            </div>
            <div className="grafica grafica-alta">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={serie} margin={{ top: 10, right: 24, bottom: 4, left: 8 }}>
                  <CartesianGrid stroke={REJILLA} vertical={false} />
                  {/* Log-log: con los dos ejes logarítmicos, T(n) = c·nᵏ se ve como una recta de pendiente k
                      (k = 1 para O(n), k = 2 para O(n²)); O(n log n) queda apenas por encima de 1. */}
                  <XAxis
                    dataKey="n"
                    type="number"
                    scale={logaritmica ? "log" : "auto"}
                    domain={["dataMin", "dataMax"]}
                    ticks={serie.map((f) => f.n)}
                    {...ejeProps}
                    tickFormatter={entero}
                  />
                  <YAxis
                    {...ejeProps}
                    scale={logaritmica ? "log" : "auto"}
                    domain={logaritmica ? [0.001, "auto"] : [0, "auto"]}
                    allowDataOverflow
                    tickFormatter={(v) => `${v} ms`}
                    width={80}
                  />
                  <Tooltip {...tooltipProps} formatter={(v) => (v === null ? "omitido" : `${v} ms`)} labelFormatter={(n) => `n = ${entero(n)}`} />
                  <Legend {...leyendaProps} />
                  {algoritmos.map(([id, nombre]) => (
                    <Line
                      key={id}
                      name={nombre}
                      dataKey={id}
                      stroke={ESTILO[id]?.color}
                      strokeDasharray={ESTILO[id]?.trazo}
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      connectNulls={false}
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="nota-grafica texto-suave">
              Node {datos.entorno.node} · {datos.entorno.cpu} · mediana de hasta {datos.corridas} corridas (los más lentos
              paran a los 1,5 s) · valores de 0 a{" "}
              {entero(datos.rangoValores - 1)}. En escala log-log (los dos ejes logarítmicos) la pendiente de cada recta es el
              exponente: ≈ 1 para O(n), ≈ 2 para O(n²).
            </p>
          </div>

          <div className="panel">
            <h2>Resultados</h2>
            <div className="tabla-contenedor">
              <table className="tabla tabla-numeros">
                <thead>
                  <tr>
                    <th>n</th>
                    <th>Algoritmo</th>
                    <th>Complejidad</th>
                    <th className="derecha">ms</th>
                    <th className="derecha">Operaciones</th>
                    <th className="derecha">ops / n</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.filas.map((f) => (
                    <tr key={`${f.n}-${f.algoritmo}`} className={f.omitido ? "fila-atenuada" : ""}>
                      <td>{entero(f.n)}</td>
                      <td>{f.nombre}</td>
                      <td><span className="etiqueta">{f.complejidad}</span></td>
                      <td className="derecha">{f.omitido ? "omitido" : f.ms.toLocaleString("es-CO", { maximumFractionDigits: 3 })}</td>
                      <td className="derecha">{f.ops === null ? "—" : entero(f.ops)}</td>
                      <td className="derecha">{f.ops === null ? "—" : (f.ops / f.n).toLocaleString("es-CO", { maximumFractionDigits: 1 })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <div className="panel">
        <h2>¿Por qué crecen distinto?</h2>
        <ul className="lista-simple">
          {EXPLICACION.map(([titulo, texto]) => (
            <li key={titulo}>
              <span>
                <strong>{titulo}</strong> — {texto}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <Ranking />
    </section>
  );
}

// ── Ranking de productos: conteo con Map + montículo de mínimos (top-k) ──
function Ranking() {
  const [k, setK] = useState(10);
  const [dias, setDias] = useState(30);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    obtenerRanking({ k, dias })
      .then((d) => {
        setDatos(d);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [k, dias]);

  return (
    <div className="panel">
      <div className="panel-cabecera">
        <h2>Productos más vendidos</h2>
        <div className="filtros-linea">
          <select className="campo campo-pequeno" value={k} onChange={(e) => setK(Number(e.target.value))} aria-label="Cantidad">
            {[5, 10, 20].map((v) => (
              <option key={v} value={v}>Top {v}</option>
            ))}
          </select>
          <select className="campo campo-pequeno" value={dias} onChange={(e) => setDias(Number(e.target.value))} aria-label="Periodo">
            {[7, 30, 90].map((v) => (
              <option key={v} value={v}>{v} días</option>
            ))}
          </select>
        </div>
      </div>
      {error && <div className="aviso aviso-error">{error}</div>}
      {datos && (
        <>
          <p className="texto-suave">
            {entero(datos.pedidos)} pedidos · conteo O(m): {entero(datos.operaciones.conteo)} ítems recorridos · top-k con
            montículo O(p log k): {entero(datos.operaciones.topK)} comparaciones sobre {datos.productosDistintos} productos.
          </p>
          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Producto</th>
                  <th className="derecha">Unidades</th>
                  <th className="derecha">Ventas</th>
                </tr>
              </thead>
              <tbody>
                {datos.ranking.map((p) => (
                  <tr key={p.productoCodigo}>
                    <td><strong>{p.posicion}</strong></td>
                    <td>{p.nombre}</td>
                    <td className="derecha">{entero(p.unidades)}</td>
                    <td className="derecha">{pesos(p.valor)}</td>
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
