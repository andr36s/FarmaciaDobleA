// ── Predicción de pedidos con regresión lineal ───────────────────

import { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Scatter,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";
import Tarjeta from "../components/Tarjeta.jsx";
import { obtenerRegresion } from "../api/cliente.js";
import { SERIES, TINTA, TEXTO_SUAVE, REJILLA, ejeProps, tooltipProps, leyendaProps } from "../utils/graficas.js";
import BannerActividad from "../components/BannerActividad.jsx";

const X_HOY = 29;
const decimal = (v, d = 2) => Number(v).toLocaleString("es-CO", { maximumFractionDigits: d });

/** "2026-10-01" → "mié 1 oct" (se fija la hora al mediodía para evitar saltos de zona horaria). */
const fechaLarga = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short" });

// Requisitos de la Actividad 1 que se cumplen en esta página.
const REQUISITOS = [
  "Regresión lineal por mínimos cuadrados",
  "Coeficiente R²",
  "Predicción a 2, 5 y 7 días",
];

export default function Prediccion() {
  const [diasTexto, setDiasTexto] = useState("2, 5, 7");
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);

  const calcular = useCallback(async (dias) => {
    setError(null);
    try {
      setDatos(await obtenerRegresion(dias));
    } catch (e) {
      setError(e.message);
    }
  }, []);

  // Primera carga: hoy + 2, 5 y 7 días.
  useEffect(() => {
    obtenerRegresion([2, 5, 7])
      .then(setDatos)
      .catch((e) => setError(e.message));
  }, []);

  function enviar(evento) {
    evento.preventDefault();
    const dias = diasTexto.split(",").map((t) => Number(t.trim())).filter((v) => !Number.isNaN(v));
    calcular(dias);
  }

  if (!datos) {
    return (
      <section>
        <Encabezado />
        {error ? <div className="aviso aviso-error">{error}</div> : <p className="cargando">Calculando regresión…</p>}
      </section>
    );
  }

  const { m, b, r2, puntos, predicciones } = datos;
  const xMax = Math.max(X_HOY, ...predicciones.map((p) => p.x));
  // La recta se dibuja con dos puntos: el primer día y el último predicho.
  const recta = [
    { x: 0, recta: +(b).toFixed(1) },
    { x: xMax, recta: +(m * xMax + b).toFixed(1) },
  ];
  const historicos = puntos.map((p) => ({ x: p.x, historico: p.y, fecha: p.fecha }));
  const futuros = predicciones.map((p) => ({ x: p.x, prediccion: p.pedidosEstimados, fecha: p.fecha }));
  // Fecha de cualquier x (incluso días sin dato): la fecha de x = 0 más x días.
  const fechaDeX = (x) => {
    const f = new Date(`${puntos[0].fecha}T12:00:00`);
    f.setDate(f.getDate() + x);
    return f.toLocaleDateString("es-CO", { day: "numeric", month: "short" });
  };
  const ecuacion = `y = ${decimal(m)}x ${b >= 0 ? "+" : "−"} ${decimal(Math.abs(b))}`;
  const ultimaPrediccion = predicciones.at(-1);

  return (
    <section>
      <Encabezado />

      <div className="grid-tarjetas">
        <Tarjeta titulo="Ecuación" valor={ecuacion} detalle="x = día (0 = hace 29 días, 29 = hoy)" icono="📐" />
        <Tarjeta titulo="R² (ajuste)" valor={`${decimal(r2 * 100, 1)} %`} detalle="variación explicada por la recta" icono="🎯" color="azul" />
        <Tarjeta titulo="Tendencia" valor={`${m >= 0 ? "+" : ""}${decimal(m)} / día`} detalle="pedidos más cada día" icono="📈" color="verde-oscuro" />
        {ultimaPrediccion && (
          <Tarjeta
            titulo={`Dentro de ${ultimaPrediccion.dias} días`}
            valor={`≈ ${Math.round(ultimaPrediccion.pedidosEstimados)} pedidos`}
            detalle={fechaLarga(ultimaPrediccion.fecha)}
            icono="🔮"
            color="ambar"
          />
        )}
      </div>

      <form className="panel filtros" onSubmit={enviar}>
        <label className="etiqueta-campo">
          Días a predecir desde hoy (separados por coma)
          <input className="campo" value={diasTexto} onChange={(e) => setDiasTexto(e.target.value)} />
        </label>
        <button className="boton boton-primario">Predecir</button>
      </form>
      {error && <div className="aviso aviso-error">{error}</div>}

      <div className="panel">
        <div className="panel-cabecera">
          <h2>Pedidos por día y recta de regresión</h2>
          <span className="texto-suave">Últimos 30 días + predicciones</span>
        </div>
        <div className="grafica grafica-alta">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart margin={{ top: 20, right: 24, bottom: 4, left: 0 }}>
              <CartesianGrid stroke={REJILLA} vertical={false} />
              <XAxis
                type="number"
                dataKey="x"
                domain={[0, xMax]}
                allowDecimals={false}
                tickCount={8}
                {...ejeProps}
                tickFormatter={fechaDeX}
              />
              <YAxis {...ejeProps} width={44} domain={[0, "auto"]} />
              <Tooltip
                {...tooltipProps}
                labelFormatter={(x) => `${fechaDeX(x)} (x = ${x})`}
                formatter={(v, nombre) => [`${decimal(v, 1)} pedidos`, nombre]}
              />
              <Legend {...leyendaProps} iconType="circle" />
              <ReferenceLine
                x={X_HOY}
                stroke={TEXTO_SUAVE}
                strokeDasharray="4 4"
                label={{ value: "Hoy", position: "top", fill: TEXTO_SUAVE, fontSize: 12 }}
              />
              <Line
                data={recta}
                dataKey="recta"
                name={`Recta ${ecuacion}`}
                stroke={TINTA}
                strokeWidth={2}
                strokeDasharray="6 4"
                dot={false}
                activeDot={false}
                legendType="plainline"
                isAnimationActive={false}
              />
              <Scatter
                data={historicos}
                dataKey="historico"
                name="Pedidos reales"
                fill={SERIES.total}
                isAnimationActive={false}
              />
              <Scatter
                data={futuros}
                dataKey="prediccion"
                name="Predicción"
                fill={SERIES.recursivo}
                shape="diamond"
                legendType="diamond"
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="graficas-dos">
        <div className="panel">
          <h2>Predicciones</h2>
          <table className="tabla tabla-numeros">
            <thead>
              <tr>
                <th>Desde hoy</th>
                <th>Fecha</th>
                <th className="derecha">x</th>
                <th className="derecha">y = m·x + b</th>
                <th className="derecha">Pedidos</th>
              </tr>
            </thead>
            <tbody>
              {predicciones.map((p) => (
                <tr key={p.dias}>
                  <td><strong>+{p.dias} días</strong></td>
                  <td>{fechaLarga(p.fecha)}</td>
                  <td className="derecha">{p.x}</td>
                  <td className="derecha texto-suave">
                    {decimal(m)}·{p.x} + {decimal(b)} = {decimal(p.pedidosEstimados, 1)}
                  </td>
                  <td className="derecha"><strong>≈ {Math.round(p.pedidosEstimados)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="panel explicacion">
          <h2>¿Cómo se interpreta?</h2>
          <p>
            La recta de <strong>mínimos cuadrados</strong> es la que hace más pequeña la suma de los errores al
            cuadrado Σ(yᵢ − ŷᵢ)² entre los pedidos reales y los que predice.
          </p>
          <div className="formula-bloque">
            <span>m = (n·Σxy − Σx·Σy) / (n·Σx² − (Σx)²) = <strong>{decimal(m, 4)}</strong></span>
            <span>b = (Σy − m·Σx) / n = <strong>{decimal(b, 4)}</strong></span>
            <span>R² = 1 − SSres / SStot = <strong>{decimal(r2, 4)}</strong></span>
          </div>
          <p>
            <strong>m = {decimal(m)}</strong>: cada día la farmacia recibe en promedio {decimal(m)} pedidos más que el día
            anterior. <strong>b = {decimal(b)}</strong>: los pedidos estimados hace 29 días (x = 0).{" "}
            <strong>R² = {decimal(r2 * 100, 1)} %</strong>: esa proporción de la variación diaria la explica la
            tendencia; el resto es variación aleatoria.
          </p>
          <p className="texto-suave">
            La predicción supone que la tendencia se mantiene; es más confiable a pocos días que a muchos. El día de hoy
            puede estar incompleto si aún no termina la jornada.
          </p>
        </div>
      </div>

      {datos.simpleStatistics && <ComparacionSimpleStatistics manual={datos} ss={datos.simpleStatistics} />}

      <details className="panel detalles">
        <summary>Ver los 30 puntos históricos y el error de cada uno</summary>
        <div className="tabla-contenedor tabla-scroll">
          <table className="tabla tabla-compacta tabla-numeros">
            <thead>
              <tr>
                <th className="derecha">x</th>
                <th>Fecha</th>
                <th className="derecha">Real</th>
                <th className="derecha">Recta</th>
                <th className="derecha">Error</th>
              </tr>
            </thead>
            <tbody>
              {puntos.map((p) => (
                <tr key={p.x}>
                  <td className="derecha">{p.x}</td>
                  <td>{fechaLarga(p.fecha)}</td>
                  <td className="derecha">{p.y}</td>
                  <td className="derecha">{decimal(p.ajustado, 1)}</td>
                  <td className="derecha texto-suave">{decimal(p.y - p.ajustado, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

/**
 * Proyecto final: la misma predicción de demanda con Simple Statistics
 * (linearRegression + rSquared), al lado de la versión hecha a mano.
 * Si coinciden, una valida a la otra.
 */
function ComparacionSimpleStatistics({ manual, ss }) {
  const filas = [
    ["Pendiente m", manual.m, ss.m, ss.comparacion.diferencias.m],
    ["Intercepto b", manual.b, ss.b, ss.comparacion.diferencias.b],
    ["R²", manual.r2, ss.r2, ss.comparacion.diferencias.r2],
  ];
  return (
    <div className="panel">
      <div className="panel-cabecera">
        <h2>Demanda con Simple Statistics</h2>
        <span className={ss.comparacion.coinciden ? "insignia insignia-procesada" : "insignia insignia-rechazada"}>
          {ss.comparacion.coinciden ? "✔ Coincide con la versión a mano" : "✘ No coincide"}
        </span>
      </div>
      <p className="texto-suave">
        La librería <strong>simple-statistics</strong> ajusta la misma recta con <code>linearRegression</code> y mide el
        ajuste con <code>rSquared</code>. Comparar las dos versiones demuestra que la fórmula hecha a mano está bien
        aplicada. Las diferencias diminutas vienen solo del redondeo a 4 decimales de la versión a mano.
      </p>
      <div className="graficas-dos">
        <table className="tabla tabla-numeros">
          <thead>
            <tr>
              <th>Valor</th>
              <th className="derecha">A mano</th>
              <th className="derecha">Simple Statistics</th>
              <th className="derecha">Diferencia</th>
            </tr>
          </thead>
          <tbody>
            {filas.map(([nombre, a, b, d]) => (
              <tr key={nombre}>
                <td>{nombre}</td>
                <td className="derecha">{decimal(a, 4)}</td>
                <td className="derecha">{decimal(b, 4)}</td>
                <td className="derecha texto-suave">{decimal(d, 6)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table className="tabla tabla-numeros">
          <thead>
            <tr>
              <th>Desde hoy</th>
              <th className="derecha">A mano</th>
              <th className="derecha">Simple Statistics</th>
            </tr>
          </thead>
          <tbody>
            {ss.predicciones.map((p, i) => (
              <tr key={p.dias}>
                <td>+{p.dias} días</td>
                <td className="derecha">{decimal(manual.predicciones[i]?.pedidosEstimados, 1)}</td>
                <td className="derecha">{decimal(p.pedidosEstimados, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Encabezado() {
  return (
    <>
      <header className="encabezado">
        <div>
          <h1>Predicción de pedidos</h1>
          <p className="texto-suave">Regresión lineal sobre los pedidos de los últimos 30 días.</p>
        </div>
      </header>
      <BannerActividad actividad={1} requisitos={REQUISITOS} />
    </>
  );
}
