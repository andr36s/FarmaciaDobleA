// ── Modelo de IA: clasificador de fraude (Keras) ─────────────────
// Dueño: Solorzano. Métricas en datos de prueba, matriz de confusión,
// clasificación de transacciones y reentrenamiento (solo admin).

import { useCallback, useEffect, useState } from "react";
import {
  obtenerMetricasModelo,
  obtenerClasificadas,
  clasificarTransaccion,
  clasificarPendientes,
  reentrenarModelo,
} from "../api/inteligencia.js";
import { useAuth } from "../auth/AuthContext.jsx";
import Tarjeta from "../components/Tarjeta.jsx";
import { pesos, entero, fechaCorta } from "../utils/formato.js";

const pct = (v) => `${(v * 100).toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;

export default function ModeloIA() {
  const { tieneRol } = useAuth();
  const [estado, setEstado] = useState(null);
  const [clasificadas, setClasificadas] = useState([]);
  const [aviso, setAviso] = useState(null);
  const [ocupado, setOcupado] = useState(null); // texto de la tarea en curso

  const cargar = useCallback(() => {
    Promise.all([obtenerMetricasModelo(), obtenerClasificadas(15)])
      .then(([m, c]) => {
        setEstado(m);
        setClasificadas(c);
      })
      .catch((e) => setAviso({ tipo: "error", texto: e.message }));
  }, []);
  useEffect(cargar, [cargar]);

  async function tarea(texto, accion, exito) {
    setOcupado(texto);
    setAviso(null);
    try {
      const r = await accion();
      setAviso({ tipo: "exito", texto: exito(r) });
      cargar();
    } catch (e) {
      setAviso({ tipo: "error", texto: e.message });
    } finally {
      setOcupado(null);
    }
  }

  const m = estado?.modelo;
  const pendientes = estado ? estado.transacciones.total - estado.transacciones.clasificadas : 0;

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Modelo de IA</h1>
          <p className="texto-suave">Red neuronal (Keras) que estima la probabilidad de fraude de cada transacción.</p>
        </div>
        <div className="filtros-linea">
          <button
            className="boton boton-secundario"
            disabled={!estado?.disponible || Boolean(ocupado) || pendientes === 0}
            onClick={() => tarea("Clasificando…", clasificarPendientes, (r) => `${r.clasificadas} clasificadas, ${r.fraudulentas} posibles fraudes`)}
          >
            Clasificar pendientes ({entero(pendientes)})
          </button>
          {tieneRol("admin") && (
            <button
              className="boton boton-primario"
              disabled={!estado?.disponible || Boolean(ocupado)}
              onClick={() =>
                tarea("Reentrenando (unos segundos)…", reentrenarModelo, (r) => `Modelo ${r.version}: F1 ${pct(r.f1)}, recall ${pct(r.recall)} con ${entero(r.ejemplosReales)} ejemplos reales`)
              }
            >
              Reentrenar
            </button>
          )}
        </div>
      </header>

      {ocupado && <div className="aviso aviso-info">{ocupado}</div>}
      {aviso && <div className={`aviso aviso-${aviso.tipo}`}>{aviso.texto}</div>}
      {estado && !estado.disponible && (
        <div className="aviso aviso-error">
          El microservicio de IA no responde. En otra terminal: <code>cd ml</code>, <code>.\venv\Scripts\Activate.ps1</code>,{" "}
          <code>python servicio.py</code>. Mientras tanto, las tres reglas de fraude siguen funcionando.
        </div>
      )}

      {m && (
        <>
          <div className="grid-tarjetas grid-5">
            <Tarjeta titulo="Accuracy" valor={pct(m.accuracy)} detalle="aciertos / total" icono="🎯" />
            <Tarjeta titulo="Precision" valor={pct(m.precision)} detalle="de las alarmas, cuántas eran fraude" icono="🔔" color="azul" />
            <Tarjeta titulo="Recall" valor={pct(m.recall)} detalle="de los fraudes, cuántos detecta" icono="🕵️" color="ambar" />
            <Tarjeta titulo="F1" valor={pct(m.f1)} detalle="equilibrio entre ambas" icono="⚖️" color="verde-oscuro" />
          </div>

          <div className="graficas-dos">
            <div className="panel">
              <h2>Matriz de confusión</h2>
              <p className="texto-suave">{entero(m.nPrueba)} transacciones de prueba que la red nunca vio.</p>
              <div className="matriz-confusion">
                <span className="titulo" />
                <span className="titulo">Predice normal</span>
                <span className="titulo">Predice fraude</span>
                <span className="titulo">Es normal</span>
                <span className="acierto">{entero(m.matriz[0][0])} TN</span>
                <span className="error">{entero(m.matriz[0][1])} FP</span>
                <span className="titulo">Es fraude</span>
                <span className="error">{entero(m.matriz[1][0])} FN</span>
                <span className="acierto">{entero(m.matriz[1][1])} TP</span>
              </div>
              <p className="texto-suave">
                FN (fraude que se escapa) es el error más caro; por eso el umbral ({m.umbral}) se elige maximizando F1 en
                validación y no se fija en 0,5.
              </p>
            </div>

            <div className="panel">
              <h2>Ficha del modelo</h2>
              <ul className="items">
                <li>Versión <span>{m.version}</span></li>
                <li>Entrenado <span>{fechaCorta(m.entrenadoEn)}</span></li>
                <li>Ejemplos <span>{entero(m.n)} ({entero(m.ejemplosReales)} reales)</span></li>
                <li>Épocas <span>{m.epocas}</span></li>
                <li>Tiempo de entrenamiento <span>{m.segundos} s</span></li>
                <li>Arquitectura <span>Normalización → Ruido gaussiano → 32 → 16 → 1</span></li>
                {m.aumento && (
                  <li>
                    Aumento de datos{" "}
                    <span>
                      fraudes {entero(m.aumento.fraudesEntrenamiento)} → {entero(m.aumento.fraudesTrasAumento)} · ruido σ ={" "}
                      {m.aumento.ruidoSigma}
                    </span>
                  </li>
                )}
              </ul>
              <details className="detalles">
                <summary>{m.caracteristicas.length} características de entrada</summary>
                <p className="texto-suave">{m.caracteristicas.join(", ")}</p>
              </details>
            </div>
          </div>
        </>
      )}

      <ProbarTransaccion deshabilitado={!estado?.disponible} />

      <div className="panel">
        <div className="panel-cabecera">
          <h2>Mayor probabilidad de fraude</h2>
          <span className="texto-suave">
            {estado && `${entero(estado.transacciones.fraudulentas)} marcadas de ${entero(estado.transacciones.clasificadas)} clasificadas`}
          </span>
        </div>
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>idTxn</th>
                <th>Usuario</th>
                <th className="derecha">Valor</th>
                <th>Probabilidad</th>
                <th>Clase</th>
                <th>Fecha</th>
              </tr>
            </thead>
            <tbody>
              {clasificadas.map((t) => (
                <tr key={t.idTxn}>
                  <td><strong>{t.idTxn}</strong></td>
                  <td><span className="enlace-tabla">{t.user}</span></td>
                  <td className="derecha">{pesos(t.value)}</td>
                  <td>
                    <Probabilidad valor={t.clasificacionIA.probabilidad} />
                  </td>
                  <td>
                    <span className={`insignia ${t.clasificacionIA.clase === "fraudulenta" ? "insignia-rechazada" : "insignia-procesada"}`}>
                      {t.clasificacionIA.clase}
                    </span>
                  </td>
                  <td className="texto-suave">{fechaCorta(t.date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function Probabilidad({ valor }) {
  return (
    <div className="filtros-linea">
      <div className={`barra-prob${valor >= 0.5 ? " alta" : ""}`}>
        <span style={{ width: `${valor * 100}%` }} />
      </div>
      {pct(valor)}
    </div>
  );
}

function ProbarTransaccion({ deshabilitado }) {
  const [idTxn, setIdTxn] = useState("");
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState(null);

  async function probar(evento) {
    evento.preventDefault();
    setError(null);
    try {
      setResultado(await clasificarTransaccion(idTxn));
    } catch (e) {
      setError(e.message);
      setResultado(null);
    }
  }

  const c = resultado?.caracteristicas;
  return (
    <div className="panel">
      <h2>Clasificar una transacción</h2>
      <form className="fila-formulario" onSubmit={probar}>
        <input className="campo" type="number" min="1" placeholder="idTxn" value={idTxn} onChange={(e) => setIdTxn(e.target.value)} required />
        <button className="boton boton-primario" disabled={deshabilitado}>Clasificar</button>
      </form>
      {error && <div className="aviso aviso-error">{error}</div>}
      {resultado && (
        <div className="pedido-encontrado">
          <div>
            <strong>Transacción {resultado.idTxn}</strong>{" "}
            <span className={`insignia ${resultado.clase === "fraudulenta" ? "insignia-rechazada" : "insignia-procesada"}`}>{resultado.clase}</span>
            <Probabilidad valor={resultado.probabilidad} />
          </div>
          <ul className="items">
            <li>Valor <span>{pesos(c.valor)}</span></li>
            <li>Hora · día <span>{c.hora}:00 · {["dom", "lun", "mar", "mié", "jue", "vie", "sáb"][c.diaSemana]}</span></li>
            <li>Método · canal <span>{c.metodo} · {c.canal}</span></li>
            <li>Anteriores en 3 s / 1 h / 24 h <span>{c.txn3s} / {c.txn1h} / {c.txn24h}</span></li>
            <li>z del monto (vs. su historial) <span>{c.zMontoUsuario}</span></li>
            <li>IP nueva · firma válida <span>{c.ipNueva ? "sí" : "no"} · {c.firmaValida ? "sí" : "no"}</span></li>
          </ul>
        </div>
      )}
    </div>
  );
}
