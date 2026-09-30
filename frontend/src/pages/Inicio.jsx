// ── Inicio: resumen general del sistema ──────────────────────────

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Tarjeta from "../components/Tarjeta.jsx";
import { obtenerEstadoDespacho, obtenerConfig } from "../api/cliente.js";
import { pesos, km, litros } from "../utils/formato.js";

const PASOS = [
  { icono: "📥", titulo: "Cola (FIFO)", texto: "Los pedidos se atienden en orden de llegada." },
  { icono: "🗺️", titulo: "Dijkstra", texto: "Ruta más corta desde la sede hasta la comuna del cliente." },
  { icono: "⛽", titulo: "Gasolina", texto: "Litros y costo del viaje de ida y vuelta en moto." },
  { icono: "↶", titulo: "Pila (LIFO)", texto: "Cada acción se apila y se puede deshacer." },
];

export default function Inicio() {
  const [estado, setEstado] = useState(null);
  const [config, setConfig] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([obtenerEstadoDespacho(), obtenerConfig()])
      .then(([e, c]) => {
        setEstado(e);
        setConfig(c);
      })
      .catch((e) => setError(e.message));
  }, []);

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Hola 👋</h1>
          <p className="texto-suave">Resumen de los domicilios de FarmaciaDobleA en Medellín.</p>
        </div>
        <Link to="/despacho" className="boton boton-primario">Ir al despacho →</Link>
      </header>

      {error && <div className="aviso aviso-error">{error}</div>}
      {!estado && !error && <p className="cargando">Cargando resumen…</p>}

      {estado && (
        <div className="grid-tarjetas grid-5">
          <Tarjeta titulo="Pendientes en cola" valor={estado.tamanoCola} detalle={estado.frente ? `siguiente: #${estado.frente.codigo}` : "cola vacía"} icono="📦" />
          <Tarjeta titulo="Entregas" valor={estado.entregas} detalle="despachadas con ruta" icono="✅" color="verde-oscuro" />
          <Tarjeta titulo="Km acumulados" valor={km(estado.kmAcumulados)} detalle="ida y vuelta" icono="🛣️" color="azul" />
          <Tarjeta titulo="Gasolina" valor={litros(estado.litrosTotales)} detalle={config ? `a ${config.rendimientoKmL} km/L` : ""} icono="⛽" color="ambar" />
          <Tarjeta titulo="Costo gasolina" valor={pesos(estado.costoTotal)} detalle={config ? `${pesos(config.precioLitroCOP)} / litro` : ""} icono="💰" color="verde-oscuro" />
        </div>
      )}

      <div className="panel">
        <h2>¿Cómo funciona un despacho?</h2>
        <ol className="pasos">
          {PASOS.map((p, i) => (
            <li key={p.titulo}>
              <span className="paso-numero">{i + 1}</span>
              <span className="paso-icono" aria-hidden="true">{p.icono}</span>
              <strong>{p.titulo}</strong>
              <span className="texto-suave">{p.texto}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="accesos">
        <Link to="/despacho" className="acceso">
          <span aria-hidden="true">🛵</span>
          <strong>Despacho</strong>
          <span className="texto-suave">Atender, cancelar y deshacer pedidos en vivo.</span>
        </Link>
        <Link to="/pedidos" className="acceso">
          <span aria-hidden="true">📋</span>
          <strong>Pedidos</strong>
          <span className="texto-suave">Búsqueda lineal vs. binaria y registro de pedidos.</span>
        </Link>
        <Link to="/mapa" className="acceso">
          <span aria-hidden="true">🗺️</span>
          <strong>Mapa</strong>
          <span className="texto-suave">Las 16 comunas y la ruta más corta desde la sede.</span>
        </Link>
      </div>
    </section>
  );
}
