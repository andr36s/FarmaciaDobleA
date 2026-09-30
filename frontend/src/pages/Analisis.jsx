// ── Análisis de complejidad: operaciones reales vs. n ────────────

import { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { obtenerBenchmark } from "../api/cliente.js";
import { entero } from "../utils/formato.js";
import { SERIES, TEXTO_SUAVE, REJILLA, ejeProps, tooltipProps, leyendaProps } from "../utils/graficas.js";
import BannerActividad from "../components/BannerActividad.jsx";

const TAMANOS_INICIALES = "10, 100, 1000, 10000";
const N_MAXIMO = 200000;

/** "10, 100,1000" → [10, 100, 1000] (sin repetidos, ordenado). Lanza Error si algo no es válido. */
function leerTamanos(texto, personalizado) {
  const partes = texto.split(",").map((t) => t.trim()).filter(Boolean);
  if (personalizado.trim()) partes.push(personalizado.trim());
  const numeros = partes.map(Number);
  if (numeros.length === 0) throw new Error("Escribe al menos un tamaño n.");
  if (numeros.some((n) => !Number.isInteger(n) || n < 1 || n > N_MAXIMO)) {
    throw new Error(`Cada n debe ser un entero entre 1 y ${entero(N_MAXIMO)}.`);
  }
  return [...new Set(numeros)].sort((a, b) => a - b);
}

const decimal = (v, d = 2) => (v === null || v === undefined ? "—" : v.toLocaleString("es-CO", { maximumFractionDigits: d }));

/** Etiqueta directa al final de una línea (texto en tinta, no en el color de la serie). */
function etiquetaFinal(texto, total) {
  return function Etiqueta({ x, y, index }) {
    if (index !== total - 1) return null;
    return (
      <text x={x + 8} y={y + 4} fill={TEXTO_SUAVE} fontSize={12} fontWeight={600}>
        {texto}
      </text>
    );
  };
}

// Requisitos de la Actividad 1 que se cumplen en esta página.
const REQUISITOS = [
  "Benchmark con diferentes tamaños de n",
  "Comparativa de operaciones reales vs teóricas",
  "Identificación de complejidades Big O",
  "Sumatoria del caso promedio",
];

export default function Analisis() {
  const [tamanosTexto, setTamanosTexto] = useState(TAMANOS_INICIALES);
  const [nPersonal, setNPersonal] = useState("");
  const [datos, setDatos] = useState(null);
  const [escala, setEscala] = useState("linear");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);

  const ejecutar = useCallback(async (tamanos) => {
    setCargando(true);
    setError(null);
    try {
      setDatos(await obtenerBenchmark(tamanos));
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, []);

  // Primera carga con los tamaños por defecto.
  useEffect(() => {
    obtenerBenchmark(leerTamanos(TAMANOS_INICIALES, ""))
      .then(setDatos)
      .catch((e) => setError(e.message));
  }, []);

  function enviar(evento) {
    evento.preventDefault();
    try {
      ejecutar(leerTamanos(tamanosTexto, nPersonal));
    } catch (e) {
      setError(e.message);
    }
  }

  const filas = datos?.filas ?? [];
  const serie = filas.map((f) => ({
    n: entero(f.n),
    lineal: f.operaciones.linealPeor,
    binaria: f.operaciones.binariaPeor,
    total: f.operaciones.total,
    recursivo: f.operaciones.recursivo,
  }));

  const ejeY = {
    ...ejeProps,
    scale: escala,
    domain: escala === "log" ? [1, "auto"] : [0, "auto"],
    allowDataOverflow: escala === "log",
    tickFormatter: (v) => entero(v),
    width: 64,
  };

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Análisis de complejidad</h1>
          <p className="texto-suave">
            Se generan n pedidos en memoria y se cuentan las operaciones de cada algoritmo para ver cómo crecen.
          </p>
        </div>
      </header>

      <BannerActividad actividad={1} requisitos={REQUISITOS} />

      <form className="panel filtros" onSubmit={enviar}>
        <label className="etiqueta-campo">
          Tamaños n (separados por coma)
          <input className="campo" value={tamanosTexto} onChange={(e) => setTamanosTexto(e.target.value)} />
        </label>
        <label className="etiqueta-campo">
          n personalizado
          <input
            className="campo"
            type="number"
            min="1"
            max={N_MAXIMO}
            placeholder="Ej. 50000"
            value={nPersonal}
            onChange={(e) => setNPersonal(e.target.value)}
          />
        </label>
        <button className="boton boton-primario" disabled={cargando}>
          {cargando ? "Ejecutando…" : "Ejecutar benchmark"}
        </button>
      </form>

      {error && <div className="aviso aviso-error">{error}</div>}
      {!datos && !error && <p className="cargando">Ejecutando benchmark…</p>}

      {filas.length > 0 && (
        <>
          <div className="panel">
            <div className="panel-cabecera">
              <h2>Resultados</h2>
              <span className="texto-suave">Búsquedas en peor caso (código inexistente) y en un código al azar</span>
            </div>
            <div className="tabla-contenedor">
              <table className="tabla tabla-numeros">
                <thead>
                  <tr>
                    <th>n</th>
                    <th className="derecha">Lineal peor</th>
                    <th className="derecha">Lineal azar</th>
                    <th className="derecha">(n+1)/2</th>
                    <th className="derecha">Binaria peor</th>
                    <th className="derecha">⌊log₂ n⌋+1</th>
                    <th className="derecha">Total iterativo</th>
                    <th className="derecha">Recursivo</th>
                    <th className="derecha">Profundidad</th>
                    <th className="derecha">Lineal ops/n</th>
                    <th className="derecha">Binaria ops/log₂n</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((f) => (
                    <tr key={f.n}>
                      <td><strong>{entero(f.n)}</strong></td>
                      <td className="derecha">{entero(f.operaciones.linealPeor)}</td>
                      <td className="derecha">{entero(f.operaciones.linealAleatorio)}</td>
                      <td className="derecha texto-suave">{decimal(f.teorico.linealPromedio, 1)}</td>
                      <td className="derecha">{entero(f.operaciones.binariaPeor)}</td>
                      <td className="derecha texto-suave">{f.teorico.binaria}</td>
                      <td className="derecha">{entero(f.operaciones.total)}</td>
                      <td className="derecha">{entero(f.operaciones.recursivo)}</td>
                      <td className="derecha">{f.recursivoDetalle.profundidad}</td>
                      <td className="derecha">{decimal(f.razones.linealSobreN)}</td>
                      <td className="derecha">{decimal(f.razones.binariaSobreLog2N)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="fila-bigo">
              {Object.entries(datos.bigO).map(([alg, o]) => (
                <span key={alg} className="bigo">
                  <i style={{ background: SERIES[alg] }} />
                  {{ lineal: "Lineal", binaria: "Binaria", total: "Total", recursivo: "Recursivo" }[alg]}{" "}
                  <strong>{o}</strong>
                </span>
              ))}
            </div>
          </div>

          <div className="panel">
            <div className="panel-cabecera">
              <h2>Operaciones vs. n</h2>
              <div className="conmutador" role="group" aria-label="Escala del eje vertical">
                <button type="button" className={escala === "linear" ? "activo" : ""} onClick={() => setEscala("linear")}>
                  Escala lineal
                </button>
                <button type="button" className={escala === "log" ? "activo" : ""} onClick={() => setEscala("log")}>
                  Escala logarítmica
                </button>
              </div>
            </div>
            <div className="graficas-dos">
              <figure className="grafica-figura">
                <figcaption>Búsquedas (peor caso)</figcaption>
                <div className="grafica">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={serie} margin={{ top: 10, right: 80, bottom: 4, left: 0 }}>
                      <CartesianGrid stroke={REJILLA} vertical={false} />
                      <XAxis dataKey="n" {...ejeProps} />
                      <YAxis {...ejeY} />
                      <Tooltip {...tooltipProps} formatter={(v) => entero(v)} labelFormatter={(n) => `n = ${n}`} />
                      <Legend {...leyendaProps} />
                      <Line
                        name="Lineal O(n)"
                        dataKey="lineal"
                        stroke={SERIES.lineal}
                        strokeWidth={2}
                        dot={{ r: 4, fill: SERIES.lineal, strokeWidth: 2, stroke: "#fff" }}
                        activeDot={{ r: 6 }}
                        isAnimationActive={false}
                        label={etiquetaFinal("Lineal", serie.length)}
                      />
                      <Line
                        name="Binaria O(log n)"
                        dataKey="binaria"
                        stroke={SERIES.binaria}
                        strokeWidth={2}
                        strokeDasharray="7 4"
                        dot={{ r: 4, fill: SERIES.binaria, strokeWidth: 2, stroke: "#fff" }}
                        activeDot={{ r: 6 }}
                        isAnimationActive={false}
                        label={etiquetaFinal("Binaria", serie.length)}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </figure>
              <figure className="grafica-figura">
                <figcaption>Total de productos</figcaption>
                <div className="grafica">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={serie} margin={{ top: 10, right: 80, bottom: 4, left: 0 }}>
                      <CartesianGrid stroke={REJILLA} vertical={false} />
                      <XAxis dataKey="n" {...ejeProps} />
                      <YAxis {...ejeY} />
                      <Tooltip {...tooltipProps} formatter={(v) => entero(v)} labelFormatter={(n) => `n = ${n}`} />
                      <Legend {...leyendaProps} />
                      <Line
                        name="Iterativo (n)"
                        dataKey="total"
                        stroke={SERIES.total}
                        strokeWidth={2}
                        dot={{ r: 4, fill: SERIES.total, strokeWidth: 2, stroke: "#fff" }}
                        activeDot={{ r: 6 }}
                        isAnimationActive={false}
                        label={etiquetaFinal("Iterativo", serie.length)}
                      />
                      <Line
                        name="Recursivo (2n − 1 llamadas)"
                        dataKey="recursivo"
                        stroke={SERIES.recursivo}
                        strokeWidth={2}
                        strokeDasharray="7 4"
                        dot={{ r: 4, fill: SERIES.recursivo, strokeWidth: 2, stroke: "#fff" }}
                        activeDot={{ r: 6 }}
                        isAnimationActive={false}
                        label={etiquetaFinal("Recursivo", serie.length)}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </figure>
            </div>
            <p className="texto-suave nota-grafica">
              En escala lineal la binaria queda pegada al piso: casi no crece. En escala logarítmica las rectas de
              pendiente igual indican el mismo orden (O(n)); la binaria aparece casi plana.
            </p>
          </div>

          <Explicacion filas={filas} />
        </>
      )}
    </section>
  );
}

// ── Explicación con los números obtenidos ─────────────────────────
function Explicacion({ filas }) {
  const mayor = filas.at(-1);
  const menor = filas[0];
  const factor = mayor.n / menor.n;
  const n = mayor.n;
  const promedio = (n + 1) / 2;
  const veces = mayor.operaciones.linealPeor / mayor.operaciones.binariaPeor;
  const hayVarias = filas.length > 1;

  return (
    <div className="panel explicacion">
      <h2>¿Por qué O(n) y O(log n)? Explicación con estos resultados</h2>

      <article>
        <h3><i style={{ background: SERIES.lineal }} /> Búsqueda lineal — O(n)</h3>
        <p>
          En el <strong>peor caso</strong> (el código no existe) revisa todos los pedidos: con n = {entero(n)} hizo{" "}
          <strong>{entero(mayor.operaciones.linealPeor)}</strong> comparaciones, y la razón ops/n fue{" "}
          <strong>{decimal(mayor.razones.linealSobreN)}</strong> en todas las filas.
          {hayVarias && (
            <>
              {" "}Al pasar de n = {entero(menor.n)} a n = {entero(n)} (×{entero(factor)}), las comparaciones pasaron de{" "}
              {entero(menor.operaciones.linealPeor)} a {entero(mayor.operaciones.linealPeor)}: también ×{entero(factor)}.
              Crecen en la misma proporción que n.
            </>
          )}
        </p>
        <p>
          <strong>Caso promedio.</strong> Si el pedido buscado puede estar en cualquier posición i con la misma
          probabilidad, encontrarlo en la posición i cuesta i comparaciones. El promedio es:
        </p>
        <div className="formula-bloque">
          <span>(1 + 2 + 3 + … + n) / n</span>
          <span>= (Σ i, desde i = 1 hasta n) / n</span>
          <span>= [n(n + 1) / 2] / n</span>
          <span>= <strong>(n + 1) / 2</strong></span>
        </div>
        <p>
          Con n = {entero(n)}: ({entero(n)} + 1) / 2 = <strong>{decimal(promedio, 1)}</strong> comparaciones en
          promedio. La búsqueda al azar de esta ejecución hizo {entero(mayor.operaciones.linealAleatorio)} (es una
          sola muestra, puede caer entre 1 y n). Como (n + 1)/2 = ½·n + ½ y en Big O se descartan las constantes,
          el caso promedio también es <strong>O(n)</strong>.
        </p>
      </article>

      <article>
        <h3><i style={{ background: SERIES.binaria }} /> Búsqueda binaria — O(log n)</h3>
        <p>
          Cada comparación descarta la mitad de la lista: n → n/2 → n/4 → … → 1. Después de k pasos quedan n/2ᵏ
          elementos; se termina cuando n/2ᵏ = 1, es decir, k = log₂ n. Por eso el máximo es ⌊log₂ n⌋ + 1.
        </p>
        <p className="lista-numeros">
          {filas.map((f) => (
            <span key={f.n}>
              n = {entero(f.n)} → <strong>{f.operaciones.binariaPeor}</strong>
            </span>
          ))}
        </p>
        <p>
          Multiplicar n por 10 solo suma unas 3,3 comparaciones (log₂ 10 ≈ 3,32), y la razón ops/log₂ n se mantiene
          cerca de 1 ({decimal(mayor.razones.binariaSobreLog2N)} con n = {entero(n)}). Con n = {entero(n)} la lineal
          hizo {entero(mayor.operaciones.linealPeor)} comparaciones y la binaria {mayor.operaciones.binariaPeor}:{" "}
          <strong>{entero(Math.round(veces))} veces menos</strong>. El precio: la lista debe estar ordenada por código
          (por eso los pedidos se numeran en orden de llegada).
        </p>
      </article>

      <article>
        <h3><i style={{ background: SERIES.total }} /> Total de productos iterativo — O(n)</h3>
        <p>
          Hace una suma por pedido: Σ 1 (desde i = 1 hasta n) = n operaciones. Con n = {entero(n)} fueron{" "}
          <strong>{entero(mayor.operaciones.total)}</strong> (ops/n = {decimal(mayor.razones.totalSobreN)}). Cada pedido
          tiene como máximo 5 ítems, una constante, así que el trabajo por pedido es O(1) y el total O(n). Resultado de
          esta ejecución: {entero(mayor.totalUnidades)} unidades.
        </p>
      </article>

      <article>
        <h3><i style={{ background: SERIES.recursivo }} /> Total de productos recursivo — O(n)</h3>
        <p>
          Divide y vencerás: parte la lista en dos mitades, suma cada mitad recursivamente y combina.
          Recurrencia <strong>T(n) = 2·T(n/2) + O(1)</strong>. El árbol de llamadas tiene n hojas (una por pedido) y n − 1
          nodos internos: 1 + 2 + 4 + … + n ≈ <strong>2n − 1</strong> llamadas (suma de una progresión geométrica).
        </p>
        <p>
          Con n = {entero(n)}: {entero(mayor.recursivoDetalle.llamadas)} llamadas, {entero(mayor.recursivoDetalle.sumas)}{" "}
          sumas, ops/n = {decimal(mayor.razones.recursivoSobreN)} → sigue siendo <strong>O(n)</strong> (el 2 es una
          constante). La profundidad fue solo <strong>{mayor.recursivoDetalle.profundidad}</strong> niveles
          (⌈log₂ n⌉ + 1): una recursión que avanzara de uno en uno necesitaría {entero(n)} niveles y desbordaría la pila
          de JavaScript. Ambas versiones dieron el mismo total:{" "}
          {filas.every((f) => f.totalesCoinciden) ? "✓ coinciden en todas las filas" : "✗ hay diferencias"}.
        </p>
      </article>
    </div>
  );
}
