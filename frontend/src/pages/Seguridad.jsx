// ── Seguridad: dashboard de anomalías ────────────────────────────
// Resume lo que detectaron las reglas de fraude en el periodo elegido y
// permite marcar cada anomalía como revisada o descartada.

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import Tarjeta from "../components/Tarjeta.jsx";
import { obtenerEstadisticasTxn, obtenerAnomalias, cambiarEstadoAnomalia } from "../api/cliente.js";
import { pesos, entero, fechaCorta } from "../utils/formato.js";
import { SERIES, REJILLA, ejeProps, tooltipProps, leyendaProps } from "../utils/graficas.js";
import { ESTADOS_ANOMALIA, TIPOS_ANOMALIA, explicarAnomalia } from "../utils/fraude.js";
import BannerActividad from "../components/BannerActividad.jsx";

// Colores de la paleta validada de graficas.js.
const COLOR_ANOMALIAS = SERIES.lineal; // ámbar = alerta
const COLOR_METODO = {
  Tarjeta: SERIES.total, // azul
  Efectivo: SERIES.binaria, // verde
  Nequi: SERIES.recursivo, // magenta
  Daviplata: SERIES.lineal, // ámbar
};
const COLORES_EXTRA = Object.values(SERIES); // para métodos fuera de la lista

const PERIODOS = [
  { valor: "hoy", texto: "Hoy", dias: 1 },
  { valor: "semana", texto: "Esta semana", dias: 7 },
  { valor: "mes", texto: "Este mes", dias: 30 },
];

/** "AAAA-MM-DD" en hora local. */
function diaISO(fecha) {
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

/** Rango del periodo: hoy, últimos 7 días o últimos 30 días (incluido hoy). */
function rangoDe(periodo) {
  const { dias } = PERIODOS.find((p) => p.valor === periodo);
  const hoy = new Date();
  const desde = new Date(hoy);
  desde.setDate(hoy.getDate() - (dias - 1));
  return { desde: diaISO(desde), hasta: diaISO(hoy) };
}

/** "2026-09-30" → "30 sept" (al mediodía para evitar saltos de zona horaria). */
const diaCorto = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "short" });

// Requisitos de la Actividad 3 que se cumplen en esta página.
const REQUISITOS = [
  "Dashboard con estadísticas agregadas",
  "Filtro por periodo (hoy, semana, mes)",
  "Visualización de anomalías por hora",
  "Usuarios afectados y anomalías por usuario",
  "Límites por franja horaria (mañana 10, tarde 6, noche 3)",
];

export default function Seguridad() {
  const [periodo, setPeriodo] = useState("semana");
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const rango = useMemo(() => rangoDe(periodo), [periodo]);

  useEffect(() => {
    let activo = true;
    obtenerEstadisticasTxn(rango)
      .then((d) => {
        if (!activo) return;
        // Hora de la consulta: el acumulado de "Hoy" se dibuja hasta esa hora.
        setDatos({ ...d, horaConsulta: new Date().getHours() });
        setError(null);
      })
      .catch((e) => activo && setError(e.message));
    return () => {
      activo = false;
    };
  }, [rango]);

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Seguridad</h1>
          <p className="texto-suave">
            Anomalías detectadas por hash, ventana deslizante y límites horarios ·{" "}
            {rango.desde === rango.hasta ? diaCorto(rango.hasta) : `${diaCorto(rango.desde)} – ${diaCorto(rango.hasta)}`}
          </p>
        </div>
        <div className="conmutador" role="tablist" aria-label="Periodo">
          {PERIODOS.map((p) => (
            <button
              key={p.valor}
              role="tab"
              aria-selected={periodo === p.valor}
              className={periodo === p.valor ? "activo" : ""}
              onClick={() => setPeriodo(p.valor)}
            >
              {p.texto}
            </button>
          ))}
        </div>
      </header>

      <BannerActividad actividad={3} requisitos={REQUISITOS} />

      {error && <div className="aviso aviso-error">{error}</div>}
      {!datos && !error && <p className="cargando">Cargando estadísticas…</p>}

      {datos && (
        <>
          <Metricas datos={datos} />

          <div className="graficas-dos">
            <GraficaPorHora horas={datos.porPeriodo.horas} />
            <GraficaEvolucion datos={datos} periodo={periodo} rango={rango} />
          </div>

          <GraficaMetodos metodos={datos.metodosPago} />
          <TablaAnomalias rango={rango} />
        </>
      )}
    </section>
  );
}

// ── Tarjetas ──
function Metricas({ datos }) {
  const { totales, anomalias, porcentajeSospechosas } = datos;
  return (
    <div className="grid-tarjetas grid-5">
      <Tarjeta
        titulo="Transacciones"
        valor={entero(totales.transacciones)}
        detalle={`${pesos(totales.valorTotal)} procesados`}
        icono="💳"
      />
      <Tarjeta
        titulo="Anomalías"
        valor={entero(anomalias.total)}
        detalle={`${entero(anomalias.porEstado.abierta ?? 0)} abiertas`}
        icono="🚨"
        color="rojo"
      />
      <Tarjeta
        titulo="% con anomalía"
        valor={`${entero(porcentajeSospechosas)} %`}
        detalle={`${entero(anomalias.transaccionesConAnomalia)} de ${entero(totales.transacciones)} transacciones`}
        icono="📊"
        color="ambar"
      />
      <Tarjeta
        titulo="Usuarios afectados"
        valor={entero(anomalias.usuariosAfectados)}
        detalle={`de ${entero(datos.usuariosActivos.total)} usuarios activos`}
        icono="👤"
        color="azul"
      />
      <Tarjeta
        titulo="Valor sospechoso"
        valor={pesos(totales.valorSospechoso)}
        detalle="suma de sospechosas y rechazadas"
        icono="💰"
        color="verde-oscuro"
      />
    </div>
  );
}

// ── Barras: anomalías según la hora en que ocurrió el pago ──
function GraficaPorHora({ horas }) {
  const hayDatos = horas.some((h) => h.anomalias > 0);
  const data = horas.map((h) => ({ ...h, etiqueta: `${String(h.hora).padStart(2, "0")}h` }));

  return (
    <div className="panel">
      <div className="panel-cabecera">
        <h2>Anomalías por hora del día</h2>
        <span className="texto-suave">Según la hora de la transacción</span>
      </div>
      {hayDatos ? (
        <div className="grafica">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
              <CartesianGrid stroke={REJILLA} vertical={false} />
              <XAxis dataKey="etiqueta" {...ejeProps} interval={2} />
              <YAxis {...ejeProps} allowDecimals={false} width={40} />
              <Tooltip
                {...tooltipProps}
                cursor={{ fill: REJILLA, opacity: 0.5 }}
                labelFormatter={(e) => `De ${e.replace("h", ":00")} a ${e.replace("h", ":59")}`}
                formatter={(v, _n, item) => [
                  `${v} anomalías · ${item.payload.transacciones} transacciones`,
                  "En esa hora",
                ]}
              />
              <Bar dataKey="anomalias" name="Anomalías" fill={COLOR_ANOMALIAS} radius={[4, 4, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="vacio">No hay anomalías en este periodo.</p>
      )}
    </div>
  );
}

// ── Línea: por día (semana/mes) o acumulado por hora (hoy) ──
function GraficaEvolucion({ datos, periodo, rango }) {
  const esHoy = periodo === "hoy";
  let data;
  if (esHoy) {
    // Acumulado a lo largo del día, hasta la hora de la consulta.
    let acumulado = 0;
    data = datos.porPeriodo.horas
      .filter((h) => h.hora <= datos.horaConsulta)
      .map((h) => ({ etiqueta: `${String(h.hora).padStart(2, "0")}:00`, anomalias: (acumulado += h.anomalias) }));
  } else {
    // Un punto por día del rango, con 0 en los días sin datos.
    const porDia = Object.fromEntries(datos.porPeriodo.dias.map((d) => [d.fecha, d]));
    data = [];
    const cursor = new Date(`${rango.desde}T12:00:00`);
    const fin = new Date(`${rango.hasta}T12:00:00`);
    while (cursor <= fin) {
      const iso = diaISO(cursor);
      data.push({ etiqueta: diaCorto(iso), anomalias: porDia[iso]?.anomalias ?? 0, transacciones: porDia[iso]?.transacciones ?? 0 });
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  return (
    <div className="panel">
      <div className="panel-cabecera">
        <h2>Evolución de anomalías</h2>
        <span className="texto-suave">{esHoy ? "Acumuladas durante el día" : "Anomalías por día"}</span>
      </div>
      <div className="grafica">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
            <CartesianGrid stroke={REJILLA} vertical={false} />
            <XAxis dataKey="etiqueta" {...ejeProps} minTickGap={16} />
            <YAxis {...ejeProps} allowDecimals={false} width={40} />
            <Tooltip
              {...tooltipProps}
              formatter={(v, _n, item) => [
                esHoy ? `${v} en lo que va del día` : `${v} anomalías · ${item.payload.transacciones} transacciones`,
                "Anomalías",
              ]}
            />
            <Line
              type="monotone"
              dataKey="anomalias"
              name="Anomalías"
              stroke={COLOR_ANOMALIAS}
              strokeWidth={2.5}
              dot={{ r: 3, fill: COLOR_ANOMALIAS }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ── Torta: métodos de pago del periodo ──
function GraficaMetodos({ metodos }) {
  const color = (metodo, i) => COLOR_METODO[metodo] ?? COLORES_EXTRA[i % COLORES_EXTRA.length];

  return (
    <div className="panel">
      <div className="panel-cabecera">
        <h2>Métodos de pago</h2>
        <span className="texto-suave">Transacciones del periodo</span>
      </div>
      {metodos.length === 0 ? (
        <p className="vacio">Sin transacciones en este periodo.</p>
      ) : (
        <div className="metodos-contenido">
          <div className="grafica grafica-torta">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={metodos}
                  dataKey="transacciones"
                  nameKey="metodo"
                  innerRadius="50%"
                  outerRadius="80%"
                  paddingAngle={2}
                  label={({ porcentaje }) => `${entero(porcentaje)} %`}
                  labelLine={false}
                  isAnimationActive={false}
                >
                  {metodos.map((m, i) => (
                    <Cell key={m.metodo} fill={color(m.metodo, i)} stroke="#fff" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip {...tooltipProps} formatter={(v, nombre) => [`${entero(v)} transacciones`, nombre]} />
                <Legend {...leyendaProps} iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <table className="tabla tabla-compacta tabla-numeros">
            <thead>
              <tr>
                <th>Método</th>
                <th className="derecha">Txn</th>
                <th className="derecha">Sospechosas</th>
                <th className="derecha">Valor</th>
              </tr>
            </thead>
            <tbody>
              {metodos.map((m, i) => (
                <tr key={m.metodo}>
                  <td>
                    <i className="punto-color" style={{ background: color(m.metodo, i) }} /> {m.metodo}
                  </td>
                  <td className="derecha">{entero(m.transacciones)}</td>
                  <td className="derecha">{entero(m.sospechosas)}</td>
                  <td className="derecha">{pesos(m.valor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Tabla de anomalías con cambio de estado ──
function TablaAnomalias({ rango }) {
  const [estado, setEstado] = useState("abierta");
  const [tipo, setTipo] = useState("");
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [ocupada, setOcupada] = useState(null); // id de la fila que se está actualizando

  const cargar = useCallback(() => {
    obtenerAnomalias({ ...rango, estado, tipo, limite: 50 })
      .then((d) => {
        setDatos(d);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [rango, estado, tipo]);

  useEffect(cargar, [cargar]);

  async function cambiar(anomalia, nuevoEstado) {
    setOcupada(anomalia._id);
    try {
      await cambiarEstadoAnomalia(anomalia._id, nuevoEstado);
      // Si el filtro ya no la incluye, sale de la lista; si no, se actualiza en su lugar.
      setDatos((d) => {
        const sigue = !estado || estado === nuevoEstado;
        return {
          total: sigue ? d.total : d.total - 1,
          anomalias: sigue
            ? d.anomalias.map((a) => (a._id === anomalia._id ? { ...a, estado: nuevoEstado } : a))
            : d.anomalias.filter((a) => a._id !== anomalia._id),
        };
      });
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupada(null);
    }
  }

  return (
    <div className="panel">
      <div className="panel-cabecera">
        <h2>Anomalías recientes</h2>
        <div className="filtros-linea">
          <select className="campo campo-pequeno" value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Filtrar por tipo">
            <option value="">Todos los tipos</option>
            {Object.entries(TIPOS_ANOMALIA).map(([valor, t]) => (
              <option key={valor} value={valor}>{t.texto}</option>
            ))}
          </select>
          <select className="campo campo-pequeno" value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Filtrar por estado">
            {ESTADOS_ANOMALIA.map((e) => (
              <option key={e.valor} value={e.valor}>{e.texto}</option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="aviso aviso-error">{error}</div>}
      {!datos && !error && <p className="cargando">Cargando anomalías…</p>}
      {datos && datos.anomalias.length === 0 && <p className="vacio">No hay anomalías con esos filtros.</p>}
      {datos && datos.anomalias.length > 0 && (
        <>
          <p className="texto-suave">Mostrando {datos.anomalias.length} de {entero(datos.total)}</p>
          <div className="tabla-contenedor tabla-scroll">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Nivel</th>
                  <th>Usuario</th>
                  <th>Transacción</th>
                  <th>Fecha</th>
                  <th>Estado</th>
                  <th className="derecha">Acción</th>
                </tr>
              </thead>
              <tbody>
                {datos.anomalias.map((a) => {
                  const txn = a.transaccion_id; // viene con populate desde el backend
                  const t = TIPOS_ANOMALIA[a.tipo];
                  return (
                    <tr key={a._id} className={a.estado !== "abierta" ? "fila-atenuada" : ""}>
                      <td title={explicarAnomalia(a)}>
                        {t.icono} {t.texto}
                      </td>
                      <td><span className={`insignia nivel-${a.nivel}`}>{a.nivel}</span></td>
                      <td>{a.usuario}</td>
                      <td>
                        {txn ? <>#{txn.idTxn} <span className="texto-suave">· {pesos(txn.value)}</span></> : "—"}
                      </td>
                      <td className="texto-suave">{txn ? fechaCorta(txn.date) : fechaCorta(a.fecha_creacion)}</td>
                      <td><span className={`insignia insignia-${a.estado}`}>{a.estado}</span></td>
                      <td className="derecha acciones-fila">
                        {a.estado === "abierta" ? (
                          <>
                            <button className="boton boton-secundario boton-pequeno" disabled={ocupada === a._id} onClick={() => cambiar(a, "revisada")}>
                              ✓ Revisada
                            </button>
                            <button className="boton boton-peligro boton-pequeno" disabled={ocupada === a._id} onClick={() => cambiar(a, "descartada")}>
                              Descartar
                            </button>
                          </>
                        ) : (
                          <button className="boton boton-icono boton-pequeno" disabled={ocupada === a._id} onClick={() => cambiar(a, "abierta")}>
                            ↺ Reabrir
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
