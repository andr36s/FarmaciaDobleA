// ── Transacciones: enviar pagos y revisar el historial ───────────
// Cada pago pasa por las reglas del backend (hash, ventana deslizante y
// límite horario) y la respuesta dice si fue normal o generó una anomalía.

import { useCallback, useEffect, useState } from "react";
import Tarjeta from "../components/Tarjeta.jsx";
import {
  firmarTransaccion,
  enviarTransaccion,
  obtenerTransacciones,
  obtenerEstadisticasTxn,
} from "../api/cliente.js";
import { pesos, entero, fechaCorta, hora } from "../utils/formato.js";
import {
  METODOS_PAGO,
  ESTADOS_TXN,
  TIPOS_ANOMALIA,
  explicarAnomalia,
  hashCorto,
} from "../utils/fraude.js";
import BannerActividad from "../components/BannerActividad.jsx";

// Requisitos de la Actividad 3 que se cumplen en esta página.
const REQUISITOS = [
  "Endpoint POST para recibir transacciones",
  "Validación de hash SHA-256 (HMAC)",
  "Ventana deslizante por usuario",
  "Detección de anomalías en tiempo real",
];

export default function Transacciones() {
  const [resumen, setResumen] = useState(null);
  const [error, setError] = useState(null);
  const [recarga, setRecarga] = useState(0); // al enviar se refrescan tarjetas y lista

  useEffect(() => {
    obtenerEstadisticasTxn()
      .then((r) => {
        setResumen(r);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [recarga]);

  const porEstado = resumen?.totales.porEstado;

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Transacciones</h1>
          <p className="texto-suave">
            Registrar pagos y ver cómo los clasifican las reglas de detección de fraude.
          </p>
        </div>
      </header>

      <BannerActividad actividad={3} requisitos={REQUISITOS} />

      {error && <div className="aviso aviso-error">{error}</div>}

      {resumen && (
        <div className="grid-tarjetas">
          <Tarjeta
            titulo="Transacciones"
            valor={entero(resumen.totales.transacciones)}
            detalle={`${pesos(resumen.totales.valorTotal)} en total`}
            icono="💳"
          />
          <Tarjeta
            titulo="Procesadas"
            valor={entero(porEstado.procesada)}
            detalle="sin anomalías"
            icono="✅"
            color="verde-oscuro"
          />
          <Tarjeta
            titulo="Sospechosas"
            valor={entero(porEstado.sospechosa)}
            detalle="ráfaga o límite horario"
            icono="⚠️"
            color="ambar"
          />
          <Tarjeta
            titulo="Rechazadas"
            valor={entero(porEstado.rechazada)}
            detalle="hash inválido"
            icono="⛔"
            color="rojo"
          />
        </div>
      )}

      <div className="pedidos-grid">
        <FormularioTransaccion
          usuarios={resumen?.usuariosActivos.top.map((u) => u.user) ?? []}
          alEnviar={() => setRecarga((r) => r + 1)}
        />
        <ListaTransacciones recarga={recarga} />
      </div>
    </section>
  );
}

// ── Formulario: el backend completa idTxn, date e ip y firma el pago ──
function FormularioTransaccion({ usuarios, alEnviar }) {
  const [user, setUser] = useState("");
  const [value, setValue] = useState("");
  const [paymentMethod, setPaymentMethod] = useState(METODOS_PAGO[0]);
  const [alterar, setAlterar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState(null); // { ultima, rafaga? }
  const [error, setError] = useState(null);

  const valido = user.trim() !== "" && Number(value) > 0;

  /** Firma una transacción y la envía; si "alterar", cambia el valor DESPUÉS de firmar. */
  async function enviarUna(alterarValor) {
    const firmada = await firmarTransaccion({ user: user.trim(), value: Number(value), paymentMethod });
    const cuerpo = alterarValor ? { ...firmada, value: firmada.value * 10 } : firmada;
    return enviarTransaccion(cuerpo);
  }

  async function ejecutar(accion) {
    setEnviando(true);
    setError(null);
    try {
      setResultado(await accion());
      alEnviar();
    } catch (e) {
      setError(e.message);
      setResultado(null);
    } finally {
      setEnviando(false);
    }
  }

  function enviar(evento) {
    evento.preventDefault();
    ejecutar(async () => ({ ultima: await enviarUna(alterar), alterada: alterar }));
  }

  // Tres pagos seguidos del mismo usuario: caen dentro de la ventana de 3 s.
  function simularRafaga() {
    ejecutar(async () => {
      const rafaga = [];
      for (let i = 0; i < 3; i++) rafaga.push(await enviarUna(false));
      return { ultima: rafaga.at(-1), rafaga };
    });
  }

  return (
    <form className="panel formulario" onSubmit={enviar}>
      <div className="panel-cabecera">
        <h2>Nueva transacción</h2>
        <span className="texto-suave">idTxn, fecha, IP y hash se generan solos</span>
      </div>

      <label className="etiqueta-campo">
        Usuario (email)
        <input
          className="campo"
          type="email"
          list="usuarios-txn"
          placeholder="cliente@correo.com"
          value={user}
          onChange={(e) => setUser(e.target.value)}
          required
        />
        <datalist id="usuarios-txn">
          {usuarios.map((u) => (
            <option key={u} value={u} />
          ))}
        </datalist>
      </label>

      <div className="fila-item">
        <label className="etiqueta-campo">
          Valor (COP)
          <input
            className="campo"
            type="number"
            min="1"
            step="any"
            placeholder="25000"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            required
          />
        </label>
        <label className="etiqueta-campo">
          Método de pago
          <select className="campo" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
            {METODOS_PAGO.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
      </div>

      <label className="casilla">
        <input type="checkbox" checked={alterar} onChange={(e) => setAlterar(e.target.checked)} />
        <span>
          Simular alteración: multiplicar el valor ×10 <strong>después</strong> de firmar
        </span>
      </label>

      <div className="formulario-pie">
        <button type="button" className="boton boton-ambar" onClick={simularRafaga} disabled={!valido || enviando}>
          ⚡ Simular ráfaga ×3
        </button>
        <button className="boton boton-primario" disabled={!valido || enviando}>
          {enviando ? "Enviando…" : "Enviar transacción"}
        </button>
      </div>

      {error && <div className="aviso aviso-error">{error}</div>}
      {resultado && <ResultadoTransaccion {...resultado} />}
    </form>
  );
}

// ── Mensaje visual con el veredicto de la última transacción ──
function ResultadoTransaccion({ ultima, rafaga, alterada }) {
  const { transaccion, anomalias, estado } = ultima;
  const normal = anomalias.length === 0;

  return (
    <div className={`resultado-txn resultado-${estado}`}>
      <div className="resultado-titulo">
        <span className="resultado-icono" aria-hidden="true">
          {normal ? "✅" : estado === "rechazada" ? "⛔" : "⚠️"}
        </span>
        <div>
          <strong>
            {normal
              ? "Transacción normal"
              : estado === "rechazada"
                ? "Transacción rechazada"
                : "Anomalía detectada"}
          </strong>
          <span className="texto-suave">
            #{transaccion.idTxn} · {pesos(transaccion.value)} · {transaccion.paymentMethod}
            {alterada && " · valor alterado tras firmar"}
          </span>
        </div>
      </div>

      {rafaga && (
        <ol className="rafaga">
          {rafaga.map((r) => (
            <li key={r.transaccion.idTxn}>
              #{r.transaccion.idTxn} <span className="texto-suave">{hora(r.transaccion.date)}</span>{" "}
              <InsigniaTxn estado={r.estado} />
            </li>
          ))}
        </ol>
      )}

      {!normal && (
        <ul className="lista-anomalias">
          {anomalias.map((a) => (
            <li key={a._id}>
              <span className={`insignia nivel-${a.nivel}`}>{a.nivel}</span>
              <strong>
                {TIPOS_ANOMALIA[a.tipo].icono} {TIPOS_ANOMALIA[a.tipo].texto}
              </strong>
              <span className="texto-suave">{explicarAnomalia(a)}</span>
            </li>
          ))}
        </ul>
      )}

      <dl className="datos-generados">
        <div><dt>Fecha</dt><dd>{hora(transaccion.date)}</dd></div>
        <div><dt>IP</dt><dd>{transaccion.ip || "—"}</dd></div>
        <div><dt>Hash</dt><dd title={transaccion.hash}>{hashCorto(transaccion.hash)}</dd></div>
      </dl>
    </div>
  );
}

// ── Historial con filtro por usuario y estado ──
function ListaTransacciones({ recarga }) {
  const [usuarioTexto, setUsuarioTexto] = useState("");
  const [usuario, setUsuario] = useState(""); // filtro aplicado
  const [estado, setEstado] = useState("");
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);

  const cargar = useCallback(() => {
    obtenerTransacciones({ user: usuario.trim(), estado, limite: 50 })
      .then((d) => {
        setDatos(d);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [usuario, estado]);

  useEffect(cargar, [cargar, recarga]);

  function filtrar(evento) {
    evento.preventDefault();
    setUsuario(usuarioTexto);
  }

  return (
    <div className="panel">
      <div className="panel-cabecera">
        <h2>Transacciones recientes</h2>
        <form className="filtros-linea" onSubmit={filtrar}>
          <input
            className="campo campo-pequeno"
            type="search"
            placeholder="Filtrar por email…"
            value={usuarioTexto}
            onChange={(e) => {
              setUsuarioTexto(e.target.value);
              if (e.target.value === "") setUsuario(""); // al borrar se quita el filtro
            }}
            aria-label="Filtrar por usuario"
          />
          <select
            className="campo campo-pequeno"
            value={estado}
            onChange={(e) => setEstado(e.target.value)}
            aria-label="Filtrar por estado"
          >
            {ESTADOS_TXN.map((e) => (
              <option key={e.valor} value={e.valor}>{e.texto}</option>
            ))}
          </select>
          <button className="boton boton-secundario boton-pequeno">Filtrar</button>
        </form>
      </div>

      {error && <div className="aviso aviso-error">{error}</div>}
      {!datos && !error && <p className="cargando">Cargando transacciones…</p>}
      {datos && (
        <>
          <p className="texto-suave">
            Mostrando {datos.transacciones.length} de {entero(datos.total)}
            {usuario && <> · usuario <strong>{usuario}</strong></>}
          </p>
          {datos.transacciones.length === 0 ? (
            <p className="vacio">No hay transacciones con esos filtros.</p>
          ) : (
            <div className="tabla-contenedor">
              <table className="tabla">
                <thead>
                  <tr>
                    <th>idTxn</th>
                    <th>Fecha · IP</th>
                    <th>Usuario</th>
                    <th className="derecha">Valor · método</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.transacciones.map((t) => (
                    <tr key={t._id}>
                      <td><strong>#{t.idTxn}</strong></td>
                      <td>
                        {fechaCorta(t.date)}
                        <small className="linea-secundaria">{t.ip || "—"}</small>
                      </td>
                      <td>
                        <button type="button" className="enlace-tabla" title={t.user} onClick={() => { setUsuarioTexto(t.user); setUsuario(t.user); }}>
                          {t.user}
                        </button>
                      </td>
                      <td className="derecha">
                        {pesos(t.value)}
                        <small className="linea-secundaria">{t.paymentMethod}</small>
                      </td>
                      <td><InsigniaTxn estado={t.estado} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function InsigniaTxn({ estado }) {
  return <span className={`insignia insignia-${estado}`}>{estado}</span>;
}
