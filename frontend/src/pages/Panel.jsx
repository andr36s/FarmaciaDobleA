// ── Panel: todo el sistema en una vista ──────────────────────────
// Dueño: Solorzano. Admin: completo. Empleado: vista operativa (ventas,
// alertas y despacho); el backend decide qué datos envía según el rol.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { obtenerResumenPanel } from "../api/inteligencia.js";
import Tarjeta from "../components/Tarjeta.jsx";
import { pesos, entero, km } from "../utils/formato.js";
import { REJILLA, ejeProps, tooltipProps } from "../utils/graficas.js";

const pct = (v) => `${(v * 100).toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;
const TIPOS = {
  POSIBLE_FRAUDE: "Ráfaga",
  HASH_INVALIDO: "Hash inválido",
  LIMITE_HORARIO: "Límite horario",
  IA_FRAUDE: "IA: fraude",
  ATIPICO_MONTO: "Monto atípico",
  ANULACIONES_EXCESIVAS: "Anulaciones",
};

export default function Panel() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    obtenerResumenPanel()
      .then(setDatos)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="aviso aviso-error">{error}</div>;
  if (!datos) return <p className="cargando">Cargando panel…</p>;
  const { ventas, alertas, despacho } = datos;
  const esAdmin = datos.rol === "admin";

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Panel</h1>
          <p className="texto-suave">{esAdmin ? "Vista completa del sistema." : "Vista operativa del día."}</p>
        </div>
      </header>

      <div className="grid-tarjetas grid-5">
        <Tarjeta titulo="Ventas de hoy" valor={pesos(ventas.hoy.valor)} detalle={`${entero(ventas.hoy.pedidos)} pedidos`} icono="💵" />
        <Tarjeta titulo="Últimos 7 días" valor={pesos(ventas.semana.valor)} detalle={`${entero(ventas.semana.pedidos)} pedidos`} icono="📅" color="azul" />
        <Tarjeta titulo="Alertas abiertas" valor={entero(alertas.abiertas)} detalle={`+ ${alertas.perfiles} de perfiles`} icono="🚨" color="rojo" />
        <Tarjeta titulo="En cola" valor={entero(despacho.enCola)} detalle={`${entero(despacho.entregas)} entregas · ${km(despacho.kmAcumulados)}`} icono="🛵" color="ambar" />
      </div>

      <div className="graficas-dos">
        <div className="panel">
          <h2>Ventas por día (7 días)</h2>
          <div className="grafica">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ventas.porDia} margin={{ top: 10, right: 10, bottom: 4, left: 10 }}>
                <CartesianGrid stroke={REJILLA} vertical={false} />
                <XAxis dataKey="fecha" {...ejeProps} tickFormatter={(f) => f.slice(5)} />
                <YAxis {...ejeProps} tickFormatter={(v) => `${Math.round(v / 1000)} mil`} width={70} />
                <Tooltip {...tooltipProps} formatter={(v) => pesos(v)} />
                <Bar dataKey="valor" name="Ventas" fill="#13925e" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <h2>Por canal</h2>
          <ul className="items">
            {ventas.porCanal.map((c) => (
              <li key={c.canal}>
                <span style={{ textTransform: "capitalize" }}>{c.canal}</span>
                <span>
                  {pesos(c.valor)} · {entero(c.pedidos)} pedidos
                </span>
              </li>
            ))}
          </ul>
          <h2 style={{ marginTop: "1rem" }}>Alertas abiertas por tipo</h2>
          <ul className="items">
            {Object.entries(alertas.porTipo).map(([tipo, n]) => (
              <li key={tipo}>
                {TIPOS[tipo] ?? tipo} <span>{entero(n)}</span>
              </li>
            ))}
          </ul>
          <Link to="/seguridad" className="chip-pagina">Ver en Seguridad →</Link>
        </div>
      </div>

      {esAdmin && (
        <div className="graficas-dos">
          <div className="panel">
            <div className="panel-cabecera">
              <h2>Modelo de IA</h2>
              <Link to="/modelo-ia" className="chip-pagina">Abrir →</Link>
            </div>
            {datos.modelo ? (
              <ul className="items">
                <li>Accuracy <span>{pct(datos.modelo.accuracy)}</span></li>
                <li>Recall <span>{pct(datos.modelo.recall)}</span></li>
                <li>F1 <span>{pct(datos.modelo.f1)}</span></li>
                <li>Clasificadas <span>{entero(datos.clasificadas.clasificadas)} de {entero(datos.clasificadas.total)}</span></li>
              </ul>
            ) : (
              <p className="texto-suave">El servicio de IA está apagado.</p>
            )}
          </div>

          <div className="panel">
            <div className="panel-cabecera">
              <h2>Calidad de datos</h2>
              <Link to="/calidad" className="chip-pagina">Abrir →</Link>
            </div>
            <ul className="items">
              {datos.calidad.map((c) => (
                <li key={c.modulo}>
                  <span style={{ textTransform: "capitalize" }}>{c.modulo}</span>
                  <span>
                    {pct(c.validos / Math.max(c.total, 1))} válidos
                    {c.rechazados > 0 && ` · ${c.rechazados} por revisar`}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="panel">
            <div className="panel-cabecera">
              <h2>Último benchmark</h2>
              <Link to="/benchmark" className="chip-pagina">Abrir →</Link>
            </div>
            {datos.benchmark.ultimo ? (
              <ul className="items">
                {datos.benchmark.ultimo.filas.map((f) => (
                  <li key={f.algoritmo}>
                    {f.nombre} <span>{f.omitido ? "omitido" : `${f.ms} ms`} (n = {entero(f.n)})</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="texto-suave">Aún no se ha corrido desde que arrancó el servidor.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
