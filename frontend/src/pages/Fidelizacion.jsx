// ── Fidelización: progresión aritmética de los pedidos de un cliente ──

import { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { obtenerProgresion } from "../api/cliente.js";
import { entero } from "../utils/formato.js";
import { SERIES, TEXTO_SUAVE, REJILLA, ejeProps, tooltipProps } from "../utils/graficas.js";
import BannerActividad from "../components/BannerActividad.jsx";

const SEMANAS_POR_MES = 52 / 12; // ≈ 4,33
const meses = (semanas) => (semanas / SEMANAS_POR_MES).toLocaleString("es-CO", { maximumFractionDigits: 1 });

// Requisitos de la Actividad 1 que se cumplen en esta página.
const REQUISITOS = [
  "Progresión aritmética aₙ = a₁ + (n-1)d",
  "Cálculo de semana para cada umbral",
  "Sumatoria Sₙ = n/2 × (a₁ + aₙ)",
  "Descuentos por umbral (5 %, 10 %, 15 %) y comparación con el acumulado",
];

export default function Fidelizacion() {
  const [a1, setA1] = useState("2");
  const [d, setD] = useState("2");
  const [limitesTexto, setLimitesTexto] = useState("42, 72, 120");
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);

  const calcular = useCallback(async (parametros) => {
    setError(null);
    try {
      setDatos(await obtenerProgresion(parametros));
    } catch (e) {
      setError(e.message);
    }
  }, []);

  // Primera carga con el caso del enunciado.
  useEffect(() => {
    obtenerProgresion({ a1: 2, d: 2, limites: [42, 72, 120] })
      .then(setDatos)
      .catch((e) => setError(e.message));
  }, []);

  function enviar(evento) {
    evento.preventDefault();
    const limites = limitesTexto.split(",").map((t) => Number(t.trim())).filter((v) => !Number.isNaN(v));
    calcular({ a1: Number(a1), d: Number(d), limites });
  }

  // Semanas donde el término alcanza cada límite (para resaltar barras y filas).
  const semanasMeta = new Map(datos?.beneficios.map((b) => [b.semanaTermino, b]) ?? []);

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Programa de fidelización</h1>
          <p className="texto-suave">
            Un cliente empieza pidiendo a₁ productos y cada semana pide d más. ¿Cuándo llega a cada límite de descuento?
          </p>
        </div>
      </header>

      <BannerActividad actividad={1} requisitos={REQUISITOS} />

      <form className="panel filtros" onSubmit={enviar}>
        <label className="etiqueta-campo">
          a₁ (productos semana 1)
          <input className="campo" type="number" min="0.1" step="any" value={a1} onChange={(e) => setA1(e.target.value)} />
        </label>
        <label className="etiqueta-campo">
          d (aumento por semana)
          <input className="campo" type="number" min="0.1" step="any" value={d} onChange={(e) => setD(e.target.value)} />
        </label>
        <label className="etiqueta-campo">
          Límites de productos
          <input className="campo" value={limitesTexto} onChange={(e) => setLimitesTexto(e.target.value)} />
        </label>
        <button className="boton boton-primario">Calcular</button>
      </form>

      {error && <div className="aviso aviso-error">{error}</div>}
      {!datos && !error && <p className="cargando">Calculando progresión…</p>}

      {datos && (
        <>
          <div className="beneficios">
            {datos.beneficios.map((b) => (
              <div key={b.limite} className="beneficio">
                <span className="beneficio-descuento">{b.descuento} %</span>
                <span className="texto-suave">de descuento al pedir</span>
                <strong>{entero(b.limite)} productos en una semana</strong>
                <span className="beneficio-semana">
                  Semana <strong>{b.semanaTermino}</strong> · ≈ {meses(b.semanaTermino)} meses
                </span>
                <code className="beneficio-formula">{b.formula}</code>
                <span className="texto-suave">
                  Por acumulado ({entero(b.limite)} en total) llegaría en la semana {b.semanaAcumulado}.
                </span>
              </div>
            ))}
          </div>

          <div className="panel">
            <div className="panel-cabecera">
              <h2>Fórmulas</h2>
            </div>
            <div className="formulas">
              <div className="formula-bloque">
                <span className="texto-suave">Término n (productos de la semana n)</span>
                <span><strong>{datos.formulaTermino}</strong></span>
              </div>
              <div className="formula-bloque">
                <span className="texto-suave">Semana en que se alcanza el límite L</span>
                <span>aₙ ≥ L ⟹ <strong>n = ⌈(L − a₁) / d⌉ + 1</strong></span>
              </div>
              <div className="formula-bloque">
                <span className="texto-suave">Acumulado hasta la semana n (sumatoria)</span>
                <span><strong>Sₙ = n·(a₁ + aₙ) / 2</strong></span>
              </div>
            </div>
          </div>

          <div className="graficas-dos">
            <div className="panel">
              <h2>Productos por semana (aₙ)</h2>
              <p className="texto-suave">Las líneas marcan cada límite; la barra oscura es la semana en que se alcanza.</p>
              <div className="grafica">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={datos.tabla} margin={{ top: 16, right: 64, bottom: 4, left: 0 }} barCategoryGap={1}>
                    <CartesianGrid stroke={REJILLA} vertical={false} />
                    <XAxis dataKey="semana" {...ejeProps} interval="preserveStartEnd" minTickGap={16} />
                    <YAxis {...ejeProps} width={48} />
                    <Tooltip
                      {...tooltipProps}
                      cursor={{ fill: "rgb(19 146 94 / 8%)" }}
                      labelFormatter={(s) => `Semana ${s}`}
                      formatter={(v) => [`${entero(v)} productos`, "Pedido de la semana"]}
                    />
                    {datos.beneficios.map((b) => (
                      <ReferenceLine
                        key={b.limite}
                        y={b.limite}
                        stroke={TEXTO_SUAVE}
                        strokeDasharray="4 4"
                        label={{ value: `${b.limite} → ${b.descuento} %`, position: "right", fill: TEXTO_SUAVE, fontSize: 12 }}
                      />
                    ))}
                    <Bar dataKey="termino" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                      {datos.tabla.map((fila) => (
                        <Cell key={fila.semana} fill={semanasMeta.has(fila.semana) ? "#0a3a2a" : SERIES.binaria} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="panel">
              <h2>Productos acumulados (Sₙ)</h2>
              <p className="texto-suave">Si el descuento se midiera por acumulado, los límites se alcanzarían mucho antes.</p>
              <div className="grafica">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={datos.tabla} margin={{ top: 16, right: 64, bottom: 4, left: 0 }}>
                    <CartesianGrid stroke={REJILLA} vertical={false} />
                    <XAxis dataKey="semana" {...ejeProps} interval="preserveStartEnd" minTickGap={16} />
                    <YAxis {...ejeProps} width={56} tickFormatter={(v) => entero(v)} />
                    <Tooltip
                      {...tooltipProps}
                      labelFormatter={(s) => `Semana ${s}`}
                      formatter={(v) => [`${entero(v)} productos`, "Acumulado"]}
                    />
                    {datos.beneficios.map((b, i) => (
                      <ReferenceLine
                        key={b.limite}
                        x={b.semanaAcumulado}
                        stroke={TEXTO_SUAVE}
                        strokeDasharray="4 4"
                        // Las semanas quedan muy juntas: cada etiqueta baja un renglón para no encimarse.
                        label={({ viewBox }) => (
                          <text x={viewBox.x + 5} y={viewBox.y + 14 + i * 16} fill={TEXTO_SUAVE} fontSize={12}>
                            {`${b.limite} (sem. ${b.semanaAcumulado})`}
                          </text>
                        )}
                      />
                    ))}
                    <Line
                      dataKey="acumulado"
                      stroke={SERIES.total}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 5 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="graficas-dos">
            <div className="panel">
              <h2>Tabla semana a semana</h2>
              <div className="tabla-contenedor tabla-scroll">
                <table className="tabla tabla-compacta tabla-numeros">
                  <thead>
                    <tr>
                      <th>Semana</th>
                      <th className="derecha">aₙ</th>
                      <th className="derecha">Sₙ</th>
                      <th>Beneficio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {datos.tabla.map((f) => {
                      const meta = semanasMeta.get(f.semana);
                      return (
                        <tr key={f.semana} className={meta ? "fila-activa" : ""}>
                          <td>{f.semana}</td>
                          <td className="derecha">{entero(f.termino)}</td>
                          <td className="derecha">{entero(f.acumulado)}</td>
                          <td>{meta ? `🎁 ${meta.descuento} % (llega a ${meta.limite})` : ""}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {datos.tablaRecortada && <p className="texto-suave">La tabla se muestra hasta la semana 520 (10 años).</p>}
            </div>

            <Conclusion datos={datos} />
          </div>
        </>
      )}
    </section>
  );
}

function Conclusion({ datos }) {
  const [primero] = datos.beneficios;
  const ultimo = datos.beneficios.at(-1);
  return (
    <div className="panel explicacion">
      <h2>Conclusión para la farmacia</h2>
      <p>
        Con a₁ = {datos.a1} y d = {datos.d}, el cliente pide{" "}
        {datos.beneficios.map((b, i) => (
          <span key={b.limite}>
            {i > 0 && (i === datos.beneficios.length - 1 ? " y " : ", ")}
            <strong>{b.limite}</strong> productos en la semana <strong>{b.semanaTermino}</strong> (≈ {meses(b.semanaTermino)} meses)
          </span>
        ))}
        .
      </p>
      <p>
        Medido <strong>por semana</strong>, el primer descuento ({primero.descuento} %) llega cerca de los{" "}
        {meses(primero.semanaTermino)} meses y el último ({ultimo.descuento} %) cerca de los {meses(ultimo.semanaTermino)}{" "}
        meses: los niveles premian un crecimiento sostenido y están bien espaciados, así que el programa de fidelización
        es viable y motiva al cliente a seguir comprando.
      </p>
      <p>
        Medido <strong>por acumulado</strong>, los mismos límites se alcanzarían en las semanas{" "}
        {datos.beneficios.map((b) => b.semanaAcumulado).join(", ")}: casi de inmediato, lo que regalaría descuentos a
        clientes que apenas empiezan. Por eso se recomienda usar el pedido semanal (aₙ) como criterio.
      </p>
      <p className="texto-suave">
        Cada semana se calcula con una fórmula cerrada, O(1), sin recorrer las semanas anteriores.
      </p>
    </div>
  );
}
