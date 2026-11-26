// ── Perfiles de usuario (Simple Statistics) ──────────────────────
// Dueño: Solorzano. Media, desviación, cuartiles e IQR de los montos de
// cada usuario; límites de Tukey para detectar montos atípicos; tasas de
// anulación y descuento; score de riesgo de 0 a 100.

import { useEffect, useMemo, useState } from "react";
import { obtenerPerfiles, obtenerAlertasPerfiles } from "../api/inteligencia.js";
import { pesos, entero } from "../utils/formato.js";

const porcentaje = (v) => `${(v * 100).toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;
const TEXTO_ALERTA = {
  ATIPICO_MONTO: "Monto atípico",
  ANULACIONES_EXCESIVAS: "Anulaciones excesivas",
};

export default function Perfiles() {
  const [perfiles, setPerfiles] = useState(null);
  const [alertas, setAlertas] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [seleccion, setSeleccion] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([obtenerPerfiles(), obtenerAlertasPerfiles()])
      .then(([p, a]) => {
        setPerfiles(p);
        setAlertas(a);
        setSeleccion(p[0] ?? null);
      })
      .catch((e) => setError(e.message));
  }, []);

  const visibles = useMemo(
    () => (perfiles ?? []).filter((p) => !busqueda || p.email.includes(busqueda.trim().toLowerCase())).slice(0, 60),
    [perfiles, busqueda]
  );

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Perfiles de usuario</h1>
          <p className="texto-suave">Estadística descriptiva con Simple Statistics: ¿qué es normal para cada usuario?</p>
        </div>
      </header>

      {error && <div className="aviso aviso-error">{error}</div>}

      <div className="panel">
        <div className="panel-cabecera">
          <h2>Alertas</h2>
          <span className="texto-suave">{alertas.length} · se calculan al consultar</span>
        </div>
        {alertas.length === 0 && <p className="texto-suave">Sin alertas.</p>}
        <ul className="lista-simple">
          {alertas.map((a) => (
            <li key={`${a.tipo}-${a.email}`}>
              <span>
                <span className="insignia insignia-sospechosa">{TEXTO_ALERTA[a.tipo] ?? a.tipo}</span> <strong>{a.email}</strong>
              </span>
              <span className="texto-suave">
                {a.tipo === "ATIPICO_MONTO"
                  ? `pagó ${pesos(a.valor)}; su límite (Q3 + 1,5·IQR) es ${pesos(a.umbral)}`
                  : `anula ${porcentaje(a.valor)} de sus facturas; umbral ${porcentaje(a.umbral)}`}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="pedidos-grid">
        <div className="panel">
          <div className="panel-cabecera">
            <h2>Usuarios por riesgo</h2>
            <input
              className="campo campo-pequeno"
              type="search"
              placeholder="Buscar correo"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          {!perfiles && !error && <p className="cargando">Calculando perfiles…</p>}
          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th className="derecha">n</th>
                  <th className="derecha">Media</th>
                  <th className="derecha">Score</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((p) => (
                  <tr
                    key={p.email}
                    className={`fila-clicable${seleccion?.email === p.email ? " fila-activa" : ""}`}
                    onClick={() => setSeleccion(p)}
                  >
                    <td>
                      <span className="enlace-tabla">{p.email}</span>
                      {p.rol && <span className="linea-secundaria">{p.rol}</span>}
                    </td>
                    <td className="derecha">{p.n}</td>
                    <td className="derecha">{p.media === null ? "—" : pesos(p.media)}</td>
                    <td className="derecha">
                      <Score valor={p.score} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {seleccion && <DetallePerfil perfil={seleccion} />}
      </div>
    </section>
  );
}

function Score({ valor }) {
  const clase = valor >= 50 ? "insignia-rechazada" : valor >= 25 ? "insignia-sospechosa" : "insignia-procesada";
  return <span className={`insignia ${clase}`}>{valor}</span>;
}

function DetallePerfil({ perfil: p }) {
  const filas = [
    ["Transacciones (n)", entero(p.n)],
    ["Media", p.media === null ? "—" : pesos(p.media)],
    ["Desviación estándar (muestral)", p.desviacion === null ? "—" : pesos(p.desviacion)],
    ["Q1 · Q2 (mediana) · Q3", p.q1 === null ? "—" : `${pesos(p.q1)} · ${pesos(p.q2)} · ${pesos(p.q3)}`],
    ["IQR = Q3 − Q1", p.iqr === null ? "—" : pesos(p.iqr)],
    ["Límites de Tukey", p.limiteInferior === null ? "—" : `${pesos(p.limiteInferior)} a ${pesos(p.limiteSuperior)}`],
    ["Montos atípicos", entero(p.atipicas)],
    ["Anomalías registradas", entero(p.anomalias)],
    [p.rol === "empleado" ? "Facturas emitidas" : "Facturas", entero(p.facturas)],
    ["Tasa de anulaciones", porcentaje(p.tasaAnulaciones)],
    ["Tasa de descuentos", porcentaje(p.tasaDescuentos)],
  ];
  return (
    <div className="panel">
      <div className="panel-cabecera">
        <h2 className="enlace-tabla">{p.email}</h2>
        <Score valor={p.score} />
      </div>
      {p.q1 !== null && <CajaBigotes perfil={p} />}
      <ul className="items">
        {filas.map(([k, v]) => (
          <li key={k}>
            {k} <span>{v}</span>
          </li>
        ))}
      </ul>
      <p className="texto-suave">
        Score = 30·atípicas + 30·anomalías + 25·anulaciones + 15·descuentos (cada señal de 0 a 1, saturada en su umbral).
      </p>
    </div>
  );
}

/** Diagrama de caja: la caja va de Q1 a Q3, la línea es la mediana, los bigotes llegan a los límites. */
function CajaBigotes({ perfil: p }) {
  const minimo = Math.min(0, p.limiteInferior);
  const maximo = p.limiteSuperior * 1.1;
  const x = (v) => 20 + ((Math.max(minimo, Math.min(maximo, v)) - minimo) / (maximo - minimo)) * 360;
  return (
    <svg viewBox="0 0 400 70" role="img" aria-label="Diagrama de caja de los montos" style={{ width: "100%", maxWidth: 480 }}>
      <line x1={x(Math.max(0, p.limiteInferior))} x2={x(p.limiteSuperior)} y1="30" y2="30" stroke="#5d6e66" />
      <line x1={x(Math.max(0, p.limiteInferior))} x2={x(Math.max(0, p.limiteInferior))} y1="20" y2="40" stroke="#5d6e66" />
      <line x1={x(p.limiteSuperior)} x2={x(p.limiteSuperior)} y1="20" y2="40" stroke="#c63d3d" strokeWidth="2" />
      <rect x={x(p.q1)} y="15" width={Math.max(2, x(p.q3) - x(p.q1))} height="30" fill="#e1f4ea" stroke="#13925e" />
      <line x1={x(p.q2)} x2={x(p.q2)} y1="15" y2="45" stroke="#0d4f38" strokeWidth="3" />
      <text x={x(p.q2)} y="60" fontSize="10" textAnchor="middle" fill="#15231d">mediana</text>
      <text x={x(p.limiteSuperior)} y="12" fontSize="10" textAnchor="middle" fill="#c63d3d">límite</text>
    </svg>
  );
}
